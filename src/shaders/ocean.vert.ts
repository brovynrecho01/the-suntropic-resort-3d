import { GLSL_BATHYMETRY } from "@/lib/bathymetry";

export const OCEAN_VERTEX_SHADER = /* glsl */ `
uniform float uTime;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vWaveCrest;

${GLSL_BATHYMETRY}

// Evaluates one Gerstner wave train and accumulates displacement, tangent, and binormal
vec3 gerstnerWave(
  vec2 pos,
  vec2 dir,
  float steepness,
  float wavelength,
  float speed,
  inout vec3 tangent,
  inout vec3 binormal
) {
  float k = 6.28318530718 / wavelength;
  float c = sqrt(9.8 / k) * speed;
  vec2 d = normalize(dir);
  float f = k * (dot(d, pos) - c * uTime);
  float a = steepness / k;

  float cosF = cos(f);
  float sinF = sin(f);

  tangent += vec3(
    -d.x * d.x * (steepness * sinF),
    d.x * (steepness * cosF),
    -d.x * d.y * (steepness * sinF)
  );

  binormal += vec3(
    -d.x * d.y * (steepness * sinF),
    d.y * (steepness * cosF),
    -d.y * d.y * (steepness * sinF)
  );

  return vec3(
    d.x * (a * cosF),
    a * sinF,
    d.y * (a * cosF)
  );
}

void main() {
  vec4 worldBase = modelMatrix * vec4(position, 1.0);
  vec2 xz = worldBase.xz;

  // Attenuate wave amplitude smoothly inside the calm shallow coral lagoon
  float seabedY = sampleSeabedHeight(xz);
  float approxDepth = max(0.2, -seabedY);
  float lagoonCalm = mix(0.32, 1.0, smoothstep(1.2, 11.0, approxDepth));
  // Taper displacement gently toward the far edge so the distant horizon stays razor-clean
  float edgeFade = 1.0 - smoothstep(115.0, 175.0, length(xz));
  float ampScale = lagoonCalm * edgeFade;

  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);
  vec3 disp = vec3(0.0);

  disp += gerstnerWave(xz, vec2(0.86, 0.51), 0.085 * ampScale, 24.0, 0.62, tangent, binormal);
  disp += gerstnerWave(xz, vec2(-0.42, 0.91), 0.068 * ampScale, 15.5, 0.70, tangent, binormal);
  disp += gerstnerWave(xz, vec2(0.28, -0.96), 0.048 * ampScale, 9.8, 0.82, tangent, binormal);
  disp += gerstnerWave(xz, vec2(-0.92, -0.39), 0.035 * ampScale, 6.2, 0.94, tangent, binormal);

  vec3 displacedWorld = worldBase.xyz + disp;
  vWorldPos = displacedWorld;
  vNormal = normalize(cross(binormal, tangent));
  vWaveCrest = clamp(disp.y * 2.8 + 0.5, 0.0, 1.0);

  gl_Position = projectionMatrix * viewMatrix * vec4(displacedWorld, 1.0);
}
`;
