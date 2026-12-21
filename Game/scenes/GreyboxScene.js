/** AIGEN
 * prompt: create temporary GreyboxScene with expanded ground, lighting, and camera (no blue cube)
 */
import * as THREE from "three";
import GameScene from "../../Engine/GameObjects/Scene/GameScene.js";
import Environment from "../../Engine/GameObjects/Scene/Environment.js";
import GameCamera from "../../Engine/GameObjects/3D/GameCamera.js";
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import FogGate from "../entities/FogGate.js"; // AIGEN: test fog gate
import { Vector3 } from "../../Engine/Util/Math.js";

export function createGreyboxScene() {
    const camera = new GameCamera();
    camera.root.position.set(0, 3, 7);
    camera.lookAt(Vector3(0, 0.5, 0));

    const env = new Environment()
        .setBackground(new THREE.Color(0x16162a));
    env.addAmbientLight(0xffffff, 0.55);
    env.addDirectionalLight(0xffffff, 1.2, Vector3(8, 14, 10), {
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

    scene.killPlaneY = -15; // AIGEN: falling off the greybox floor kills

    // AIGEN: a free-standing fog gate for testing the push-through (stored like the world's, so cleanup removes it)
    scene.fogGates = {
        GREYBOX_TEST: new FogGate(scene, { id: "GREYBOX_TEST", position: [-8, 0, 10], yaw: 0, width: 4, height: 4, arched: true, entrySide: -1 }), // AIMOD: entered from the spawn side
    };

    return scene;
}
