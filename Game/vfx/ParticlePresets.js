/** AIGEN
 * Reusable particle VFX presets built on Engine ParticleEmitter:
 * - Torch flames (optional flickering light), Memory Echo embers, Fog Gate mist, hit sparks
 * - Shared soft dot texture so particles are round instead of square
 * - createEmitter() + PARTICLE_PRESETS let any system spawn a preset with overrides
 * - One-shot bursts (hitSparks) remove themselves; looping emitters use removeEmitter()
 */
import * as THREE from "three";
import ParticleEmitter from "../../Engine/GameObjects/3D/Particle.js";

let softDot = null;

/** AIGEN
 * prompt: shared radial-gradient canvas texture so PointsMaterial particles render as soft dots instead of squares
 */
export function getSoftDot() {
    if (softDot) return softDot;
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    softDot = new THREE.CanvasTexture(canvas);
    softDot.colorSpace = THREE.SRGBColorSpace;
    return softDot;
}

/** AIGEN
 * prompt: tuned ParticleEmitter option sets for torch flames, Memory Echo embers, fog mist and hit sparks
 */
export const PARTICLE_PRESETS = Object.freeze({
    torchFlame: {
        maxParticles: 60,
        rate: 40,
        lifetimeMin: 0.35,
        lifetimeMax: 0.7,
        speedMin: 0.6,
        speedMax: 1.3,
        spread: 0.25,
        direction: new THREE.Vector3(0, 1, 0),
        gravity: new THREE.Vector3(0, 0.8, 0),
        startColor: 0xffc24a,
        endColor: 0x2a0500,
        spawnRadius: 0.06,
        size: 0.22,
        opacity: 1.0,
    },
    memoryEchoEmbers: {
        maxParticles: 40,
        rate: 10,
        lifetimeMin: 1.6,
        lifetimeMax: 2.8,
        speedMin: 0.15,
        speedMax: 0.45,
        spread: 0.6,
        direction: new THREE.Vector3(0, 1, 0),
        gravity: new THREE.Vector3(0, 0.12, 0),
        startColor: 0xe0f2fe,
        endColor: 0x0b2233,
        spawnRadius: 0.35,
        size: 0.09,
        opacity: 0.95,
    },
    fogMist: {
        maxParticles: 120,
        rate: 30,
        lifetimeMin: 2.0,
        lifetimeMax: 3.5,
        speedMin: 0.1,
        speedMax: 0.35,
        spread: 1.0,
        direction: new THREE.Vector3(0, 1, 0),
        gravity: new THREE.Vector3(0, 0.05, 0),
        startColor: 0x5b6b80,
        endColor: 0x000000,
        spawnRadius: 1.2,
        size: 0.9,
        opacity: 0.35,
    },
    hitSparks: {
        maxParticles: 60,
        rate: 0,
        emitting: false,
        lifetimeMin: 0.25,
        lifetimeMax: 0.5,
        speedMin: 3.0,
        speedMax: 6.5,
        spread: 0.9,
        direction: new THREE.Vector3(0, 1, 0),
        gravity: new THREE.Vector3(0, -14, 0),
        startColor: 0xfff1b8,
        endColor: 0x3a0a00,
        spawnRadius: 0.08,
        size: 0.2,
        opacity: 1.0,
    },
});

/** AIGEN
 * prompt: accept THREE.Vector3, [x, y, z] arrays (markers.json) or {x, y, z} objects as positions
 */
function toVec3(v) {
    if (v?.isVector3) return v.clone();
    if (Array.isArray(v)) return new THREE.Vector3(v[0], v[1], v[2]);
    return new THREE.Vector3(v?.x ?? 0, v?.y ?? 0, v?.z ?? 0);
}

/** AIGEN
 * prompt: build a ParticleEmitter from a named preset with per-call overrides, apply the soft dot texture, and add it to the scene
 */
export function createEmitter(scene, presetName, position, overrides = {}) {
    const preset = PARTICLE_PRESETS[presetName];
    if (!preset) throw new Error(`Unknown particle preset: ${presetName}`);
    const options = { ...preset, ...overrides, position: toVec3(position) };
    options.direction = toVec3(options.direction ?? [0, 1, 0]);
    options.gravity = toVec3(options.gravity ?? [0, 0, 0]);
    const emitter = new ParticleEmitter(options);
    emitter.root.material.map = getSoftDot();
    emitter.root.material.needsUpdate = true;
    scene.addObject(emitter);
    return emitter;
}

/** AIGEN
 * prompt: stop, detach and destroy an emitter safely so the game loop drops it
 */
export function removeEmitter(emitter) {
    if (!emitter || emitter.destroyed) return;
    emitter.stop();
    emitter.root.removeFromParent();
    emitter.destroy();
}

/** AIGEN
 * prompt: torch and sconce flame emitter with an optional flickering point light that is removed with the emitter
 */
export function torchFlame(
    scene,
    position,
    {
        light = false,
        lightColor = 0xff8a3d,
        lightIntensity = 7.5,
        lightDistance = 12,
        lightDecay = 2,
        ...overrides
    } = {}
) {
    const emitter = createEmitter(scene, "torchFlame", position, overrides);
    if (light) {
        // #AI GEN - Prompt: raise default torch PointLight intensity & distance so warm orange light reads clearly under surface lighting
        const lamp = new THREE.PointLight(lightColor, lightIntensity, lightDistance, lightDecay);
        lamp.castShadow = false;
        lamp.position.copy(toVec3(position)).add(new THREE.Vector3(0, 0.12, 0));
        scene.root.add(lamp);
        let t = Math.random() * 10;
        emitter.bindToStepped((self, dt) => {
            t += dt;
            const flicker = Math.sin(t * 11.0) * 0.1 + Math.sin(t * 23.0) * 0.07;
            lamp.intensity = lightIntensity * (1.0 + flicker);
        });
        emitter.onDestroy.push(() => lamp.removeFromParent());
        emitter.light = lamp;
    }
    return emitter;
}

/** AIGEN
 * prompt: slow rising soft blue embers for Memory Echo checkpoints
 */
export function memoryEchoEmbers(scene, position, overrides = {}) {
    return createEmitter(scene, "memoryEchoEmbers", position, overrides);
}

/** AIGEN
 * prompt: low drifting mist emitter used at the base of Fog Gate walls
 */
export function fogMist(scene, position, overrides = {}) {
    return createEmitter(scene, "fogMist", position, overrides);
}

/** AIGEN
 * prompt: one-shot hit spark burst that cleans itself up after the longest spark dies
 */
export function hitSparks(scene, position, direction = new THREE.Vector3(0, 1, 0), count = 28) {
    const emitter = createEmitter(scene, "hitSparks", position, { direction: toVec3(direction) });
    emitter.burst(count);
    setTimeout(() => removeEmitter(emitter), (PARTICLE_PRESETS.hitSparks.lifetimeMax + 0.1) * 1000);
    return emitter;
}