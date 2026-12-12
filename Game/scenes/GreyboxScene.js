/** AIGEN
 * prompt: create temporary GreyboxScene with expanded ground, lighting, and camera (no blue cube)
 */
import * as THREE from "three";
import GameScene from "../../Engine/GameObjects/Scene/GameScene.js";
import Environment from "../../Engine/GameObjects/Scene/Environment.js";
import GameCamera from "../../Engine/GameObjects/3D/GameCamera.js";
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import { Vector3 } from "../../Engine/Util/Math.js";
import { createTargetDummy } from "../entities/TargetDummy.js";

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

    // Expanded 32x32 static ground
    const groundMesh = new THREE.Mesh(
        new THREE.BoxGeometry(32, 0.5, 32),
        new THREE.MeshStandardMaterial({ color: 0x2b2d42 })
    );
    groundMesh.position.set(0, -0.25, 0);
    groundMesh.receiveShadow = true;
    scene.addStaticObject(new PhysicalObject(groundMesh));

    /** AIMOD: spawn TargetDummy for combat & lock-on testing */
    createTargetDummy(scene, new THREE.Vector3(0, 0.9, -4.5));

    return scene;
}
