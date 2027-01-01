/** AIGEN
 * prompt 1: load the surface and lower navmeshes once, outside WorldScene.js, so enemies can path around obstacles
 * prompt 2: load the paths of the active map: two GLB files on the MVP map, one JSON file per ready area on the new one. Without its file an area only has straight lines
 * prompt 3: draw the paths as coloured lines a little above the floor
 */
import * as THREE from "three";
import Navigation from "../../Engine/Core/Navigation.js";
import { game } from "../scripts/Game.js";
import { MVP_MAP } from "../data/maps/mvp.js"; // AIGEN: read underground navmesh threshold from map definition

const NAVMESHES = {
    surface: "/models/map/navmesh_surface.glb",
    lower: "/models/map/navmesh_lower.glb",
};
const LOWER_LEVEL_Y = -30; // the surface navmesh ends at -17.9, the lower one starts at -50

const LINE_COLORS = [0x33ff88, 0xffcc33, 0x33bbff, 0xff66cc, 0xff7744, 0xbb88ff];
const LINE_HEIGHT = 0.25; // meters above the floor

let cached = null;

/** Builds the navmesh zones of the active map once and reuses them. Resolves to null if they can't be loaded. */
export function loadWorldNavigation(mapDef = MVP_MAP) {
    cached ??= (mapDef.navmeshes ? buildAreas(mapDef) : build(mapDef)).catch((err) => {
        console.warn("[WorldNavigation] enemies will walk in straight lines:", err);
        cached = null;
        return null;
    });
    return cached;
}

async function build(mapDef) {
    const navigation = new Navigation();
    const lowerLevelY = mapDef?.underground?.navLowerY ?? LOWER_LEVEL_Y;
    for (const [zone, url] of Object.entries(NAVMESHES)) {
        const gltf = await game.Assets.load(url);
        gltf.scene.updateMatrixWorld(true);
        let geometry = null;
        gltf.scene.traverse((child) => {
            if (child.isMesh && !geometry) geometry = child.geometry.clone().applyMatrix4(child.matrixWorld);
        });
        if (!geometry) throw new Error(`${url} has no mesh`);
        navigation.loadNavMesh(zone, geometry);
    }
    return {
        navigation,
        zoneFor: (position) => (position.y < lowerLevelY ? "lower" : "surface"),
    };
}

/** One zone per ready area, made by tools/build-navmesh.js. EnemyNavigator walks straight in a zone that isn't there. */
async function buildAreas(mapDef) {
    const navigation = new Navigation();
    await Promise.all(mapDef.ready.filter((area) => mapDef.navmeshes[area]).map(async (area) => { // AIMOD: castle_walls is scenery without enemies, so it has no paths
        const url = mapDef.navmeshes[area];
        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const { positions, indices } = await res.json();
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
            geometry.setIndex(indices);
            navigation.loadNavMesh(area, geometry);
        } catch (err) {
            console.warn(`[WorldNavigation] enemies in the area "${area}" will walk in straight lines, because ${url} can't be loaded. Make it with: npm run build:navmesh -- ${area}`, err);
        }
    }));
    return { navigation, zoneFor: (position) => mapDef.areaAt(position) };
}

/** Draws every zone. Parts that aren't connected have different colors, so a gap in a doorway or on stairs shows. */
export function drawNavigation(scene, navigation) {
    let part = 0;
    for (const { vertices, groups } of Object.values(navigation.pathfinder.zones)) {
        for (const nodes of groups) {
            const points = [];
            for (const { vertexIds } of nodes) {
                vertexIds.forEach((id, i) => points.push(vertices[id], vertices[vertexIds[(i + 1) % 3]]));
            }
            const geometry = new THREE.BufferGeometry().setFromPoints(points).translate(0, LINE_HEIGHT, 0);
            const material = new THREE.LineBasicMaterial({ color: LINE_COLORS[part % LINE_COLORS.length], fog: false });
            scene.root.add(new THREE.LineSegments(geometry, material));
            part += 1;
        }
    }
}
