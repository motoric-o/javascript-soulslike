/** AIGEN
 * prompt: cleanup index.js so it's only containing needed codes for basic rendering
 */
import * as THREE from "three";
import Game from "./engine/Game.js";
import GameScene from "./engine/GameObjects/Scene/GameScene.js";
import Environment from "./engine/GameObjects/Scene/Environment.js";
import GameCamera from "./engine/GameObjects/3D/GameCamera.js";
import PhysicalObject from "./engine/GameObjects/3D/PhysicalObject.js";
import { Vector3 } from "./engine/Util/Math.js";

const game = new Game({
    clearColor: 0x16162a,
    startScene: "main"
});
await game.init();

const camera = new GameCamera();
camera.root.position.set(0, 3, 7);
camera.lookAt(Vector3(0, 0.5, 0));

const env = new Environment()
    .setBackground(new THREE.Color(0x16162a));
env.addAmbientLight(0xffffff, 0.55);
env.addDirectionalLight(0xffffff, 1.2, Vector3(8, 14, 10), { castShadow: true });

const scene = new GameScene("main", camera, env);

// Ground
const groundMesh = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.5, 16),
    new THREE.MeshStandardMaterial({ color: 0x2b2d42 })
);
groundMesh.position.set(0, -0.25, 0);
groundMesh.receiveShadow = true;
scene.addStaticObject(new PhysicalObject(groundMesh));

// Sample Cube
const cubeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
);
cubeMesh.position.set(0, 0.5, 0);
cubeMesh.castShadow = true;
scene.addStaticObject(new PhysicalObject(cubeMesh));

game.Scene.addScene(scene);
game.start();
