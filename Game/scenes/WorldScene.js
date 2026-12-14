/** AIGEN
 * WorldScene loading the imported Blender map bundles (surface + lower visual & trimesh colliders)
 * and markers.json metadata (recommended FogExp2, camera far plane, rest zones, spawn points).
 */
import * as THREE from "three";
import GameScene from "../../Engine/GameObjects/Scene/GameScene.js";
import Environment from "../../Engine/GameObjects/Scene/Environment.js";
import GameCamera from "../../Engine/GameObjects/3D/GameCamera.js";
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import { Vector3 } from "../../Engine/Util/Math.js";
import { game } from "../scripts/Game.js";

export const MAP_ASSETS = Object.freeze({
    markersUrl: "/models/map/markers.json",
    surfaceVisual: "/models/map/surface_visual.glb",
    surfaceCollider: "/models/map/surface_collider.glb",
    lowerVisual: "/models/map/lower_visual.glb",
    lowerCollider: "/models/map/lower_collider.glb",
});

export async function loadMapMarkers() {
    const res = await fetch(MAP_ASSETS.markersUrl);
    if (!res.ok) {
        throw new Error(`Failed to load ${MAP_ASSETS.markersUrl}: HTTP ${res.status}`);
    }
    return res.json();
}

export function findMapMarker(markersData, name) {
    if (!markersData?.markers) return null;
    for (const areaList of Object.values(markersData.markers)) {
        if (!Array.isArray(areaList)) continue;
        const found = areaList.find((m) => m.name === name);
        if (found) return found;
    }
    return null;
}

async function addMapBundle(scene, visualUrl, colliderUrl) {
    const visualRoot = await game.Assets.instantiate(visualUrl);
    visualRoot.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
    scene.root.add(visualRoot);

    const colliderRoot = await game.Assets.instantiate(colliderUrl);
    colliderRoot.updateMatrixWorld(true);
    colliderRoot.visible = false;
    const colliderObj = new PhysicalObject(colliderRoot);
    colliderObj.tags.push("world");
    colliderObj.setColliderShape("trimesh");
    scene.addStaticObject(colliderObj);
}

export async function createWorldScene() {
    const markersData = await loadMapMarkers();
    const envCfg = markersData?.recommendedEnvironment ?? {};
    const fogCfg = envCfg.fog ?? { color: "#222933", density: 0.0045 };
    const fogColor = new THREE.Color(fogCfg.color ?? "#222933");

    const camera = new GameCamera();
    camera.root.far = envCfg.cameraFar ?? 500;
    camera.root.updateProjectionMatrix();
    camera.root.position.set(0, 3, 7);
    camera.lookAt(Vector3(0, 0.5, 0));

    const env = new Environment()
        .setBackground(fogColor.clone())
        .setExpFog(fogColor, fogCfg.density ?? 0.0045);
    env.addAmbientLight(0xd8e2f0, 0.6);
    env.addDirectionalLight(0xfff4e0, 1.35, Vector3(45, 80, 35), {
        castShadow: true,
        mapSize: 2048,
        extent: 90,
    });

    const scene = new GameScene("world", camera, env);
    scene.markers = markersData;
    scene.getMarker = (name) => findMapMarker(markersData, name);

    await addMapBundle(scene, MAP_ASSETS.surfaceVisual, MAP_ASSETS.surfaceCollider);
    await addMapBundle(scene, MAP_ASSETS.lowerVisual, MAP_ASSETS.lowerCollider);

    return scene;
}
