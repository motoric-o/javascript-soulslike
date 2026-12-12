/** AIGEN
 * TargetDummy for combat & lock-on testing:
 * - Uses ShaderLibrary.hitFlash for white hit-flash feedback
 * - Emits ParticleEmitter sparks on hit
 * - Grants player.releaseSoul(1) on defeat and auto-respawns after 2.5s
 */
import * as THREE from "three";
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import ParticleEmitter from "../../Engine/GameObjects/3D/Particle.js";
import ShaderLibrary from "../../Engine/Rendering/ShaderLibrary.js";
import { game } from "../scripts/Game.js";

export function createTargetDummy(scene, position = new THREE.Vector3(0, 0.9, -4.5)) {
    const geom = new THREE.CapsuleGeometry(0.45, 0.9, 6, 12);
    const mat = ShaderLibrary.hitFlash(game.Render, {
        color: 0x6b705c,
        flashColor: 0xffffff,
        flash: 0.0,
    });

    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.copy(position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const dummy = new PhysicalObject(mesh);
    dummy.colliderShape = "capsule";
    dummy.colliderParams = { halfHeight: 0.45, radius: 0.45 };

    dummy.maxHp = 120;
    dummy.hp = 120;
    dummy.isDead = false;
    dummy._flashTimer = 0;
    dummy._respawnTimer = 0;
    dummy._spawnPos = position.clone();

    const sparks = new ParticleEmitter({
        maxParticles: 32,
        rate: 0,
        lifetimeMin: 0.18,
        lifetimeMax: 0.35,
        speedMin: 2.5,
        speedMax: 5.5,
        spread: Math.PI * 0.65,
        direction: new THREE.Vector3(0, 1, 0),
        gravity: new THREE.Vector3(0, -12, 0),
        startColor: new THREE.Color(0xffd166),
        endColor: new THREE.Color(0xff4d00),
        emitting: false,
        position: position.clone(),
        size: 0.09,
    });
    scene.addObject(sparks);

    dummy.takeDamage = (amount, attacker) => {
        if (dummy.isDead) return;
        dummy.hp = Math.max(0, dummy.hp - amount);
        dummy._flashTimer = 0.14;
        if (mat.uniforms?.uFlash) {
            mat.uniforms.uFlash.value = 1.0;
        }
        const pos = dummy.getPosition();
        sparks.setPosition(pos.x, pos.y + 0.3, pos.z);
        sparks.burst(14);

        if (dummy.hp <= 0) {
            dummy.isDead = true;
            dummy._respawnTimer = 2.5;
            mesh.visible = false;
            if (attacker && typeof attacker.releaseSoul === "function") {
                attacker.releaseSoul(1);
            }
        }
    };

    scene.bindToUpdate((dt) => {
        if (dummy._flashTimer > 0) {
            dummy._flashTimer = Math.max(0, dummy._flashTimer - dt);
            if (mat.uniforms?.uFlash) {
                mat.uniforms.uFlash.value = dummy._flashTimer / 0.14;
            }
        }
        if (dummy.isDead) {
            dummy._respawnTimer -= dt;
            if (dummy._respawnTimer <= 0) {
                dummy.isDead = false;
                dummy.hp = dummy.maxHp;
                mesh.visible = true;
                dummy.setPosition(dummy._spawnPos.x, dummy._spawnPos.y, dummy._spawnPos.z);
            }
        }
    });

    scene.addStaticObject(dummy);
    scene.targetDummy = dummy;
    return dummy;
}
