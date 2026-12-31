/** AIGEN
 * prompt: create temporary GreyboxScene with expanded ground, lighting, and camera (no blue cube)
 */
import * as THREE from "three";
import GameScene from "../../Engine/GameObjects/Scene/GameScene.js";
import Environment from "../../Engine/GameObjects/Scene/Environment.js";
import GameCamera from "../../Engine/GameObjects/3D/GameCamera.js";
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import FogGate from "../entities/FogGate.js"; // AIGEN: test fog gate
import Ladder from "../entities/Ladder.js"; // AIGEN
import { TORCH_POST_ASSET, TORCH_POST_FLAME_LOCAL } from "../config/atmosphere/presets.js";
import { torchFlame } from "../vfx/ParticlePresets.js";
import { createWorldAmbientAudio } from "./WorldAmbientAudio.js";
import { game } from "../scripts/Game.js";
import { Vector3 } from "../../Engine/Util/Math.js";

/** AIGEN
 * prompt: a separate walled platform for each boss, linked by Memory Echoes, so testing one never wakes or resets another
 * - Each platform is ARENA_SIZE metres square and far from the main floor. MainLoop.js puts the boss and the echo on it
 * - A new boss needs an entry here, one in MEMORY_ECHO_DESTINATIONS and one in GREYBOX_BOSSES (both in MainLoop.js)
 */
export const BOSS_PLATFORMS = {
    geron: { x: 120, z: 0, color: 0x3d4230 },
    final_boss: { x: 200, z: 0, color: 0x3a2b42 },
};
const ARENA_SIZE = 44;
const WALL_HEIGHT = 5;
const WALL_THICKNESS = 1;

function addBossPlatform(scene, { x, z, color }) {
    const addBox = (w, h, d, px, py, pz, material) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
        mesh.position.set(px, py, pz);
        mesh.receiveShadow = true;
        scene.addStaticObject(new PhysicalObject(mesh));
    };
    const half = ARENA_SIZE / 2;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x555b66, roughness: 0.8 });
    addBox(ARENA_SIZE, 0.5, ARENA_SIZE, x, -0.25, z, new THREE.MeshStandardMaterial({ color }));
    const y = WALL_HEIGHT / 2 - 0.5; // reaches the bottom of the floor
    for (const side of [-1, 1]) {
        const offset = side * (half + WALL_THICKNESS / 2);
        addBox(WALL_THICKNESS, WALL_HEIGHT, ARENA_SIZE + WALL_THICKNESS * 2, x + offset, y, z, wallMat);
        addBox(ARENA_SIZE, WALL_HEIGHT, WALL_THICKNESS, x, y, z + offset, wallMat);
    }
}

// USER
export function createGreyboxScene() {
    const camera = new GameCamera();
    camera.root.position.set(0, 3, 7);
    camera.lookAt(Vector3(0, 0.5, 0));

    const env = new Environment()
        .setBackground(new THREE.Color(0x16162a));
    env.addAmbientLight(0xffffff, 0.55);
    const sun = env.addDirectionalLight(0xffffff, 1.2, Vector3(8, 14, 10), {
        castShadow: true,
        mapSize: 2048,
        extent: 20,
    });

    const scene = new GameScene("greybox", camera, env);

    // AIMOD: 64x64 static ground (was 32x32) so there is room to stay out of the knights' aggro range
    const groundMesh = new THREE.Mesh(
        new THREE.BoxGeometry(64, 0.5, 64),
        new THREE.MeshStandardMaterial({ color: 0x2b2d42 })
    );
    groundMesh.position.set(0, -0.25, 0);
    groundMesh.receiveShadow = true;
    scene.addStaticObject(new PhysicalObject(groundMesh));
    scene.groundMesh = groundMesh;

    for (const platform of Object.values(BOSS_PLATFORMS)) addBossPlatform(scene, platform); // AIGEN

    /** AIGEN
     * prompt: add a ramp and elevated platform in GreyboxScene for testing Fall and Land animations
     */
    const rampMat = new THREE.MeshStandardMaterial({ color: 0x555b66, roughness: 0.8 });
    const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.3, 8.0), rampMat);
    rampMesh.position.set(6, 1.0, 2);
    rampMesh.rotation.x = -Math.atan2(2.2, 8.0);
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    scene.addStaticObject(new PhysicalObject(rampMesh));

    /** AIGEN
     * prompt: something to hide behind near the two crossbow enemies
     */
    for (const x of [16, -16]) {
        const cover = new THREE.Mesh(new THREE.BoxGeometry(3, 2.6, 0.6), rampMat);
        cover.position.set(x, 1.3, 15);
        cover.rotation.y = x > 0 ? Math.PI / 4 : -Math.PI / 4;
        cover.castShadow = true;
        cover.receiveShadow = true;
        scene.addStaticObject(new PhysicalObject(cover));
    }

    /** AIGEN
     * prompt: a 12 m block and a low one with a ladder each, to test climbing, falling and an even and an odd number of rungs
     * Out of the way of the enemies, with the ladders on the sunny side. The rungs are 0.3 m in front of the wall.
     */
    const addLadderBlock = (width, height, x, z) => {
        const block = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), rampMat);
        block.position.set(x, height / 2, z);
        block.castShadow = true;
        block.receiveShadow = true;
        scene.addStaticObject(new PhysicalObject(block));
    };
    addLadderBlock(8, 12, 26, 2);
    addLadderBlock(4, 3.375, 15, 3);
    addLadderBlock(4, 9, 26, -12); // AIGEN: 9 m block for testing modelled ladders (moved from x=36 onto the 64x64 ground plate)
    const modelLadder = new Ladder(scene, { id: "GREYBOX_MODEL", base: Vector3(26, 0, -9.7), yaw: Math.PI, rungs: 24 });
    const foldedModelLadder = new Ladder(scene, { id: "LADDER_TEST_MODEL", base: Vector3(26, 0, -14.3), yaw: 0, rungs: 24, folded: true });
    scene.ladders = [
        new Ladder(scene, { id: "GREYBOX_TALL", base: Vector3(26, 0, 6.3), yaw: Math.PI, rungs: 32 }),
        new Ladder(scene, { id: "LADDER_TEST", base: Vector3(15, 0, 5.3), yaw: Math.PI, rungs: 9, folded: true }), // AIMOD: folded shortcut ladder for Phase 5
        new Ladder(scene, { id: "GREYBOX_SHORT_ACCESS", base: Vector3(15, 0, 0.7), yaw: 0, rungs: 9 }), // AIGEN: unfolded ladder on the back of the short block to climb up and kick LADDER_TEST
        modelLadder,
        foldedModelLadder,
    ];
    /** AIGEN
     * prompt: load the forest ladder model onto the two greybox test ladders, falling back to drawn ladders on failure
     */
    const FOREST_LADDER_ASSET = "/models/map_v2/forest_ladders.glb";
    for (const ladder of [modelLadder, foldedModelLadder]) {
        game.Assets.instantiate(FOREST_LADDER_ASSET)
            .then((root) => {
                let found = null;
                root.traverse((child) => {
                    if (!found && child.userData?.marker === "LADDER_FOREST_CLIFF" && !child.userData?.part) found = child;
                });
                if (found) ladder.useModel(found);
                else console.warn(`[GreyboxScene] LADDER_FOREST_CLIFF not found in ${FOREST_LADDER_ASSET}`);
            })
            .catch((err) => console.warn(`[GreyboxScene] Could not load ${FOREST_LADDER_ASSET}:`, err));
    }

    scene.killPlaneY = -15; // AIGEN: falling off the greybox floor kills

    // AIGEN: a free-standing fog gate for testing the push-through (stored like the world's, so cleanup removes it)
    scene.fogGates = {
        GREYBOX_TEST: new FogGate(scene, { id: "GREYBOX_TEST", position: [-8, 0, 10], yaw: 0, width: 4, height: 4, arched: true, entrySide: -1 }), // AIMOD: entered from the spawn side
    };

    // AIGEN: test torch & water fountain in Greybox for verifying positional ambient audio
    const torchBasePos = new THREE.Vector3(-12, 0, -6);
    const torchFlamePos = torchBasePos.clone().add(new THREE.Vector3(...TORCH_POST_FLAME_LOCAL));
    scene.vfxEmitters = [
        torchFlame(scene, torchFlamePos, { light: false, maxParticles: 32, rate: 24, spawnRadius: 0.03, size: 0.13 }),
    ];
    env.addPointLight(0xff7722, 8.5, torchFlamePos, 14, 1.7, false);
    game.Assets.instantiate(TORCH_POST_ASSET)
        .then((post) => {
            if (!scene.root) return;
            post.position.copy(torchBasePos);
            post.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });
            scene.root.add(post);
        })
        .catch(() => {});

    const fountainBasePos = new THREE.Vector3(14, 0, -14);
    const fountainGroup = new THREE.Group();
    fountainGroup.name = "GreyboxFountain";
    fountainGroup.position.copy(fountainBasePos);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.85 });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0c4a6e, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.1 });
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 0.7, 20), stoneMat);
    basin.position.y = 0.35;
    basin.castShadow = true;
    basin.receiveShadow = true;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.1, 20), waterMat);
    water.position.y = 0.68;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 2.1, 12), stoneMat);
    spire.position.y = 1.15;
    spire.castShadow = true;
    const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.4, 0.35, 16), stoneMat);
    topBowl.position.y = 2.05;
    topBowl.castShadow = true;
    fountainGroup.add(basin, water, spire, topBowl);
    scene.addStaticObject(new PhysicalObject(fountainGroup));
    env.addPointLight(0x7dd3fc, 5.0, fountainBasePos.clone().add(new THREE.Vector3(0, 1.8, 0)), 14, 1.7, false);

    const updateAmbientAudio = createWorldAmbientAudio(scene, {
        torchPositions: [torchFlamePos],
        fountainPosition: fountainBasePos.clone().add(new THREE.Vector3(0, 1.0, 0)),
    });

    // AIGEN: the sun's shadow area follows the player, or the boss platforms would have no shadows. MainLoop.js calls it
    const sunOffset = sun.position.clone();
    scene.updateShadowTarget = (playerPos) => {
        sun.target.position.set(Math.round(playerPos.x), 0, Math.round(playerPos.z));
        sun.target.updateMatrixWorld();
        sun.position.copy(sun.target.position).add(sunOffset);
        updateAmbientAudio(playerPos);
    };

    return scene;
}
