/** AIGEN
 * prompt: read places from the map definition the same way everywhere (echoes, people, gates, levers, lift, items, goTo spots), and skip what stands in an area whose files haven't arrived
 * An entry is { marker, position, offset, yaw, area }:
 * - marker: its place on the map; position: [x, y, z], used when there is no marker
 * - offset: added to either; yaw: 0 is +z, otherwise the marker's own rotation
 * - area: one or more areas that must be in the map's `ready` list
 */
import * as THREE from "three";

export function isAreaReady(mapDef, area) {
    if (!area || !mapDef.ready) return true;
    return [area].flat().every((id) => mapDef.ready.includes(id));
}

/** @returns {{ position: THREE.Vector3, yaw: number } | null} null if its area isn't ready or its marker is missing */
export function placeEntry(scene, mapDef, entry) {
    if (!entry || !isAreaReady(mapDef, entry.area)) return null;
    const marker = entry.marker ? scene.getMarker?.(entry.marker) : null;
    const base = marker?.position ?? entry.position;
    if (!base) {
        console.warn(`[Maps] the map has no marker "${entry.marker}", so nothing is placed there`);
        return null;
    }
    const position = new THREE.Vector3(...base);
    if (entry.offset) position.add(new THREE.Vector3(...entry.offset));
    return { position, yaw: entry.yaw ?? marker?.rotationY ?? 0 };
}
