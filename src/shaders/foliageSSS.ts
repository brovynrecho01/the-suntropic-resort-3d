import * as THREE from "three";
import CustomShaderMaterial from "three-custom-shader-material/vanilla";
import type { AtmosphereState } from "@/lib/atmosphere";
import type { PBRTextureSet } from "@/lib/proceduralTextures";

const FOLIAGE_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uWindStrength;

varying vec3 vFoliageWorldPos;
varying vec3 vFoliageWorldNormal;
varying vec2 vFoliageUv;
varying vec3 vFoliageColor;

void main() {
  vFoliageUv = uv;

  #ifdef USE_INSTANCING_COLOR
    vFoliageColor = instanceColor;
  #else
    vFoliageColor = vec3(1.0);
  #endif

  // Derive stable per-instance world anchor so every palm leaflet & bush frond sways out of phase
  #ifdef USE_INSTANCING
    vec3 instAnchor = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  #else
    vec3 instAnchor = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  #endif

  float phase = instAnchor.x * 0.65 + instAnchor.z * 0.52 + instAnchor.y * 0.9;
  float tipFlex = uv.y * uv.y;

  // Layered Flores sea-breeze sway (primary gentle sway + fine leaflet tip flutter)
  float primaryWave = sin(uTime * 1.42 + phase);
  float gustWave = sin(uTime * 2.65 + phase * 1.65 + position.x * 2.2) * 0.34;
  float flutter = cos(uTime * 4.5 + phase * 2.3 + uv.x * 4.0) * 0.13;

  vec3 pos = csm_Position;
  pos.x += (primaryWave * 0.082 + gustWave * 0.038) * uWindStrength * tipFlex;
  pos.y += (primaryWave * 0.042 + flutter * 0.026) * uWindStrength * tipFlex;
  pos.z += (cos(uTime * 1.22 + phase * 0.85) * 0.072 + gustWave * 0.034) * uWindStrength * tipFlex;

  csm_Position = pos;

  #ifdef USE_INSTANCING
    vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    mat3 normalMat = mat3(modelMatrix) * mat3(instanceMatrix);
  #else
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    mat3 normalMat = mat3(modelMatrix);
  #endif

  vFoliageWorldPos = wp.xyz;
  vFoliageWorldNormal = normalize(normalMat * csm_Normal);
}
`;

const FOLIAGE_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uSunDirection;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uSssColor;
uniform float uSssStrength;

varying vec3 vFoliageWorldPos;
varying vec3 vFoliageWorldNormal;
varying vec2 vFoliageUv;
varying vec3 vFoliageColor;

void main() {
  // Preserve InstancedMesh botanical tint cleanly alongside the procedural leaf PBR map
  csm_DiffuseColor.rgb *= vFoliageColor;

  // Reset emissive cleanly so foliage never self-illuminates at Night
  csm_Emissive = vec3(0.0);

  vec3 N = normalize(gl_FrontFacing ? vFoliageWorldNormal : -vFoliageWorldNormal);
  vec3 V = normalize(cameraPosition - vFoliageWorldPos);
  vec3 L = normalize(uSunDirection);

  float sunFactor = clamp(uSunIntensity * 0.32, 0.0, 1.0) * smoothstep(-0.04, 0.18, L.y);
  if (sunFactor > 0.005) {
    // Organic backlit chartreuse-gold Subsurface Scattering (subtle, non-neon, non-plastic)
    vec3 transDir = normalize(-L + N * 0.42);
    float backScatter = pow(clamp(dot(V, transDir), 0.0, 1.0), 3.0);
    float wrapDiffuse = clamp((dot(N, L) + 0.4) / 1.4, 0.0, 1.0);
    // Soft Fresnel grazing foliage rim diffusion
    float fresnelSoft = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.2) * 0.18;
    float midribMask = 1.0 - smoothstep(0.11, 0.0, abs(vFoliageUv.x - 0.5)) * 0.45;
    float leafThinness = mix(0.32, 1.0, vFoliageUv.y) * midribMask;

    vec3 sssRadiance =
      uSssColor *
      uSunColor *
      (backScatter * 0.72 + wrapDiffuse * 0.15 + fresnelSoft) *
      leafThinness *
      uSssStrength *
      sunFactor;

    csm_Emissive = sssRadiance;
  }
}
`;

export interface FoliageSSSOptions {
  baseColor?: string;
  sssColor?: string;
  sssStrength?: number;
  windStrength?: number;
  roughness?: number;
  textures?: PBRTextureSet | null;
  bumpScale?: number;
}

export type FoliageSSSMaterial = CustomShaderMaterial<typeof THREE.MeshStandardMaterial>;

export function createFoliageSSSMaterial(
  options: FoliageSSSOptions = {}
): FoliageSSSMaterial {
  const {
    baseColor = "#ffffff",
    sssColor = "#a8c93a",
    sssStrength = 0.54,
    windStrength = 1.0,
    roughness = 0.72,
    textures = null,
    bumpScale = 0.025,
  } = options;

  return new CustomShaderMaterial({
    baseMaterial: THREE.MeshStandardMaterial,
    vertexShader: FOLIAGE_VERTEX_SHADER,
    fragmentShader: FOLIAGE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uWindStrength: { value: windStrength },
      uSunDirection: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color("#fffaf0") },
      uSunIntensity: { value: 2.8 },
      uSssColor: { value: new THREE.Color(sssColor) },
      uSssStrength: { value: sssStrength },
    },
    map: textures?.map ?? null,
    roughnessMap: textures?.roughnessMap ?? null,
    bumpMap: textures?.bumpMap ?? null,
    bumpScale,
    color: new THREE.Color(baseColor),
    roughness,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
}

/**
 * Zero-allocation transient uniform updater called inside useFrame.
 */
export function updateFoliageSSSUniforms(
  material: FoliageSSSMaterial | null,
  elapsedTime: number,
  atmo: AtmosphereState
): void {
  if (!material || !material.uniforms) return;
  const u = material.uniforms;
  if (u.uTime) u.uTime.value = elapsedTime;
  if (u.uSunDirection) u.uSunDirection.value.copy(atmo.sunDirection);
  if (u.uSunColor) u.uSunColor.value.copy(atmo.sunColor);
  if (u.uSunIntensity) u.uSunIntensity.value = atmo.sunIntensity;
}
