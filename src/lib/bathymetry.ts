/**
 * Deterministic Maldives Lagoon Bathymetry
 * Shared identically between TypeScript (SeabedSand geometry) and GLSL (OceanWater shader)
 * so water depth absorption, caustics attenuation, and physical seabed align with zero mismatch.
 */

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes seabed elevation y (meters relative to sea level y = 0) at world (x, z).
 * - Inner coral lagoon & sandbar (r < 48m): shallow turquoise -0.9m to -2.4m
 * - Reef drop-off transition (48m < r < 115m): smooth slope to -14m
 * - Outer open ocean (r > 115m): deep cobalt basin down to -22m
 */
export function sampleSeabedHeight(x: number, z: number): number {
  // Subtle organic lagoon center spanning the Grand Pavilion & West/Center villa clusters
  const lx = (x + 6.0) * 0.85;
  const lz = (z - 2.0) * 0.92;
  const r = Math.hypot(lx, lz);

  // Organic multi-frequency sandbank undulations (deterministic trig basis, matches GLSL exactly)
  const undulation =
    Math.sin(x * 0.065 + z * 0.048) * 0.34 +
    Math.cos(x * 0.036 - z * 0.072) * 0.30 +
    Math.sin(x * 0.16 - z * 0.14) * 0.11 +
    Math.cos(x * 0.28 + z * 0.24) * 0.05;

  // Shallow coral sandbar crest beneath Grand Pavilion & West Lagoon wing
  const shoalDist = Math.hypot((x + 12.0) * 0.8, (z - 10.0) * 0.95);
  const sandbarLift = (1.0 - smoothstep(10.0, 46.0, shoalDist)) * 0.72;

  // Secondary shallow coral patch under the West & Center villa wings
  const northPatchDist = Math.hypot((x + 18.0) * 0.85, (z + 18.0) * 0.95);
  const northLift = (1.0 - smoothstep(8.0, 36.0, northPatchDist)) * 0.48;

  // Reef shelf drop-off curve (turquoise lagoon around West/Center transitioning deeper toward East Reef & Phinisi bay)
  const shelfEdge = smoothstep(42.0, 96.0, r + undulation * 8.0);
  const abyssDrop = smoothstep(86.0, 165.0, r);

  const shallowDepth = -1.78 + sandbarLift + northLift + undulation * 0.65;
  const midDepth = -13.0 + undulation * 1.4;
  const deepDepth = -22.0 + undulation * 1.8;

  const y1 = shallowDepth * (1.0 - shelfEdge) + midDepth * shelfEdge;
  const yFinal = y1 * (1.0 - abyssDrop) + deepDepth * abyssDrop;

  // Keep seabed strictly below lowest wave trough so dry clipping never occurs on open lagoon
  return Math.min(-0.45, yFinal);
}

/**
 * Exact GLSL mirror of sampleSeabedHeight(x, z) for ocean vertex/fragment shaders.
 */
export const GLSL_BATHYMETRY = /* glsl */ `
float sampleSeabedHeight(vec2 xz) {
  float x = xz.x;
  float z = xz.y;

  vec2 l = vec2((x + 6.0) * 0.85, (z - 2.0) * 0.92);
  float r = length(l);

  float undulation =
    sin(x * 0.065 + z * 0.048) * 0.34 +
    cos(x * 0.036 - z * 0.072) * 0.30 +
    sin(x * 0.16 - z * 0.14) * 0.11 +
    cos(x * 0.28 + z * 0.24) * 0.05;

  float shoalDist = length(vec2((x + 12.0) * 0.8, (z - 10.0) * 0.95));
  float sandbarLift = (1.0 - smoothstep(10.0, 46.0, shoalDist)) * 0.72;

  float northPatchDist = length(vec2((x + 18.0) * 0.85, (z + 18.0) * 0.95));
  float northLift = (1.0 - smoothstep(8.0, 36.0, northPatchDist)) * 0.48;

  float shelfEdge = smoothstep(42.0, 96.0, r + undulation * 8.0);
  float abyssDrop = smoothstep(86.0, 165.0, r);

  float shallowDepth = -1.78 + sandbarLift + northLift + undulation * 0.65;
  float midDepth = -13.0 + undulation * 1.4;
  float deepDepth = -22.0 + undulation * 1.8;

  float y1 = mix(shallowDepth, midDepth, shelfEdge);
  float yFinal = mix(y1, deepDepth, abyssDrop);

  return min(-0.45, yFinal);
}
`;
