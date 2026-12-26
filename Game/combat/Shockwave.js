/** AIGEN
 * prompt: a ground slam sends out a ring that the player has to roll through: it hurts once when it reaches them, and a roll's i-frames at that moment avoid it for good
 * prompt 2: a ring can be black with a glow of its own (color, glow)
 * prompt 3: replace the flat ring with a wall of cloud, and let sphere hitboxes that spread outward decide the hit
 * - Lives in scene.shockwaves; MainLoop updates the list after the enemies
 * - The spheres overlap even at full radius, so there is no gap to stand in. Press ] to see them
 * - The first sphere that touches a body part is the only check
 * - Can be blocked (costs stamina) but not parried
 */
import * as THREE from "three";
import { STATES } from "../entities/Character.js";
import { game } from "../scripts/Game.js";
import { playSfx } from "../audio/SoundFX.js"; // AIGEN: shockwave sound
import WaveCloud, { CLOUD_LINGER } from "../vfx/WaveCloud.js";

const SPHERE_RADIUS = 0.75; // metres; about as high as the player's head when the sphere rests on the floor
const START_SCALE = 0.35; // the spheres leave the slam small and are full size after GROW_DISTANCE
const GROW_DISTANCE = 1.8;
const SPACING = 1.3; // sphere radii between two centres at full radius; under 2 they overlap
const DUST = Object.freeze({ color: 0x2a1f17, glow: 0xff8a3d }); // a slam without colors of its own

export default class Shockwave {
    /**
     * @param {object} scene
     * @param {THREE.Vector3} center Where the slam landed, at floor height
     * @param {object} enemy The enemy that slammed
     * @param {object} options { radius, speed, damage, poiseDamage, spent, color, glow } color and glow: null for warm dust; spent: only show the wave, it hurts nobody
     */
    constructor(scene, center, enemy, { radius = 6, speed = 12, damage = 25, poiseDamage = 30, spent = false, color = null, glow = null } = {}) {
        this.scene = scene;
        this.center = center.clone();
        playSfx("bossShockwave", { at: this.center }); // AIGEN: every ring, also one that only shows
        this.maxRadius = radius;
        this.speed = speed;
        this.damage = damage;
        this.poiseDamage = poiseDamage;
        this.spent = spent;
        this.time = 0;
        this.radius = 0;
        this.sphereRadius = SPHERE_RADIUS * START_SCALE;
        this.sphereCount = Math.ceil((Math.PI * 2 * radius) / (SPHERE_RADIUS * SPACING));
        this.removed = false;
        // A stand-in, never the enemy itself: by now the enemy may be in its next move, and takeDamage() would check
        // that move for a parry and could stun the boss from across the arena
        this.attacker = { model: enemy.model, ai: { isCurrentMoveParryable: () => false } };
        this.cloud = new WaveCloud(scene.root, this.center, {
            radius,
            speed,
            sphereRadius: SPHERE_RADIUS,
            sphereCount: this.sphereCount,
            color: color ?? DUST.color,
            glow: glow ?? DUST.glow,
        });
        this._from = new THREE.Vector3();
        this._to = new THREE.Vector3();

        if (!Array.isArray(scene.shockwaves)) scene.shockwaves = [];
        scene.shockwaves.push(this);
    }

    static clearAll(scene) {
        for (const wave of [...(scene?.shockwaves ?? [])]) wave.remove();
    }

    static prewarm(scene) {
        if (scene?.root) WaveCloud.prewarm(scene.root);
    }

    update(dt, player) {
        if (this.removed) return;
        const travelling = this.radius < this.maxRadius;
        const lastRadius = this.radius;
        this.time += dt;
        this.radius = Math.min(this.maxRadius, this.time * this.speed);
        this.sphereRadius = SPHERE_RADIUS * (START_SCALE + (1 - START_SCALE) * Math.min(1, this.radius / GROW_DISTANCE));
        this.cloud.update(this.time);

        if (travelling && !this.spent) this._checkPlayer(player, lastRadius);
        this._updateDebug(travelling);
        if (this.time >= this.maxRadius / this.speed + CLOUD_LINGER) this.remove();
    }

    /** Centre of a sphere at some distance from the slam. */
    _spherePoint(angle, radius, out) {
        return out.set(this.center.x + Math.sin(angle) * radius, this.center.y + this.sphereRadius, this.center.z + Math.cos(angle) * radius);
    }

    _checkPlayer(player, lastRadius) {
        if (!player?.model || !player.hurtboxRig || player.state === STATES.DEAD) return;
        const pos = player.model.getPosition();
        const dx = pos.x - this.center.x;
        const dz = pos.z - this.center.z;
        const dist = Math.hypot(dx, dz);
        if (Math.abs(dist - this.radius) > SPHERE_RADIUS + 1.5) return; // far from every sphere

        // only the spheres nearest to the player can touch them; each is swept from its last position
        const step = (Math.PI * 2) / this.sphereCount;
        const nearest = Math.round(Math.atan2(dx, dz) / step);
        for (const i of [nearest, nearest - 1, nearest + 1]) {
            this._spherePoint(i * step, lastRadius, this._from);
            this._spherePoint(i * step, this.radius, this._to);
            const hit = player.hurtboxRig.intersectSegment(this._from, this._to, this.sphereRadius);
            if (!hit) continue;
            this.spent = true; // one check, whatever comes of it
            player.takeDamage(this.damage, this.attacker, {
                poiseDamage: this.poiseDamage,
                hitDirection: dist > 0.001 ? new THREE.Vector3(dx / dist, 0, dz / dist) : null,
                severity: 1.2,
            });
            return;
        }
    }

    // green while the wave can still hurt, grey after
    _updateDebug(travelling) {
        const show = Boolean(game?.Debug?.enabled) && travelling;
        if (!show) {
            if (this.debugMesh) this.debugMesh.visible = false;
            return;
        }
        if (!this.debugMesh) {
            const material = new THREE.MeshBasicMaterial({ wireframe: true, depthTest: false, transparent: true, opacity: 0.5 });
            this.debugMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), material, this.sphereCount);
            this.debugMesh.frustumCulled = false;
            this.debugMesh.renderOrder = 998;
            this.scene.root.add(this.debugMesh);
        }
        this.debugMesh.visible = true;
        this.debugMesh.material.color.setHex(this.spent ? 0x888888 : 0x22ff88);
        const matrix = new THREE.Matrix4();
        const turn = new THREE.Quaternion();
        const scale = new THREE.Vector3().setScalar(this.sphereRadius);
        for (let i = 0; i < this.sphereCount; i++) {
            this._spherePoint((i * Math.PI * 2) / this.sphereCount, this.radius, this._to);
            this.debugMesh.setMatrixAt(i, matrix.compose(this._to, turn, scale));
        }
        this.debugMesh.instanceMatrix.needsUpdate = true;
    }

    remove() {
        if (this.removed) return;
        this.removed = true;
        this.cloud.destroy();
        if (this.debugMesh) {
            this.debugMesh.removeFromParent();
            this.debugMesh.geometry.dispose();
            this.debugMesh.material.dispose();
            this.debugMesh.dispose();
        }
        const i = this.scene.shockwaves?.indexOf(this) ?? -1;
        if (i !== -1) this.scene.shockwaves.splice(i, 1);
    }
}
