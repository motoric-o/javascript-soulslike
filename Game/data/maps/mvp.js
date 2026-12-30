/** AIGEN
 * prompt: create MVP map definition with surface base, split forest/town areas, far proxy models, fog densities, and height/underground bounds
 */
export const MVP_MAP = Object.freeze({
    id: "mvp",
    markersUrl: "/models/map/markers.json",
    surfaceVisual: "/models/map/opt/surface_visual.glb",
    base: "/models/map/opt/base.glb",
    surfaceInstances: Object.freeze({
        library: "/models/map/opt/instances.glb",
        copies: "/models/map/opt/instances.json",
    }),
    surfaceCollider: "/models/map/surface_collider.glb",
    lowerVisual: "/models/map/lower_visual.glb",
    lowerCollider: "/models/map/lower_collider.glb",
    killPlaneY: -70,
    cameraFar: 500,
    underground: Object.freeze({
        surfaceHideY: -30,
        lowerShowY: -18,
        shadowFadeTop: -16,
        shadowFadeBottom: -20,
        dimTop: -16,
        dimBottom: -24,
        navLowerY: -30,
    }),
    areas: Object.freeze([
        Object.freeze({
            id: "forest",
            visual: "/models/map/opt/forest.glb",
            farModel: "/models/map/opt/forest_far.glb",
            // Forest camp and western trail: town is > 50 m away behind trees, so town_far is shown.
            box: Object.freeze({ min: [-200, -35, -200], max: [65, 100, 200] }),
            full: Object.freeze([]),
            far: Object.freeze(["town"]),
            fogDensity: 0.0045,
        }),
        Object.freeze({
            id: "gate",
            visual: null,
            farModel: null,
            // Transition zone around the x = 114 gate: keep both forest and town full so neither side
            // ever switches to a far proxy while the player is near it.
            box: Object.freeze({ min: [55, -35, -200], max: [150, 100, 200] }),
            full: Object.freeze(["forest", "town"]),
            far: Object.freeze([]),
            fogDensity: 0.0045,
        }),
        Object.freeze({
            id: "town",
            visual: "/models/map/opt/town.glb",
            farModel: "/models/map/opt/town_far.glb",
            // Market plaza and Geron's courtyard: behind the barbican walls, so forest switches to forest_far.
            box: Object.freeze({ min: [140, -35, -200], max: [400, 100, 200] }),
            full: Object.freeze([]),
            far: Object.freeze(["forest"]),
            fogDensity: 0.0045,
        }),
    ]),
});

export function validateMapDefinition(mapDef) {
    const ids = new Set((mapDef.areas ?? []).map((a) => a.id));
    for (const area of mapDef.areas ?? []) {
        for (const ref of [...(area.full ?? []), ...(area.far ?? [])]) {
            if (!ids.has(ref)) {
                throw new Error(`[MapDef:${mapDef.id}] Area "${area.id}" references unknown area "${ref}"`);
            }
        }
    }
    return mapDef;
}

export function getMapPreloadUrls(mapDef) {
    const urls = [
        mapDef.surfaceCollider,
        mapDef.lowerVisual,
        mapDef.lowerCollider,
    ];
    if (mapDef.areas?.length) {
        if (mapDef.base) urls.push(mapDef.base);
        for (const area of mapDef.areas) {
            if (area.visual) urls.push(area.visual);
            if (area.farModel) urls.push(area.farModel);
        }
    } else if (mapDef.surfaceVisual) {
        urls.push(mapDef.surfaceVisual);
    }
    if (mapDef.surfaceInstances?.library) {
        urls.push(mapDef.surfaceInstances.library);
    }
    return urls.filter(Boolean);
}
