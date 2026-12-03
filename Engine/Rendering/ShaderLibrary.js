/** AIGEN
 * prompt: implement Phase 1 ShaderLibrary built on three-custom-shader-material/vanilla (water, dissolve, rimLight, hitFlash) sharing RenderManager.uniforms.uTime
 */
import * as THREE from "three";
import CustomShaderMaterial from "three-custom-shader-material/vanilla";

export default class ShaderLibrary {
    static create(renderManager, { baseMaterial = THREE.MeshStandardMaterial, vertexShader = "", fragmentShader = "", uniforms = {}, ...materialProps } = {}) {
        const mergedUniforms = {
            uTime: renderManager?.uniforms?.uTime ?? { value: 0 },
            ...uniforms
        };

        return new CustomShaderMaterial({
            baseMaterial,
            vertexShader: vertexShader || undefined,
            fragmentShader: fragmentShader || undefined,
            uniforms: mergedUniforms,
            ...materialProps
        });
    }

    static water(renderManager, {
        waveHeight = 0.18,
        waveFrequency = 1.4,
        waveSpeed = 1.2,
        deepColor = 0x0a2e4a,
        shallowColor = 0x1e6b8a,
        foamColor = 0xdbeafe,
        roughness = 0.12,
        metalness = 0.05,
        transmission = 0.35,
        transparent = true,
        opacity = 0.88
    } = {}) {
        return ShaderLibrary.create(renderManager, {
            baseMaterial: THREE.MeshPhysicalMaterial,
            roughness,
            metalness,
            transmission,
            transparent,
            opacity,
            uniforms: {
                uWaveHeight: { value: waveHeight },
                uWaveFrequency: { value: waveFrequency },
                uWaveSpeed: { value: waveSpeed },
                uDeepColor: { value: new THREE.Color(deepColor) },
                uShallowColor: { value: new THREE.Color(shallowColor) },
                uFoamColor: { value: new THREE.Color(foamColor) }
            },
            vertexShader: /* glsl */`
                uniform float uTime;
                uniform float uWaveHeight;
                uniform float uWaveFrequency;
                uniform float uWaveSpeed;
                varying float vWaveCrest;

                void main() {
                    float t = uTime * uWaveSpeed;
                    float w1 = sin(position.x * uWaveFrequency + t) * cos(position.z * uWaveFrequency * 0.8 + t * 0.9);
                    float w2 = sin((position.x + position.z) * uWaveFrequency * 1.7 - t * 1.3) * 0.5;
                    float disp = (w1 + w2) * uWaveHeight;

                    csm_Position.y += disp;
                    vWaveCrest = smoothstep(uWaveHeight * 0.4, uWaveHeight * 1.3, disp);

                    float dx = cos(position.x * uWaveFrequency + t) * uWaveFrequency * uWaveHeight;
                    float dz = -sin(position.z * uWaveFrequency * 0.8 + t * 0.9) * uWaveFrequency * 0.8 * uWaveHeight;
                    csm_Normal = normalize(vec3(-dx, 1.0, -dz));
                }
            `,
            fragmentShader: /* glsl */`
                uniform vec3 uDeepColor;
                uniform vec3 uShallowColor;
                uniform vec3 uFoamColor;
                varying float vWaveCrest;

                void main() {
                    vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(vWaveCrest * 0.8 + 0.25, 0.0, 1.0));
                    vec3 finalCol = mix(baseCol, uFoamColor, smoothstep(0.65, 1.0, vWaveCrest) * 0.6);
                    csm_DiffuseColor.rgb = finalCol;
                }
            `
        });
    }

    static dissolve(renderManager, {
        color = 0x888888,
        edgeColor = 0xff6a00,
        edgeWidth = 0.08,
        noiseScale = 4.0,
        progress = 0.0
    } = {}) {
        return ShaderLibrary.create(renderManager, {
            baseMaterial: THREE.MeshStandardMaterial,
            color,
            side: THREE.DoubleSide,
            uniforms: {
                uProgress: { value: progress },
                uEdgeColor: { value: new THREE.Color(edgeColor) },
                uEdgeWidth: { value: edgeWidth },
                uNoiseScale: { value: noiseScale }
            },
            vertexShader: /* glsl */`
                varying vec3 vLocalPos;
                void main() {
                    vLocalPos = position;
                }
            `,
            fragmentShader: /* glsl */`
                uniform float uProgress;
                uniform vec3 uEdgeColor;
                uniform float uEdgeWidth;
                uniform float uNoiseScale;
                varying vec3 vLocalPos;

                float hash31(vec3 p) {
                    p = fract(p * 0.1031);
                    p += dot(p, p.yzx + 33.33);
                    return fract((p.x + p.y) * p.z);
                }

                float valueNoise(vec3 p) {
                    vec3 i = floor(p);
                    vec3 f = fract(p);
                    f = f * f * (3.0 - 2.0 * f);
                    return mix(
                        mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
                            mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
                        mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
                            mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
                        f.z
                    );
                }

                void main() {
                    float n = valueNoise(vLocalPos * uNoiseScale);
                    if (n < uProgress) {
                        discard;
                    }
                    float edge = 1.0 - smoothstep(uProgress, uProgress + uEdgeWidth, n);
                    csm_DiffuseColor.rgb = mix(csm_DiffuseColor.rgb, uEdgeColor * 2.0, edge);
                }
            `
        });
    }

    static rimLight(renderManager, {
        color = 0xffffff,
        rimColor = 0x38bdf8,
        rimPower = 3.0,
        rimIntensity = 1.4
    } = {}) {
        return ShaderLibrary.create(renderManager, {
            baseMaterial: THREE.MeshStandardMaterial,
            color,
            uniforms: {
                uRimColor: { value: new THREE.Color(rimColor) },
                uRimPower: { value: rimPower },
                uRimIntensity: { value: rimIntensity }
            },
            vertexShader: /* glsl */`
                varying vec3 vWorldNormal;
                varying vec3 vViewDir;
                void main() {
                    vec4 worldPos = modelMatrix * vec4(position, 1.0);
                    vWorldNormal = normalize(mat3(modelMatrix) * normal);
                    vViewDir = normalize(cameraPosition - worldPos.xyz);
                }
            `,
            fragmentShader: /* glsl */`
                uniform vec3 uRimColor;
                uniform float uRimPower;
                uniform float uRimIntensity;
                varying vec3 vWorldNormal;
                varying vec3 vViewDir;

                void main() {
                    float fresnel = pow(1.0 - clamp(dot(normalize(vWorldNormal), normalize(vViewDir)), 0.0, 1.0), uRimPower);
                    csm_DiffuseColor.rgb += uRimColor * fresnel * uRimIntensity;
                }
            `
        });
    }

    static hitFlash(renderManager, {
        color = 0x888888,
        flashColor = 0xffffff,
        flash = 0.0
    } = {}) {
        return ShaderLibrary.create(renderManager, {
            baseMaterial: THREE.MeshStandardMaterial,
            color,
            uniforms: {
                uFlashColor: { value: new THREE.Color(flashColor) },
                uFlash: { value: flash }
            },
            fragmentShader: /* glsl */`
                uniform vec3 uFlashColor;
                uniform float uFlash;

                void main() {
                    csm_DiffuseColor.rgb = mix(csm_DiffuseColor.rgb, uFlashColor * 1.8, clamp(uFlash, 0.0, 1.0));
                }
            `
        });
    }
}
