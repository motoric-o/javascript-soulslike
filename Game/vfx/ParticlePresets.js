/** AIGEN
 * Reusable particle VFX presets built on Engine ParticleEmitter:
 * - Torch flames (optional flickering light), Memory Echo embers, Fog Gate mist, hit sparks
 * - Shared soft dot texture so particles are round instead of square
 * - createEmitter() + PARTICLE_PRESETS let any system spawn a preset with overrides
 * - One-shot bursts (hitSparks, bloodSpurt) remove themselves; looping emitters use removeEmitter()
 * - Enemy death dust that blows off the body while it dissolves (createDeathDust)
 */
import * as THREE from "three";
import ParticleEmitter from "../../Engine/GameObjects/3D/Particle.js";
import { game } from "../scripts/Game.js"; // AIGEN: to tell whether the game loop already steps an emitter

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
    // AIMOD: prompt 1: C05 Fountain of the four springs water jet droplets and basin splash mist
    // prompt 2: refine droplets & splash mist with NormalBlending and moonlit silver-blue tones to complement the continuous stream arcs
    fountainStream: {
        maxParticles: 64,
        rate: 48,
        lifetimeMin: 0.42,
        lifetimeMax: 0.62,
        speedMin: 1.05,
        speedMax: 1.45,
        spread: 0.11,
        direction: new THREE.Vector3(1, 0.3, 0),
        gravity: new THREE.Vector3(0, -6.8, 0),
        startColor: 0xd8e8f8,
        endColor: 0x5c7fa3,
        spawnRadius: 0.04,
        size: 0.075,
        opacity: 0.52,
        blending: THREE.NormalBlending,
    },
    fountainSplash: {
        maxParticles: 48,
        rate: 28,
        lifetimeMin: 0.55,
        lifetimeMax: 1.05,
        speedMin: 0.22,
        speedMax: 0.55,
        spread: 0.85,
        direction: new THREE.Vector3(0, 1, 0),
        gravity: new THREE.Vector3(0, -0.75, 0),
        startColor: 0xdbeafe,
        endColor: 0x3b5878,
        spawnRadius: 0.18,
        size: 0.30,
        opacity: 0.34,
        blending: THREE.NormalBlending,
    },
    // AIGEN: prompt 1: add chimney smoke and market square ambient dust presets for Kingdom Town map scripting
    // prompt 2: switch chimneySmoke to NormalBlending with higher opacity/size so dark smoke reads clearly against the night sky
    chimneySmoke: {
        maxParticles: 32,
        rate: 5.5,
        lifetimeMin: 4.5,
        lifetimeMax: 7.0,
        speedMin: 0.55,
        speedMax: 1.05,
        spread: 0.35,
        direction: new THREE.Vector3(0.28, 1.0, 0.12),
        gravity: new THREE.Vector3(0.06, 0.08, 0.02),
        startColor: 0x6b7280,
        endColor: 0x242a36,
        spawnRadius: 0.35,
        size: 2.2,
        opacity: 0.42,
        blending: THREE.NormalBlending,
    },
    marketDust: {
        maxParticles: 45,
        rate: 8.5,
        lifetimeMin: 3.8,
        lifetimeMax: 6.2,
        speedMin: 0.12,
        speedMax: 0.32,
        spread: 1.2,
        direction: new THREE.Vector3(0.35, 0.18, -0.15),
        gravity: new THREE.Vector3(0.02, -0.01, 0),
        startColor: 0xd9c7a6,
        endColor: 0x4b443b,
        spawnRadius: 11.0,
        size: 0.14,
        opacity: 0.28,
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
    // AIGEN: GameScene.addObject() only reaches the game loop when the scene is entered, so an emitter made
    // mid-game (blood, sparks, death dust) rendered but never moved. Those are stepped by stepRuntimeEmitters().
    if (!game?.dynamicObjects?.includes(emitter)) runtimeEmitters.add(emitter);
    return emitter;
}

const runtimeEmitters = new Set(); // AIGEN

/** AIGEN
 * prompt: weapon trails are stepped with the particles made mid-game, so hitstop freezes both
 * @param {{ update(dt: number): void, destroyed: boolean }} effect dropped once it is destroyed
 */
export function addRuntimeEffect(effect) {
    runtimeEmitters.add(effect);
}

/** AIGEN
 * prompt: emitters created after the scene was entered never moved; step them from the game's main loop
 * Called once per tick by MainLoop (after hitstop, so they freeze with the hit like everything else).
 */
export function stepRuntimeEmitters(dt) {
    for (const emitter of runtimeEmitters) {
        if (emitter.destroyed) {
            runtimeEmitters.delete(emitter);
            continue;
        }
        emitter.update(dt);
    }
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
/** AIGEN
 * prompt 1: replace the hit flash and sparks with a blood spurt, like the souls games
 * prompt 2: make it a fast spurt instead of a floating cloud
 * prompt 3: more blood, in a tighter stream along the hit direction
 * A tight, fast spray of dark droplets along the swing that drops hard, plus a brief small mist at the wound.
 * World-space and normally blended, so it reads as blood rather than glowing sparks.
 */
export function bloodSpurt(scene, position, direction = new THREE.Vector3(0, 1, 0), { color = 0x7a0707, scale = 1 } = {}) {
    if (!scene || !position) return null;
    const dir = toVec3(direction);
    if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
    dir.normalize();
    const base = new THREE.Color(color);
    const dark = base.clone().multiplyScalar(0.3);
    const droplets = createEmitter(scene, "hitSparks", position, {
        maxParticles: Math.ceil(110 * scale),
        persistent: true,
        blending: THREE.NormalBlending,
        lifetimeMin: 0.2,
        lifetimeMax: 0.42,
        speedMin: 6.0,
        speedMax: 12.0,
        spread: 0.2,
        direction: dir,
        gravity: new THREE.Vector3(0, -26, 0),
        startColor: base.getHex(),
        endColor: dark.getHex(),
        spawnRadius: 0.02,
        size: 0.06,
        opacity: 1.0,
    });
    const mist = createEmitter(scene, "hitSparks", position, {
        maxParticles: Math.ceil(14 * scale),
        persistent: true,
        blending: THREE.NormalBlending,
        lifetimeMin: 0.08,
        lifetimeMax: 0.16,
        speedMin: 2.0,
        speedMax: 4.0,
        spread: 0.5,
        direction: dir,
        gravity: new THREE.Vector3(0, -6, 0),
        startColor: base.getHex(),
        endColor: dark.getHex(),
        spawnRadius: 0.03,
        size: 0.13,
        opacity: 0.45,
    });
    droplets.burst(Math.round(90 * scale));
    mist.burst(Math.round(12 * scale));
    setTimeout(() => {
        removeEmitter(droplets);
        removeEmitter(mist);
    }, 650);
    return droplets;
}

/** AIGEN
 * prompt 1: blood spurt direction from the swing and the attacker's side, tipped a little upward
 * prompt 2: the blood follows the direction the hit comes from
 * prompt 3: the blood sprays back toward the attacker; the swing only tilts it to one side
 */
export function bloodDirection(hitDirection, victimPos, attackerPos) {
    const dir = new THREE.Vector3();
    if (victimPos && attackerPos) {
        const toward = toVec3(attackerPos).sub(toVec3(victimPos));
        toward.y = 0;
        if (toward.lengthSq() > 1e-6) dir.addScaledVector(toward.normalize(), 1.0);
    }
    if (hitDirection) dir.addScaledVector(toVec3(hitDirection).normalize(), dir.lengthSq() > 0 ? 0.3 : 1.0);
    dir.y += 0.2;
    return dir.lengthSq() > 1e-6 ? dir.normalize() : new THREE.Vector3(0, 1, 0);
}

/** AIGEN
 * prompt 1: white dust that blows off an enemy as it dissolves on death
 * prompt 2: the dust was too faint to see; make it denser, bigger and carried off by a stronger wind
 * A world-space emitter that never emits on its own: DeathDissolve moves it to body parts and bursts it.
 */
export function createDeathDust(scene, windDir) {
    const wind = toVec3(windDir);
    wind.y = 0;
    if (wind.lengthSq() < 1e-6) wind.set(0, 0, 1);
    wind.normalize();
    return createEmitter(scene, "hitSparks", [0, -999, 0], {
        maxParticles: 700,
        rate: 0,
        emitting: false,
        persistent: true,
        lifetimeMin: 1.0,
        lifetimeMax: 2.0,
        speedMin: 0.8,
        speedMax: 2.0,
        spread: 0.55,
        direction: wind.clone().addScaledVector(new THREE.Vector3(0, 1, 0), 0.7),
        gravity: wind.clone().multiplyScalar(3.0).add(new THREE.Vector3(0, 0.7, 0)),
        startColor: 0xf4f6fa,
        endColor: 0x000000,
        spawnRadius: 0.08,
        size: 0.13,
        opacity: 1.0,
    });
}

/** AIGEN
 * prompt 1: a short burst of dark particles at the player's chest for the First Remnant's grab
 * prompt 2: red instead of purple, like his sword
 * - Black smoke needs normal blending; the red flash and sparks keep it readable in a dark arena
 * - Fades out and removes itself on game time, so a paused game can't cut it short
 */
export function darkBlast(scene, position) {
    const everyWay = { persistent: true, direction: new THREE.Vector3(0, 0, 0), spread: 1 };
    const flash = createEmitter(scene, "hitSparks", position, {
        ...everyWay,
        maxParticles: 40,
        lifetimeMin: 0.3,
        lifetimeMax: 0.5,
        speedMin: 0.5,
        speedMax: 4.5,
        gravity: new THREE.Vector3(0, 0, 0),
        startColor: 0xff1f1a,
        endColor: 0x000000,
        size: 1.5,
        opacity: 0.5,
    });
    const smoke = createEmitter(scene, "hitSparks", position, {
        ...everyWay,
        maxParticles: 220,
        blending: THREE.NormalBlending,
        lifetimeMin: 0.6,
        lifetimeMax: 1.0,
        speedMin: 0.4,
        speedMax: 2.6,
        gravity: new THREE.Vector3(0, 0.8, 0),
        startColor: 0x040102,
        endColor: 0x160606,
        spawnRadius: 0.25,
        size: 0.7,
        opacity: 0.9,
    });
    const sparks = createEmitter(scene, "hitSparks", position, {
        ...everyWay,
        maxParticles: 110,
        lifetimeMin: 0.3,
        lifetimeMax: 0.6,
        speedMin: 4.0,
        speedMax: 9.0,
        gravity: new THREE.Vector3(0, -3, 0),
        startColor: 0xff9a85,
        endColor: 0x000000,
        spawnRadius: 0.05,
        size: 0.1,
    });
    flash.root.renderOrder = 1; // behind the smoke, so the black shows against it
    smoke.root.renderOrder = 2;
    sparks.root.renderOrder = 3;
    flash.burst(40);
    smoke.burst(220);
    sparks.burst(110);
    fadeAndRemove(flash, 0.5);
    fadeAndRemove(smoke, 1.0);
    fadeAndRemove(sparks, 0.6);
}

/** AIGEN
 * prompt: fade a one-shot burst out over its life and remove it when it ends
 */
function fadeAndRemove(emitter, life) {
    const material = emitter.root.material;
    const opacity = material.opacity;
    const step = emitter.update.bind(emitter);
    let age = 0;
    emitter.update = (dt) => {
        step(dt);
        age += dt;
        material.opacity = opacity * Math.max(0, 1 - (age / life) ** 2);
        if (age >= life) removeEmitter(emitter);
    };
}

/** AIGEN
 * prompt: add combat effects: a block throws a short spray of orange sparks back toward the attacker, more for a heavy blade and most when the guard breaks
 * @param {number} strength 1 for a light hit, up to about 2.5 for a broken guard
 */
export function blockSparks(scene, position, direction, strength = 1) {
    if (!scene || !position) return;
    const sparks = createEmitter(scene, "hitSparks", position, {
        maxParticles: 90,
        persistent: true,
        lifetimeMin: 0.12,
        lifetimeMax: 0.32,
        speedMin: 2.5,
        speedMax: 5.5 + 1.5 * strength,
        spread: 0.55,
        direction: toVec3(direction),
        gravity: new THREE.Vector3(0, -15, 0),
        startColor: 0xffa040,
        endColor: 0x3a0a00,
        spawnRadius: 0.04,
        size: 0.055,
    });
    sparks.burst(Math.round(22 * strength));
    fadeAndRemove(sparks, 0.32);
}

/** AIGEN
 * prompt: add combat effects: a parry must look clearly different from a block: a ring of brighter, pale gold sparks
 * The ring faces the attacker. A small one at the chest shows that an enemy's posture ran out.
 * @param {number} strength 1 for a parry
 */
export function parryRing(scene, position, facing, strength = 1) {
    if (!scene || !position) return;
    const forward = toVec3(facing).setY(0);
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, 1);
    forward.normalize();
    const side = new THREE.Vector3(forward.z, 0, -forward.x);
    const count = Math.round(56 * strength);
    const ring = createEmitter(scene, "hitSparks", position, {
        maxParticles: count,
        persistent: true,
        lifetimeMin: 0.18,
        lifetimeMax: 0.27,
        gravity: new THREE.Vector3(0, -3, 0),
        startColor: 0xffedb0,
        endColor: 0x6b4a10,
        spawnRadius: 0.03,
        size: 0.075,
    });
    ring.burst(count);
    ring.particles.forEach((p, i) => {
        const angle = (i / count) * Math.PI * 2;
        const speed = (4.2 + Math.random() * 1.2) * Math.sqrt(strength);
        const velocity = side.clone().multiplyScalar(Math.cos(angle) * speed).addScaledVector(forward, 0.8);
        [p.vx, p.vy, p.vz] = [velocity.x, Math.sin(angle) * speed, velocity.z];
    });
    fadeAndRemove(ring, 0.27);
}

/** AIGEN
 * prompt: add combat effects: dust and a few stone chips where a heavy blade lands or a boss takes off and lands; in the final arena's pool it splashes instead
 * @param {{ size?: number, chips?: number }} options size: about how far the dust spreads, in metres
 */
export function groundImpact(scene, position, { size = 1, chips = 0 } = {}) {
    if (!scene || !position) return;
    // AIGEN: prompt: the river and the ponds splash too
    if (scene.waterSplashes?.isStandingIn(position)) {
        scene.waterSplashes.splashAt(position, 1.5 * size);
        return;
    }
    if (scene.isInPool?.(position) && scene.arenaPool) {
        scene.arenaPool.splash(toVec3(position), size);
        return;
    }
    const at = toVec3(position);
    at.y += 0.08;
    const common = { persistent: true, blending: THREE.NormalBlending };
    const count = Math.round(26 * size);
    const dust = createEmitter(scene, "hitSparks", at, {
        ...common,
        maxParticles: count,
        lifetimeMin: 0.45,
        lifetimeMax: 0.9,
        speedMin: 1.2,
        speedMax: 3 * size,
        spread: 1,
        direction: new THREE.Vector3(0, 0.35, 0),
        gravity: new THREE.Vector3(0, 0.25, 0),
        startColor: 0x4a4239,
        endColor: 0x26221f,
        spawnRadius: 0.3 * size,
        size: 0.55 * Math.sqrt(size),
        opacity: 0.32,
    });
    dust.burst(count);
    for (const p of dust.particles) p.vy = Math.abs(p.vy) * 0.35; // it rolls outward, low over the floor
    fadeAndRemove(dust, 0.9);
    if (!chips) return;
    const stones = createEmitter(scene, "hitSparks", at, {
        ...common,
        maxParticles: chips,
        lifetimeMin: 0.3,
        lifetimeMax: 0.55,
        speedMin: 2,
        speedMax: 4.5,
        spread: 0.7,
        gravity: new THREE.Vector3(0, -16, 0),
        startColor: 0x5f5850,
        endColor: 0x3a342e,
        spawnRadius: 0.06,
        size: 0.07,
    });
    stones.burst(chips);
    fadeAndRemove(stones, 0.55);
}

/** AIMOD
 * prompt 1: Four cardinal water jet streams and surface splash mist emitters for C05 Fountain of the four springs
 * prompt 2: match splash landing radius (1.55 m) to the curved water stream arcs
 */
export function fountainSprings(scene, position, { spoutRadius = 1.01, spoutHeight = 1.02, splashRadius = 1.55 } = {}) {
    const base = toVec3(position);
    const emitters = [];
    const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
    ];
    for (const [dx, dz] of dirs) {
        const spoutPos = new THREE.Vector3(base.x + dx * spoutRadius, base.y + spoutHeight, base.z + dz * spoutRadius);
        const dir = new THREE.Vector3(dx, 0.32, dz).normalize();
        emitters.push(createEmitter(scene, "fountainStream", spoutPos, { direction: dir }));

        const splashPos = new THREE.Vector3(base.x + dx * splashRadius, base.y + 0.06, base.z + dz * splashRadius);
        emitters.push(createEmitter(scene, "fountainSplash", splashPos));
    }
    return emitters;
}
