/** AIGEN
 * prompt: shadows are cut off in a hard line where the shadow area ends; let them fade out there
 * - Three.js ends them at the border of the shadow map. Here the last part of it fades to no shadow, for every lit material at once
 * - Call it before the first lit material is drawn, because shaders that are already compiled keep the hard line
 */
import * as THREE from "three";

const EDGE = 0.14; // share of the shadow area, from its border

export function fadeShadowEdge() {
    const chunk = THREE.ShaderChunk.lights_fragment_begin;
    const call = /getShadow\( directionalShadowMap\[ i \][^;]*?vDirectionalShadowCoord\[ i \] \)/;
    if (!call.test(chunk)) {
        console.warn("ShadowFade: this version of Three.js draws shadows differently, so their edge stays hard");
        return;
    }
    THREE.ShaderChunk.lights_fragment_begin = chunk.replace(call, (shadow) => `mix( 1.0, ${shadow}, shadowEdge( vDirectionalShadowCoord[ i ].xyz / vDirectionalShadowCoord[ i ].w ) )`);
    THREE.ShaderChunk.shadowmap_pars_fragment += /* glsl */`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    float shadowEdge( vec3 at ) {
        vec2 rim = min( at.xy, 1.0 - at.xy );
        return smoothstep( 0.0, ${EDGE}, min( rim.x, rim.y ) ) * ( 1.0 - smoothstep( 0.92, 1.0, at.z ) );
    }
#endif
`;
}
