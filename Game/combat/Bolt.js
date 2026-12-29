/** AIGEN
 * prompt: a crossbow bolt that flies straight, hits the first body or wall in its way and sticks in walls
 * - Lives in scene.bolts; MainLoop updates the list after the shockwaves
 * - Each tick the whole way since the last one is checked, so a fast bolt can't pass through anything
 * - The player's bolt hits every enemy; an enemy's bolt only the player, and flies through other enemies
 * - The player's bolt in a head does more damage, less so for a boss
 * - Fog gates count as walls. Press ] to see the checked way
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HurtboxRegistry } from "./HurtboxRig.js";
import { STATES } from "../entities/Character.js";
import { game } from "../scripts/Game.js";
import { playSfx } from "../audio/SoundFX.js";

const LENGTH = 0.35;
const STICK_TIME = 4; // seconds in a wall
const SINK = 0.07; // how deep the tip goes in
const MAX_BOLTS = 24;
const TRAIL = 1.6; // metres
const NEAR = 6; // metres; bodies farther from the bolt aren't checked. The bosses are big
export const THROUGH = ["enemy", "npc"]; // their collision capsules are bigger than their bodies
const FORWARD = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);

const _dir = new THREE.Vector3();
const _to = new THREE.Vector3();
const _ahead = new THREE.Vector3();

let shared = null;
let hidden = null; // see prewarm()

// One pixel each. A texture, because the dissolve material ignores vertex colours and turned the bolt white
const PALETTE = [0x6b4a2b, 0x2b2d31, 0x8a8274]; // wood, steel, feather

function paint(geometry, index) {
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (index + 0.5) / PALETTE.length, 0.5);
    return geometry;
}

// All bolts share these. The tip is at the origin and the bolt points along +Z
function getShared() {
    if (shared) return shared;
    const feather = (turn) => new THREE.PlaneGeometry(0.045, 0.07).rotateX(Math.PI / 2).translate(0, 0, -LENGTH + 0.045).rotateZ(turn);
    const geometry = mergeGeometries([
        paint(new THREE.CylinderGeometry(0.006, 0.006, LENGTH - 0.05, 6).rotateX(Math.PI / 2).translate(0, 0, -(LENGTH + 0.05) / 2), 0),
        paint(new THREE.ConeGeometry(0.012, 0.06, 6).rotateX(Math.PI / 2).translate(0, 0, -0.03), 1),
        paint(feather(0), 2),
        paint(feather(Math.PI / 2), 2),
    ]);
    const pixels = PALETTE.flatMap((hex) => [hex >> 16, (hex >> 8) & 255, hex & 255, 255]);
    const map = new THREE.DataTexture(new Uint8Array(pixels), PALETTE.length, 1);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    const material = new THREE.MeshStandardMaterial({ map, roughness: 0.7, metalness: 0.1, side: THREE.DoubleSide });

    // two crossed strips that fade out backwards; added to the picture, so black is invisible
    const strip = (turn) => {
        const plane = new THREE.PlaneGeometry(0.02, TRAIL).rotateX(Math.PI / 2).translate(0, 0, -TRAIL / 2).rotateZ(turn);
        const { position } = plane.attributes;
        const colors = new Float32Array(position.count * 3);
        for (let i = 0; i < position.count; i++) colors.fill(1 + position.getZ(i) / TRAIL, i * 3, i * 3 + 3);
        return plane.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    };
    const trailGeometry = mergeGeometries([strip(0), strip(Math.PI / 2)]);
    const trailMaterial = new THREE.MeshBasicMaterial({
        color: 0xbfc8d6, vertexColors: true, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    shared = { geometry, material, trailGeometry, trailMaterial };
    return shared;
}

/** The bolt alone, also for the one lying on a crossbow. */
export function createBoltMesh() {
    const { geometry, material } = getShared();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "Bolt";
    return mesh;
}

function createTrail() {
    const { trailGeometry, trailMaterial } = getShared();
    const trail = new THREE.Mesh(trailGeometry, trailMaterial);
    trail.position.z = -LENGTH;
    return trail;
}

export default class Bolt {
    /**
     * @param {object} scene
     * @param {THREE.Vector3} start the muzzle
     * @param {THREE.Vector3} direction
     * @param {object} options
     * @param {THREE.Vector3} [options.from] the shooter's chest: the way from there to the muzzle is checked first, so nobody shoots through a wall or past an enemy right in front of him
     * @param {object} options.owner who shot: the player, or an enemy
     * @param {"player" | "enemy"} options.team
     * @param {number} [options.headshotMultiplier] damage of a player's bolt in a head
     * @param {number} [options.bossHeadshotMultiplier] the same for a boss
     * @param {string} [options.moveId] names an enemy's shot in the fight report
     */
    constructor(scene, start, direction, { speed = 34, range = 20, radius = 0.08, damage = 0, poiseDamage = 0, team = "player", owner = null, moveId = null, from = null, headshotMultiplier = 1, bossHeadshotMultiplier = 1 } = {}) {
        this.scene = scene;
        this.position = start.clone();
        this.direction = direction.clone().normalize();
        this.speed = speed;
        this.range = range;
        this.radius = radius;
        this.damage = damage;
        this.poiseDamage = poiseDamage;
        this.team = team;
        this.headshotMultiplier = headshotMultiplier;
        this.bossHeadshotMultiplier = bossHeadshotMultiplier;
        this.owner = owner;
        this.from = from?.clone() ?? null;
        this.travelled = 0;
        this.stuckFor = -1; // seconds in a wall, -1 while flying
        this.dodged = false;
        this.removed = false;
        // A stand-in, as for a shockwave: the enemy may be in its next move by now, and a parry must not reach it from here
        this.attacker = team === "player" ? owner : { model: owner?.model, ai: { isCurrentMoveParryable: () => false, currentMove: moveId ? { id: moveId } : null } };

        this.mesh = createBoltMesh();
        this.trail = createTrail();
        this.trail.scale.z = 0.01;
        this.mesh.add(this.trail);
        this.mesh.position.copy(this.position);
        this.mesh.quaternion.setFromUnitVectors(FORWARD, this.direction);
        scene.root.add(this.mesh);

        if (!Array.isArray(scene.bolts)) scene.bolts = [];
        scene.bolts.push(this);
        if (scene.bolts.length > MAX_BOLTS) scene.bolts[0].remove();
    }

    static clearAll(scene) {
        for (const bolt of [...(scene?.bolts ?? [])]) bolt.remove();
    }

    /** A hidden one in the scene while it loads, so the first shot compiles nothing. It moves along, or the clean-up of the last scene would free the shared material again. */
    static prewarm(parent) {
        if (!hidden) {
            hidden = createBoltMesh();
            hidden.add(createTrail());
            hidden.visible = false;
        }
        parent.add(hidden);
    }

    update(dt, player) {
        if (this.removed) return;
        if (this.stuckFor >= 0) {
            this.stuckFor += dt;
            if (this.stuckFor >= STICK_TIME) this.remove();
            return;
        }
        if (this.from) {
            const { from } = this;
            this.from = null;
            if (this._sweep(from, this.position, player)) return;
        }
        const step = Math.min(this.speed * dt, this.range - this.travelled);
        _to.copy(this.position).addScaledVector(this.direction, step);
        if (this._sweep(this.position, _to, player)) return;
        this.position.copy(_to);
        this.travelled += step;
        this.mesh.position.copy(this.position);
        this.trail.scale.z = Math.min(1, this.travelled / TRAIL);
        if (this.travelled >= this.range - 1e-4) this.remove();
    }

    /** @returns {boolean} true when something on the way from a to b ended the flight */
    _sweep(a, b, player) {
        const length = a.distanceTo(b);
        if (length < 1e-4) return false;
        const dir = _dir.subVectors(b, a).divideScalar(length).clone();
        this._updateDebug(a, b);
        const wall = game.Physics?.raycast(a, dir, length, player?.model, THROUGH) ?? null;
        const body = this._findBody(a, b, dir, length, player);
        // a body in front of the wall, or leaning on it
        if (body && (!wall || body.along <= wall.distance + 0.05)) {
            this._hitBody(body.hit, player);
            return !this.dodged;
        }
        if (!wall) return false;
        this._stick(wall.point, dir);
        return true;
    }

    _findBody(a, b, dir, length, player) {
        if (this.dodged) return null;
        const rigs = this.team === "player" ? HurtboxRegistry.rigs : [player?.hurtboxRig];
        let nearest = null;
        for (const rig of rigs) {
            if (!rig?.enabled || rig.owner === this.owner || rig.owner?.isDead || rig.owner?.state === STATES.DEAD) continue;
            if (rig.model.root.position.distanceToSquared(b) > NEAR * NEAR) continue;
            const touch = rig.intersectFirst(a, b, this.radius);
            if (!touch || (nearest && touch.along >= nearest.along)) continue;
            // The bolt is thicker than it looks, so that near misses hit. What its middle goes into decides the part, or a shot at the chin would touch the chest first
            const hit = rig.intersectFirst(a, _ahead.copy(b).addScaledVector(dir, 0.5)) ?? touch;
            nearest = { hit, along: touch.along };
        }
        return nearest;
    }

    _hitBody(hit, player) {
        const target = hit.owner;
        // rolled through: it flies on and can't hit any more
        if (this.team === "enemy" && player.invulnerable) {
            this.dodged = true;
            return;
        }
        hit.rig.flashPart(hit.part, 0.25);
        const combat = this.team === "player" ? player.controls.combat : null;
        const headshot = Boolean(combat) && hit.region === "head";
        const bonus = headshot ? (target.config?.isBoss ? this.bossHeadshotMultiplier : this.headshotMultiplier) : 1;
        if (combat) combat.boltHits = true; // or a greatsword in his other hand would give it a heavy sound
        const dealt = target.takeDamage?.(Math.round(this.damage * (hit.damageMultiplier ?? 1) * bonus), this.attacker, {
            part: hit.part,
            region: hit.region,
            boneName: hit.boneName,
            damageMultiplier: hit.damageMultiplier,
            poiseDamage: this.poiseDamage,
            hitPoint: hit.hitPoint,
            hitDirection: this.direction.clone(),
            severity: 0.8,
            headshot,
        });
        if (combat) {
            combat.boltHits = false;
            const landed = dealt !== 0; // 0: his shield took it
            if (landed && headshot) playSfx("boltHeadshot");
            if (landed) game.Event?.fire("player:boltHit", { headshot }); // the crosshair turns gold on a headshot
        }
        this.remove();
    }

    _stick(point, dir) {
        this.stuckFor = 0;
        this.position.copy(point).addScaledVector(dir, SINK);
        this.mesh.position.copy(this.position);
        this.mesh.quaternion.setFromUnitVectors(FORWARD, dir);
        this.trail.visible = false;
        if (this.debugMesh) this.debugMesh.visible = false;
        playSfx("boltHitWall", { at: point });
    }

    _updateDebug(a, b) {
        if (!game.Debug?.enabled) {
            if (this.debugMesh) this.debugMesh.visible = false;
            return;
        }
        if (!this.debugMesh) {
            const material = new THREE.MeshBasicMaterial({ color: 0xff2222, wireframe: true, depthTest: false, transparent: true, opacity: 0.8 });
            this.debugMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1), material);
            this.debugMesh.renderOrder = 999;
            this.scene.root.add(this.debugMesh);
        }
        this.debugMesh.visible = true;
        this.debugMesh.position.lerpVectors(a, b, 0.5);
        this.debugMesh.quaternion.setFromUnitVectors(UP, _to.clone().subVectors(b, a).normalize());
        this.debugMesh.scale.set(this.radius, a.distanceTo(b), this.radius);
    }

    remove() {
        if (this.removed) return;
        this.removed = true;
        this.mesh.removeFromParent(); // geometry and materials are shared
        if (this.debugMesh) {
            this.debugMesh.removeFromParent();
            this.debugMesh.geometry.dispose();
            this.debugMesh.material.dispose();
        }
        const i = this.scene.bolts?.indexOf(this) ?? -1;
        if (i !== -1) this.scene.bolts.splice(i, 1);
    }
}
