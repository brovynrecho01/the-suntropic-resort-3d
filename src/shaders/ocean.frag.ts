import { GLSL_BATHYMETRY } from "@/lib/bathymetry";

export const OCEAN_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform float uTime;
uniform vec3 uSunDirection;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uMoonDirection;
uniform vec3 uMoonColor;
uniform float uMoonIntensity;

uniform vec3 uSkyZenithColor;
uniform vec3 uSkyHorizonColor;
uniform vec3 uSunGlowColor;

uniform vec3 uWaterShallowColor;
uniform vec3 uWaterDeepColor;
uniform vec3 uSandTintColor;
uniform float uCausticsIntensity;

uniform vec3 uFogColor;
uniform float uFogDensity;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vWaveCrest;

${GLSL_BATHYMETRY}

// Fast deterministic 2D hash for cellular Voronoi caustics
vec2 hash22(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453123);
}

// Cellular Worley/Voronoi caustic filament field (returns sharp glowing network ridges)
float voronoiCaustic(vec2 uv, float t) {
  vec2 i = floor(uv);
  vec2 f = fract(uv);

  float minDist1 = 8.0;
  float minDist2 = 8.0;

  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 neighbor = vec2(float(x), float(y));
      vec2 point = hash22(i + neighbor);
      point = 0.5 + 0.44 * sin(t + 6.2831853 * point);
      vec2 diff = neighbor + point - f;
      float d = dot(diff, diff);
      if (d < minDist1) {
        minDist2 = minDist1;
        minDist1 = d;
      } else if (d < minDist2) {
        minDist2 = d;
      }
    }
  }

  float edge = sqrt(minDist2) - sqrt(minDist1);
  // Crisp sunlit water-lens filaments along Voronoi cell boundaries
  float filament = pow(clamp(1.0 - edge * 2.15, 0.0, 1.0), 3.4);
  return filament;
}

// Procedural multi-scale micro-ripple normal perturbation (anti-aliased over distance)
vec3 microRippleNormal(vec2 p, float t, float distFade) {
  float h1 = sin(p.x * 0.72 + p.y * 0.58 + t * 1.15) * 0.5
           + cos(p.x * 0.61 - p.y * 0.84 - t * 0.92) * 0.5;
  float h2 = sin(p.x * 1.75 - p.y * 1.42 + t * 1.85) * 0.5
           + cos(p.x * 1.52 + p.y * 2.05 - t * 1.55) * 0.5;
  float h3 = sin(p.x * 3.6 + p.y * 2.9 - t * 2.6) * 0.35
           + cos(p.x * 2.8 - p.y * 4.1 + t * 2.2) * 0.35;

  vec2 grad = vec2(
    cos(p.x * 0.72 + p.y * 0.58 + t * 1.15) * 0.36
    - sin(p.x * 0.61 - p.y * 0.84 - t * 0.92) * 0.30
    + cos(p.x * 1.75 - p.y * 1.42 + t * 1.85) * 0.44
    - sin(p.x * 1.52 + p.y * 2.05 - t * 1.55) * 0.38
    + (cos(p.x * 3.6 + p.y * 2.9 - t * 2.6) * 0.42 - sin(p.x * 2.8 - p.y * 4.1 + t * 2.2) * 0.32) * distFade,

    cos(p.x * 0.72 + p.y * 0.58 + t * 1.15) * 0.29
    + sin(p.x * 0.61 - p.y * 0.84 - t * 0.92) * 0.42
    - cos(p.x * 1.75 - p.y * 1.42 + t * 1.85) * 0.36
    - sin(p.x * 1.52 + p.y * 2.05 - t * 1.55) * 0.52
    + (cos(p.x * 3.6 + p.y * 2.9 - t * 2.6) * 0.34 + sin(p.x * 2.8 - p.y * 4.1 + t * 2.2) * 0.46) * distFade
  );

  // Use h1/h2/h3 subtly to modulate ripple tightness
  float strength = (0.042 + 0.012 * (h1 + h2 + h3)) * mix(0.28, 1.0, distFade);
  return normalize(vec3(-grad.x * strength, 1.0, -grad.y * strength));
}

void main() {
  vec3 toCam = cameraPosition - vWorldPos;
  float viewDist = length(toCam);
  vec3 V = toCam / max(viewDist, 0.0001);

  // Distance attenuation for fine procedural detail to keep horizon silky and alias-free
  float detailFade = 1.0 - smoothstep(18.0, 92.0, viewDist);

  // Combine analytical Gerstner normal with animated micro-ripples
  vec3 microN = microRippleNormal(vWorldPos.xz, uTime, detailFade);
  vec3 N = normalize(vec3(
    vNormal.x + microN.x * 0.85,
    max(0.25, vNormal.y),
    vNormal.z + microN.z * 0.85
  ));

  // Exact per-pixel bathymetry depth
  float seabedY = sampleSeabedHeight(vWorldPos.xz);
  float waterDepth = max(0.06, vWorldPos.y - seabedY);

  // Dual-layer animated Voronoi caustics projected onto shallow coral seabed
  vec2 refractOffset = N.xz * min(waterDepth, 4.0) * 0.28;
  vec2 causticCoord = vWorldPos.xz + refractOffset;
  float causticFade = exp(-waterDepth * 0.40) * (1.0 - smoothstep(32.0, 95.0, viewDist));

  float c1 = 0.0;
  float c2 = 0.0;
  if (causticFade * uCausticsIntensity > 0.01) {
    c1 = voronoiCaustic(causticCoord * 0.46 + vec2(uTime * 0.09, -uTime * 0.07), uTime * 1.05);
    c2 = voronoiCaustic(causticCoord * 0.74 + vec2(-uTime * 0.08, uTime * 0.11), uTime * 0.85 + 1.7);
  }
  float caustics = (c1 * 0.62 + c2 * 0.58) * causticFade * uCausticsIntensity;

  // Underwater coral sand color with subtle ripple shading + bright sunlit caustic filaments
  float sandRipple = 0.94 + 0.06 * sin(causticCoord.x * 2.2 + sin(causticCoord.y * 0.8) * 1.4);
  vec3 seabedColor = uSandTintColor * sandRipple;
  vec3 causticLight = mix(uSunColor, vec3(0.85, 1.0, 0.98), 0.35);
  seabedColor += causticLight * caustics * 0.92;

  // Beer-Lambert Maldives optical absorption:
  // Crystal shallow sand -> luminous tropical turquoise -> deep sapphire drop-off
  float shallowTransmission = exp(-waterDepth * 0.58);
  float deepAbsorption = 1.0 - exp(-waterDepth * 0.175);

  vec3 waterBody = mix(uWaterShallowColor, uWaterDeepColor, deepAbsorption);

  // Subsurface turquoise glow when sunlight scatters through thin wave crests
  vec3 sunDir = normalize(uSunDirection);
  float sunBackscatter = pow(max(dot(V, -sunDir), 0.0), 3.0) * max(0.0, sunDir.y + 0.2);
  float sssFactor = (vWaveCrest * 0.55 + 0.25) * (0.45 + 0.55 * sunBackscatter) * clamp(uSunIntensity * 0.35, 0.0, 1.0);
  vec3 sssTint = mix(uWaterShallowColor, vec3(0.32, 0.98, 0.92), 0.55);
  waterBody += sssTint * sssFactor * 0.26 * (1.0 - deepAbsorption * 0.65);

  // Blend refracted coral seabed tint into the turquoise water column (restrained in shallows so real 3D coral reefs read crisply beneath!)
  vec3 refractedColor = mix(waterBody, seabedColor, shallowTransmission * 0.44);

  // Subtle sunlit Voronoi caustics dancing across shallow coral beds (dims naturally at Dusk/Night)
  refractedColor += causticLight * caustics * 0.34 * (1.0 - deepAbsorption * 0.72);

  // Schlick Fresnel sky reflection
  float NdotV = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = 0.025 + 0.975 * pow(1.0 - NdotV, 4.8);

  vec3 R = reflect(-V, N);
  float skyElevation = clamp(R.y, 0.0, 1.0);
  vec3 reflectedSky = mix(uSkyHorizonColor, uSkyZenithColor, pow(skyElevation, 0.52));

  // Warm atmospheric horizon glow reflected toward the sun azimuth (crucial for Dawn & Dusk)
  float sunAlign = max(dot(normalize(vec3(R.x, max(R.y, 0.02), R.z)), sunDir), 0.0);
  reflectedSky += uSunGlowColor * pow(sunAlign, 8.0) * 0.42 * smoothstep(-0.15, 0.35, sunDir.y + 0.15);

  // Combine refracted Maldives lagoon body with Fresnel sky reflection
  // Keep Fresnel slightly restrained in ultra-clear top-down shallows so turquoise clarity shines
  float fresnelWeight = fresnel * mix(0.68, 0.96, deepAbsorption);
  vec3 color = mix(refractedColor, reflectedSky, fresnelWeight);

  // Solar specular glitter trail (dual-lobe: crisp sparkling core + broad warm sheen)
  if (uSunIntensity > 0.01 && sunDir.y > -0.06) {
    vec3 H = normalize(sunDir + V);
    float NdotH = max(dot(N, H), 0.0);
    float horizonFade = smoothstep(-0.06, 0.08, sunDir.y);
    float specSharp = pow(NdotH, 360.0) * 2.4;
    float specBroad = pow(NdotH, 38.0) * 0.24;
    color += uSunColor * (specSharp + specBroad) * uSunIntensity * 0.42 * horizonFade;
  }

  // Lunar silver specular reflection during Night / Twilight
  vec3 moonDir = normalize(uMoonDirection);
  if (uMoonIntensity > 0.01 && moonDir.y > 0.0) {
    vec3 Hm = normalize(moonDir + V);
    float NdotHm = max(dot(N, Hm), 0.0);
    float moonSpec = pow(NdotHm, 180.0) * 1.15 + pow(NdotHm, 26.0) * 0.14;
    color += uMoonColor * moonSpec * uMoonIntensity * 0.55;
  }

  // Delicate coral shoal / crest micro-foam highlight where water is ultra-shallow
  float shoalFoam = smoothstep(0.62, 0.28, waterDepth) * (0.14 + 0.10 * vWaveCrest);
  color = mix(color, mix(vec3(0.95, 0.99, 1.0), uSkyHorizonColor, 0.35), shoalFoam * 0.35);

  // Exact Three.js FogExp2 + smooth infinite horizon dissolution
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * viewDist * viewDist);
  float horizonDissolve = smoothstep(190.0, 430.0, viewDist);
  float finalFog = clamp(max(fogFactor, horizonDissolve), 0.0, 1.0);
  color = mix(color, uFogColor, finalFog);

  // Depth-driven crystal-clear shallow water transparency:
  // Shallow lagoon around villas, jetty & coral patches: 0.36 -> 0.58 so reefs & reef fish read vividly beneath
  // Deep outer bay toward Phinisi schooner & horizon: smoothly ramps up to 0.90 -> 0.96
  float shallowAlpha = mix(0.36, 0.58, smoothstep(0.55, 2.75, waterDepth));
  float deepAlpha = mix(shallowAlpha, 0.94, smoothstep(2.75, 11.5, waterDepth));
  float alpha = mix(deepAlpha, 0.96, clamp(fresnel * 0.58 + finalFog, 0.0, 1.0));

  gl_FragColor = vec4(color, alpha);
}
`;
