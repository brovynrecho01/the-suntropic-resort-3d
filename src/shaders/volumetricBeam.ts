import * as THREE from "three";

export const VOLUMETRIC_BEAM_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const VOLUMETRIC_BEAM_FRAGMENT = /* glsl */ `
precision highp float;

uniform vec3 uColor;
uniform float uIntensity;
uniform float uTime;
uniform float uSeed;

varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  // Soft radial edge falloff (Fresnel) so cone boundaries dissolve invisibly into the air
  float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float edgeFade = pow(clamp(ndotv, 0.0, 1.0), 2.25);

  // ConeGeometry UVs: vUv.y = 1.0 at lens apex, 0.0 at bottom stage end
  float tFromLens = clamp(1.0 - vUv.y, 0.0, 1.0);
  float topSoft = smoothstep(0.0, 0.14, tFromLens);
  float verticalAtten = topSoft * pow(clamp(1.0 - tFromLens, 0.0, 1.0), 1.8);

  // Subtle coastal atmospheric dust shimmer drifting smoothly along the beam
  float dust1 = sin(vUv.x * 18.84955 + uTime * 0.55 + uSeed) * 0.5 + 0.5;
  float dust2 = cos(tFromLens * 9.5 - uTime * 0.85 + uSeed * 1.7) * 0.5 + 0.5;
  float shimmer = 0.84 + 0.16 * (dust1 * 0.55 + dust2 * 0.45);

  float alpha = edgeFade * verticalAtten * shimmer * uIntensity * 0.34;
  if (alpha < 0.002) discard;

  // Brighter core lift near the fixture lens fading into airy colored haze
  vec3 beamCol = uColor * (1.0 + (1.0 - tFromLens) * 0.45);
  gl_FragColor = vec4(beamCol, clamp(alpha, 0.0, 0.65));
}
`;

export function createVolumetricBeamMaterial(
  color: string,
  seed: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VOLUMETRIC_BEAM_VERTEX,
    fragmentShader: VOLUMETRIC_BEAM_FRAGMENT,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: 0 },
      uTime: { value: 0 },
      uSeed: { value: seed },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}
