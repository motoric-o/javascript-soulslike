/** AIGEN
 * prompt: a ground slam sends out a ring that the player has to roll through: it hurts once when it reaches them, and a roll's i-frames at that moment avoid it for good
 * prompt 2: a ring can be black with a pale edge (color); black can't be shown with additive blending, so that one uses normal blending
 * - Lives in scene.shockwaves; MainLoop updates the list after the enemies
 * - A flat ring with an additive material and no light, so it never recompiles shaders
 * - Can be blocked (costs stamina) but not parried
 */
import * as THREE from "three";
import { STATES } from "../entities/Character.js";

const HIT_HEIGHT = 1.5; // metres above or below the ring at which it still hits
const FLOOR_GAP = 0.06; // keeps the ring from flickering against the floor
const FADE_FROM = 0.55; // share of the full radius at which it starts to fade

export default class Shockwave {
    /**
     * @param {object} scene
     * @param {THREE.Vector3} center Where the slam landed, at floor height
     * @param {object} enemy The enemy that slammed
     * @param {object} options { radius, speed, damage, poiseDamage, spent, color } color: null for the glowing ring; spent: only show the ring, it hurts nobody
     */
    constructor(scene, center, enemy, { radius = 6, speed = 12, damage = 25, poiseDamage = 30, spent = false, color = null } = {}) {
        this.scene = scene;
        this.center = center.clone();
        this.maxRadius = radius;
        this.speed = speed;
        this.damage = damage;
        this.poiseDamage = poiseDamage;
        this.spent = spent;
        this.radius = 0;
        this.removed = false;
        // A stand-in, never the enemy itself: by now the enemy may be in its next move, and takeDamage() would check
        // that move for a parry and could stun the boss from across the arena
        this.attacker = { model: enemy.model, ai: { isCurrentMoveParryable: () => false } };

        this.material = new THREE.MeshBasicMaterial({
            color: color ?? 0xffb27a,
            transparent: true,
            blending: color === null ? THREE.AdditiveBlending : THREE.NormalBlending, // AIMOD
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        this.mesh = new THREE.Mesh(new THREE.RingGeometry(color === null ? 0.86 : 0.8, 1, 64), this.material);
        this.mesh.rotation.x = -Math.PI / 2;
        this.mesh.position.copy(this.center);
        this.mesh.position.y += FLOOR_GAP;
        this.mesh.scale.setScalar(0.01);
        // AIGEN: the pale edge that makes a black ring readable on a dark floor
        if (color !== null) {
            this.edgeMaterial = this.material.clone();
            this.edgeMaterial.color.set(0xd8d0ff);
            this.edge = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 64), this.edgeMaterial);
            this.edge.position.z = 0.01; // the ring lies flat, so its own z points up
            this.edge.renderOrder = 1;
            this.mesh.add(this.edge);
        }
        scene.root.add(this.mesh);

        if (!Array.isArray(scene.shockwaves)) scene.shockwaves = [];
        scene.shockwaves.push(this);
    }

    static clearAll(scene) {
        for (const wave of [...(scene?.shockwaves ?? [])]) wave.remove();
    }

    update(dt, player) {
        if (this.removed) return;
        this.radius = Math.min(this.maxRadius, this.radius + this.speed * dt);
        this.mesh.scale.setScalar(Math.max(0.01, this.radius));
        const share = this.radius / this.maxRadius;
        this.material.opacity = 0.85 * (1 - Math.max(0, (share - FADE_FROM) / (1 - FADE_FROM)));
        if (this.edgeMaterial) this.edgeMaterial.opacity = this.material.opacity; // AIGEN

        if (!this.spent) this._checkPlayer(player);
        if (this.radius >= this.maxRadius) this.remove();
    }

    _checkPlayer(player) {
        if (!player?.model || player.state === STATES.DEAD) return;
        const pos = player.model.getPosition();
        const dx = pos.x - this.center.x;
        const dz = pos.z - this.center.z;
        const dist = Math.hypot(dx, dz);
        if (dist > this.radius) return;

        this.spent = true; // one check, whatever comes of it
        if (Math.abs(pos.y - this.center.y) > HIT_HEIGHT) return;
        player.takeDamage(this.damage, this.attacker, {
            poiseDamage: this.poiseDamage,
            hitDirection: dist > 0.001 ? new THREE.Vector3(dx / dist, 0, dz / dist) : null,
            severity: 1.2,
        });
    }

    remove() {
        if (this.removed) return;
        this.removed = true;
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        this.material.dispose();
        this.edge?.geometry.dispose(); // AIGEN
        this.edgeMaterial?.dispose(); // AIGEN
        const i = this.scene.shockwaves?.indexOf(this) ?? -1;
        if (i !== -1) this.scene.shockwaves.splice(i, 1);
    }
}
