/** AIGEN
 * prompt: wind that moves the grass, the bushes and the leaves of the new map
 * - Every vertex knows how far it may sway: 0 at the root of a plant, most at its tip; leaves of trees only a little, because their trunks stand still
 * - Shadows stay still. The leaves move a few centimetres, which nobody sees in a shadow
 */
import * as THREE from "three";

const TREE = 3; // metres; taller plants are trees
const LEAVES = 0.06; // metres a tree's leaves move

export const WIND_HEAD = /* glsl */`
    attribute float aSway;
    uniform float uTime;
`;

// Merged plants are in world space already, so the position itself gives every plant its own rhythm
export const WIND_MOVE = /* glsl */`
    #include <begin_vertex>
    {
        float gust = 0.55 + 0.45 * sin(dot(transformed.xz, vec2(0.05, 0.035)) - uTime * 0.8);
        float phase = dot(transformed.xz, vec2(0.55, 0.42));
        float swing = 0.35 + 0.65 * sin(uTime * 1.7 + phase);
        float flutter = sin(uTime * 5.3 + transformed.x * 3.1 + transformed.z * 2.3 + transformed.y * 1.9);
        transformed.xz += vec2(-0.85, 0.35) * aSway * gust * (swing + 0.22 * flutter);
        transformed.y -= abs(swing) * aSway * gust * 0.2;
    }
`;

/** Call it on a plant's own geometry, before it is merged with others. */
export function addSway(geometry) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const height = Math.max(max.y - min.y, 0.01);
    const { position } = geometry.attributes;
    const sway = new Float32Array(position.count);
    const reach = Math.min(0.13 * height, 0.17);
    for (let i = 0; i < position.count; i++) {
        sway[i] = height > TREE ? LEAVES : reach * ((position.getY(i) - min.y) / height) ** 1.5;
    }
    geometry.setAttribute("aSway", new THREE.BufferAttribute(sway, 1));
}
