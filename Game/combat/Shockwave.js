/** AIGEN
 * prompt: a ground slam sends out a ring that the player has to roll through: it hurts once when it reaches them, and a roll's i-frames at that moment avoid it for good
 * prompt 2: a ring can be black with a glow of its own (color, glow)
 * prompt 3: replace the flat ring with a wall of cloud, and let sphere hitboxes that spread outward decide the hit
 * prompt 4: a slam breaks up the ground instead of raising a cloud (look), and can send its wave straight ahead instead of all around (shape)
 * prompt 5: a straight wave can widen on its way like a cone (endWidth)
 * prompt 6: a wave can knock the player down (knockdown)
 * prompt 7: replace the far rule of prompt 5: i-frames always work, and the hitbox gets bigger the farther the wave is from the slam instead (growFrom, endSphere)
 * - Lives in scene.shockwaves; MainLoop updates the list after the enemies
 * - The spheres overlap even at full radius, so there is no gap to stand in. Press ] to see them
 * - The first sphere that touches a body part is the only check. Only a wave that has grown keeps checking: there a dodge has to last until it has passed, or its size would make no difference
 * - Can be blocked (costs stamina) but not parried
 */
import * as THREE from "three";
import { STATES } from "../entities/Character.js";
import { game } from "../scripts/Game.js";
import { playSfx } from "../audio/SoundFX.js"; // AIGEN: shockwave sound
import { shakeCamera } from "../scripts/camera/CameraShake.js"; // AIGEN
import WaveCloud, { CLOUD_LINGER } from "../vfx/WaveCloud.js";
import GroundDebris, { DEBRIS_LINGER } from "../vfx/GroundDebris.js"; // AIGEN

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
     * @param {object} options { radius, speed, damage, poiseDamage, spent, moveId, look, shape, yaw, width, endWidth, growFrom, endSphere, color, glow, sound, knockdown }
     * - spent: only show the wave, it hurts nobody
     * - look: "debris" or "cloud"; color and glow are the cloud's, null for warm dust
     * - shape: "ring" spreads in all directions up to radius; "line" runs radius metres along yaw, width metres wide at the slam and endWidth at its end (null: the same)
     * - growFrom, endSphere: from growFrom metres on the spheres grow, up to a radius of endSphere metres where the wave ends (null: they stay the same)
     * - sound: a SOUND_BANK name to play instead of the look's own
     * - knockdown: how it knocks the player down, a name from knockdowns.js
     */
    constructor(scene, center, enemy, { radius = 6, speed = 12, damage = 25, poiseDamage = 30, spent = false, moveId = null, look = "debris", shape = "ring", yaw = 0, width = 2.4, endWidth = null, growFrom = 0, endSphere = null, color = null, glow = null, sound = null, knockdown = null } = {}) { // AIMOD: + sound, knockdown, growFrom, endSphere
        this.scene = scene;
        this.center = center.clone();
        playSfx(sound ?? (look === "debris" ? "groundShockwave" : "bossShockwave"), { at: this.center }); // AIGEN: every ring, also one that only shows; broken ground (Geron) has its own, louder sound
        shakeCamera(Math.min(1, 0.45 + radius * 0.06), { at: this.center, range: 26, duration: 0.6 }); // AIGEN: prompt: ground slams shake the camera, bigger waves more
        this.maxRadius = radius;
        this.speed = speed;
        this.damage = damage;
        this.poiseDamage = poiseDamage;
        this.knockdown = knockdown; // AIGEN
        this.spent = spent;
        this.time = 0;
        this.radius = 0;
        this.sphereRadius = SPHERE_RADIUS * START_SCALE;
        // AIMOD: a line is a row of spheres side by side, as wide as the wave
        this.line = shape === "line";
        this.ahead = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        this.width = width;
        this.endWidth = endWidth ?? width;
        this.growFrom = growFrom; // AIGEN
        this.endSphere = endSphere ?? SPHERE_RADIUS; // AIGEN
        const row = Math.max(0, Math.max(width, this.endWidth) - SPHERE_RADIUS * 2); // from the first centre to the last, where the wave is widest
        this.sphereCount = this.line
            ? Math.ceil(row / (SPHERE_RADIUS * SPACING)) + 1
            : Math.ceil((Math.PI * 2 * radius) / (SPHERE_RADIUS * SPACING));
        this.removed = false;
        // A stand-in, never the enemy itself: by now the enemy may be in its next move, and takeDamage() would check
        // that move for a parry and could stun the boss from across the arena
        // AIMOD: currentMove names the wave for player:damaged, so the fight report tells it from the blade
        this.attacker = { model: enemy.model, ai: { isCurrentMoveParryable: () => false, currentMove: moveId ? { id: `${moveId} (wave)` } : null } };
        // AIMOD: the cloud only knows the ring
        const cloudy = look === "cloud" && !this.line;
        this.linger = cloudy ? CLOUD_LINGER : DEBRIS_LINGER;
        this.effect = cloudy
            ? new WaveCloud(scene.root, this.center, {
                radius,
                speed,
                sphereRadius: SPHERE_RADIUS,
                sphereCount: this.sphereCount,
                color: color ?? DUST.color,
                glow: glow ?? DUST.glow,
            })
            : new GroundDebris(scene.root, this.center, { radius, speed, shape, yaw, width, endWidth: this.endWidth, growth: (far) => this._growth(far) }); // AIMOD: + growth, so the stones are as big as the hitbox
        this._from = new THREE.Vector3();
        this._to = new THREE.Vector3();

        if (!Array.isArray(scene.shockwaves)) scene.shockwaves = [];
        scene.shockwaves.push(this);
    }

    static clearAll(scene) {
        for (const wave of [...(scene?.shockwaves ?? [])]) wave.remove();
    }

    static prewarm(scene, looks = ["debris", "cloud"]) {
        if (!scene?.root) return;
        // AIMOD: only the looks this enemy uses
        if (looks.includes("cloud")) WaveCloud.prewarm(scene.root);
        if (looks.includes("debris")) GroundDebris.prewarm(scene.root);
    }

    update(dt, player) {
        if (this.removed) return;
        const travelling = this.radius < this.maxRadius;
        const lastRadius = this.radius;
        this.time += dt;
        this.radius = Math.min(this.maxRadius, this.time * this.speed);
        this.sphereRadius = SPHERE_RADIUS * (START_SCALE + (1 - START_SCALE) * Math.min(1, this.radius / GROW_DISTANCE)) * this._growth(this.radius); // AIMOD: + _growth
        this.effect.update(this.time);

        if (travelling && !this.spent) this._checkPlayer(player, lastRadius);
        this._updateDebug(travelling);
        if (this.time >= this.maxRadius / this.speed + this.linger) this.remove();
    }

    /** AIGEN
     * prompt: make the hitbox bigger when the wave gets farther instead of ignoring i-frames
     * @returns {number} how many times its normal size a sphere is when the wave has come this far
     */
    _growth(radius) {
        const way = Math.max(0, radius - this.growFrom) / Math.max(0.01, this.maxRadius - this.growFrom);
        return 1 + (this.endSphere / SPHERE_RADIUS - 1) * Math.min(1, way);
    }

    /** AIGEN
     * prompt: the space between two spheres: metres in a line, growing as a cone widens; radians in a ring
     */
    _sphereGap(radius) {
        if (!this.line) return (Math.PI * 2) / this.sphereCount;
        const wide = this.width + (this.endWidth - this.width) * (radius / this.maxRadius);
        return Math.max(0, wide - SPHERE_RADIUS * this._growth(radius) * 2) / // AIMOD: bigger spheres move inward, so the wave stays as wide as its stones
            Math.max(1, this.sphereCount - 1);
    }

    /** AIMOD
     * prompt: the centre of sphere i when the wave has come this far; the only place besides _nearestSphere() that knows the wave's shape
     */
    _spherePoint(i, radius, out) {
        out.copy(this.center);
        out.y += this.sphereRadius;
        const gap = this._sphereGap(radius);
        if (!this.line) {
            out.x += Math.sin(i * gap) * radius;
            out.z += Math.cos(i * gap) * radius;
            return out;
        }
        const side = (i - (this.sphereCount - 1) / 2) * gap;
        out.x += this.ahead.x * radius + this.ahead.z * side;
        out.z += this.ahead.z * radius - this.ahead.x * side;
        return out;
    }

    /** AIGEN
     * prompt: which sphere is nearest to the player, and how far the player is along the wave's way
     */
    _nearestSphere(dx, dz) {
        const gap = this._sphereGap(this.radius);
        if (!this.line) return { nearest: Math.round(Math.atan2(dx, dz) / gap), along: Math.hypot(dx, dz) };
        const side = dx * this.ahead.z - dz * this.ahead.x;
        const slot = (gap > 0 ? side / gap : 0) + (this.sphereCount - 1) / 2;
        return { nearest: Math.max(0, Math.min(this.sphereCount - 1, Math.round(slot))), along: dx * this.ahead.x + dz * this.ahead.z };
    }

    _checkPlayer(player, lastRadius) {
        if (!player?.model || !player.hurtboxRig || player.state === STATES.DEAD) return;
        const pos = player.model.getPosition();
        const dx = pos.x - this.center.x;
        const dz = pos.z - this.center.z;
        const dist = Math.hypot(dx, dz);
        const { nearest, along } = this._nearestSphere(dx, dz); // AIMOD
        if (Math.abs(along - this.radius) > SPHERE_RADIUS * this._growth(this.radius) + 1.5) return; // far from every sphere

        // only the spheres nearest to the player can touch them; each is swept from its last position
        for (const i of [nearest, nearest - 1, nearest + 1]) {
            if (this.line && (i < 0 || i >= this.sphereCount)) continue; // AIMOD: a line has ends, a ring doesn't
            this._spherePoint(i, lastRadius, this._from);
            this._spherePoint(i, this.radius, this._to);
            const hit = player.hurtboxRig.intersectSegment(this._from, this._to, this.sphereRadius);
            if (!hit) continue;
            if (player.invulnerable && this._growth(this.radius) > 1) return; // AIGEN: a grown wave hits as soon as the i-frames end, if it is still there
            this.spent = true; // one check, whatever comes of it
            player.takeDamage(this.damage, this.attacker, {
                poiseDamage: this.poiseDamage,
                hitDirection: this.line ? this.ahead.clone() : dist > 0.001 ? new THREE.Vector3(dx / dist, 0, dz / dist) : null,
                severity: 1.2,
                knockdown: this.knockdown, // AIGEN
            });
            return;
        }
    }

    // green while the wave can still hurt, grey after
    _updateDebug(travelling) {
        const show = Boolean(game?.Debug?.enabled && game?.Debug?.showWireframe !== false) && travelling;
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
            this._spherePoint(i, this.radius, this._to);
            this.debugMesh.setMatrixAt(i, matrix.compose(this._to, turn, scale));
        }
        this.debugMesh.instanceMatrix.needsUpdate = true;
    }

    remove() {
        if (this.removed) return;
        this.removed = true;
        this.effect.destroy();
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
