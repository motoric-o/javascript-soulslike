/** AIGEN
 * prompt: load the surface and lower navmeshes once, outside WorldScene.js, so enemies can path around obstacles
 */
import Navigation from "../../Engine/Core/Navigation.js";
import { game } from "../scripts/Game.js";
import { MVP_MAP } from "../data/maps/mvp.js"; // AIGEN: read underground navmesh threshold from map definition

const NAVMESHES = {
    surface: "/models/map/navmesh_surface.glb",
    lower: "/models/map/navmesh_lower.glb",
};
const LOWER_LEVEL_Y = -30; // the surface navmesh ends at -17.9, the lower one starts at -50

let cached = null;

/** Builds both navmesh zones once and reuses them. Resolves to null if they can't be loaded. */
export function loadWorldNavigation(mapDef = MVP_MAP) {
    cached ??= build(mapDef).catch((err) => {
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
