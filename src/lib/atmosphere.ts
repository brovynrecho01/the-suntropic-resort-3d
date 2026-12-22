import * as THREE from "three";

export type TimePhase = "night" | "dawn" | "noon" | "dusk";

export const PHASE_SNAP_POINTS: Record<TimePhase, number> = {
  night: 0.0,
  dawn: 0.25,
  noon: 0.5,
  dusk: 0.75,
};

export const PHASE_ORDER: TimePhase[] = ["night", "dawn", "noon", "dusk"];

export interface AtmosphereState {
  timeProgress: number;
  sunDirection: THREE.Vector3;
  sunPosition: THREE.Vector3;
  moonDirection: THREE.Vector3;
  moonPosition: THREE.Vector3;

  // Preetham Sky & Custom Sky Dome blend
  skyTurbidity: number;
  skyRayleigh: number;
  skyMieCoefficient: number;
  skyMieDirectionalG: number;
  daySkyBlend: number; // 1 = full Preetham sky, 0 = night dome

  // Sky gradient colors (used for dome, reflections, fog horizon)
  skyZenithColor: THREE.Color;
  skyHorizonColor: THREE.Color;
  sunGlowColor: THREE.Color;

  // Lighting
  sunColor: THREE.Color;
  sunIntensity: number;
  moonColor: THREE.Color;
  moonIntensity: number;
  ambientColor: THREE.Color;
  ambientIntensity: number;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;

  // Fog & Clouds
  fogColor: THREE.Color;
  fogDensity: number;
  cloudColor: THREE.Color;
  cloudOpacity: number;

  // Maldives Ocean Water
  waterShallowColor: THREE.Color;
  waterDeepColor: THREE.Color;
  sandTintColor: THREE.Color;
  causticsIntensity: number;

  // Night Stars & Villa Emissives
  starOpacity: number;
  emissiveIntensity: number;
  poolGlow: number;
  interiorWarmth: number;
  bollardIntensity: number;
  firepitActive: number;

  // Renderer Exposure
  exposure: number;
}

interface AtmosphereKeyframe {
  t: number;
  skyTurbidity: number;
  skyRayleigh: number;
  skyMieCoefficient: number;
  skyMieDirectionalG: number;
  daySkyBlend: number;
  skyZenith: string;
  skyHorizon: string;
  sunGlow: string;
  sunColor: string;
  sunIntensity: number;
  moonColor: string;
  moonIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fogColor: string;
  fogDensity: number;
  cloudColor: string;
  cloudOpacity: number;
  waterShallow: string;
  waterDeep: string;
  sandTint: string;
  causticsIntensity: number;
  starOpacity: number;
  emissiveIntensity: number;
  exposure: number;
}

/**
 * 8 cyclic keyframes anchored to the 4 primary snap phases:
 * 0.00 = Night, 0.25 = Dawn, 0.50 = Noon, 0.75 = Dusk, wrapping seamlessly at 1.00 = Night.
 * Intermediate shoulder keyframes eliminate desaturated muddy transitions during twilight.
 */
const KEYFRAMES: AtmosphereKeyframe[] = [
  // 0.00 — NIGHT (00:00)
  {
    t: 0.0,
    skyTurbidity: 10.0,
    skyRayleigh: 0.12,
    skyMieCoefficient: 0.002,
    skyMieDirectionalG: 0.7,
    daySkyBlend: 0.0,
    skyZenith: "#071129",
    skyHorizon: "#1c3861",
    sunGlow: "#254a78",
    sunColor: "#1b2e4b",
    sunIntensity: 0.0,
    moonColor: "#c8e0ff",
    moonIntensity: 0.84,
    ambientColor: "#1c3457",
    ambientIntensity: 0.38,
    hemiSky: "#2a5285",
    hemiGround: "#0c2036",
    hemiIntensity: 0.48,
    fogColor: "#162f52",
    fogDensity: 0.0065,
    cloudColor: "#162238",
    cloudOpacity: 0.35,
    waterShallow: "#104a5e",
    waterDeep: "#06152b",
    sandTint: "#223e4f",
    causticsIntensity: 0.1,
    starOpacity: 1.0,
    emissiveIntensity: 1.0,
    exposure: 0.96,
  },
  // 0.17 — BLUE HOUR PRE-DAWN (04:05)
  {
    t: 0.17,
    skyTurbidity: 8.5,
    skyRayleigh: 0.85,
    skyMieCoefficient: 0.004,
    skyMieDirectionalG: 0.8,
    daySkyBlend: 0.22,
    skyZenith: "#0c1a3a",
    skyHorizon: "#3c4b75",
    sunGlow: "#c86d64",
    sunColor: "#f08c68",
    sunIntensity: 0.32,
    moonColor: "#8cb6ee",
    moonIntensity: 0.25,
    ambientColor: "#29395e",
    ambientIntensity: 0.34,
    hemiSky: "#4c5f8a",
    hemiGround: "#152536",
    hemiIntensity: 0.44,
    fogColor: "#354569",
    fogDensity: 0.0052,
    cloudColor: "#5c5978",
    cloudOpacity: 0.52,
    waterShallow: "#1b5e73",
    waterDeep: "#091f3b",
    sandTint: "#596a78",
    causticsIntensity: 0.16,
    starOpacity: 0.48,
    emissiveIntensity: 0.72,
    exposure: 0.95,
  },
  // 0.25 — DAWN (06:00)
  {
    t: 0.25,
    skyTurbidity: 6.2,
    skyRayleigh: 2.1,
    skyMieCoefficient: 0.0085,
    skyMieDirectionalG: 0.86,
    daySkyBlend: 0.78,
    skyZenith: "#2c5f99",
    skyHorizon: "#f6b289",
    sunGlow: "#ffbe82",
    sunColor: "#ffbe85",
    sunIntensity: 1.65,
    moonColor: "#8cb6ee",
    moonIntensity: 0.0,
    ambientColor: "#ffd8be",
    ambientIntensity: 0.42,
    hemiSky: "#f4b998",
    hemiGround: "#2c6d75",
    hemiIntensity: 0.72,
    fogColor: "#ebbda1",
    fogDensity: 0.0038,
    cloudColor: "#ffd6c2",
    cloudOpacity: 0.72,
    waterShallow: "#2ec2ba",
    waterDeep: "#144875",
    sandTint: "#f2d3b8",
    causticsIntensity: 0.52,
    starOpacity: 0.06,
    emissiveIntensity: 0.25,
    exposure: 1.0,
  },
  // 0.36 — TROPICAL MORNING (08:38)
  {
    t: 0.36,
    skyTurbidity: 1.6,
    skyRayleigh: 0.85,
    skyMieCoefficient: 0.003,
    skyMieDirectionalG: 0.78,
    daySkyBlend: 1.0,
    skyZenith: "#1166c9",
    skyHorizon: "#a8dff5",
    sunGlow: "#fff4d9",
    sunColor: "#fff6e3",
    sunIntensity: 2.65,
    moonColor: "#8cb6ee",
    moonIntensity: 0.0,
    ambientColor: "#c8ebff",
    ambientIntensity: 0.48,
    hemiSky: "#9ed9f7",
    hemiGround: "#3cc9c4",
    hemiIntensity: 0.88,
    fogColor: "#c2e7f7",
    fogDensity: 0.0018,
    cloudColor: "#fffdfa",
    cloudOpacity: 0.8,
    waterShallow: "#22e3d8",
    waterDeep: "#095799",
    sandTint: "#f7ecd7",
    causticsIntensity: 0.88,
    starOpacity: 0.0,
    emissiveIntensity: 0.0,
    exposure: 1.04,
  },
  // 0.50 — NOON (12:00) — Crystal-Clear Sunlit Labuan Bajo
  {
    t: 0.5,
    skyTurbidity: 1.2,
    skyRayleigh: 0.65,
    skyMieCoefficient: 0.0024,
    skyMieDirectionalG: 0.76,
    daySkyBlend: 1.0,
    skyZenith: "#0c5ec4",
    skyHorizon: "#b3e2f7",
    sunGlow: "#ffffff",
    sunColor: "#fffaf0",
    sunIntensity: 3.05,
    moonColor: "#8cb6ee",
    moonIntensity: 0.0,
    ambientColor: "#d6f2ff",
    ambientIntensity: 0.52,
    hemiSky: "#a8e0fa",
    hemiGround: "#42d9d1",
    hemiIntensity: 0.95,
    fogColor: "#cdebf8",
    fogDensity: 0.0014,
    cloudColor: "#ffffff",
    cloudOpacity: 0.82,
    waterShallow: "#26ede0",
    waterDeep: "#074b8c",
    sandTint: "#fbf2df",
    causticsIntensity: 1.0,
    starOpacity: 0.0,
    emissiveIntensity: 0.0,
    exposure: 1.05,
  },
  // 0.66 — GOLDEN AFTERNOON (15:50)
  {
    t: 0.66,
    skyTurbidity: 3.6,
    skyRayleigh: 1.45,
    skyMieCoefficient: 0.006,
    skyMieDirectionalG: 0.84,
    daySkyBlend: 0.95,
    skyZenith: "#1f57a1",
    skyHorizon: "#f2c299",
    sunGlow: "#ffd08a",
    sunColor: "#ffcf94",
    sunIntensity: 2.3,
    moonColor: "#8cb6ee",
    moonIntensity: 0.0,
    ambientColor: "#f7d4b2",
    ambientIntensity: 0.44,
    hemiSky: "#e8be9c",
    hemiGround: "#28858a",
    hemiIntensity: 0.76,
    fogColor: "#e6c3a3",
    fogDensity: 0.0028,
    cloudColor: "#ffe1c4",
    cloudOpacity: 0.78,
    waterShallow: "#20bfb8",
    waterDeep: "#0b4175",
    sandTint: "#f2d6b6",
    causticsIntensity: 0.68,
    starOpacity: 0.0,
    emissiveIntensity: 0.12,
    exposure: 1.02,
  },
  // 0.75 — DUSK (18:00)
  {
    t: 0.75,
    skyTurbidity: 8.2,
    skyRayleigh: 2.65,
    skyMieCoefficient: 0.01,
    skyMieDirectionalG: 0.89,
    daySkyBlend: 0.65,
    skyZenith: "#1b214d",
    skyHorizon: "#eb7042",
    sunGlow: "#ff7e3d",
    sunColor: "#ff7b47",
    sunIntensity: 1.35,
    moonColor: "#94beff",
    moonIntensity: 0.1,
    ambientColor: "#754863",
    ambientIntensity: 0.36,
    hemiSky: "#d46c59",
    hemiGround: "#15364a",
    hemiIntensity: 0.56,
    fogColor: "#b85f4b",
    fogDensity: 0.0045,
    cloudColor: "#ff9f68",
    cloudOpacity: 0.75,
    waterShallow: "#227a82",
    waterDeep: "#0a2042",
    sandTint: "#bd7c66",
    causticsIntensity: 0.24,
    starOpacity: 0.24,
    emissiveIntensity: 0.82,
    exposure: 0.98,
  },
  // 0.84 — DEEP TWILIGHT (20:10)
  {
    t: 0.84,
    skyTurbidity: 9.5,
    skyRayleigh: 0.45,
    skyMieCoefficient: 0.003,
    skyMieDirectionalG: 0.76,
    daySkyBlend: 0.12,
    skyZenith: "#070e24",
    skyHorizon: "#1f274a",
    sunGlow: "#5c3654",
    sunColor: "#63364f",
    sunIntensity: 0.08,
    moonColor: "#9cc5ff",
    moonIntensity: 0.48,
    ambientColor: "#1b2847",
    ambientIntensity: 0.3,
    hemiSky: "#2a3963",
    hemiGround: "#0a1726",
    hemiIntensity: 0.4,
    fogColor: "#16223d",
    fogDensity: 0.0058,
    cloudColor: "#283354",
    cloudOpacity: 0.44,
    waterShallow: "#114759",
    waterDeep: "#051226",
    sandTint: "#2d4354",
    causticsIntensity: 0.1,
    starOpacity: 0.82,
    emissiveIntensity: 0.96,
    exposure: 0.94,
  },
];

// Pre-parsed Three.js colors so sampleAtmosphere performs ZERO allocations per frame
const PARSED_KEYFRAMES = KEYFRAMES.map((kf) => ({
  ...kf,
  skyZenithColor: new THREE.Color(kf.skyZenith),
  skyHorizonColor: new THREE.Color(kf.skyHorizon),
  sunGlowColor: new THREE.Color(kf.sunGlow),
  sunColorObj: new THREE.Color(kf.sunColor),
  moonColorObj: new THREE.Color(kf.moonColor),
  ambientColorObj: new THREE.Color(kf.ambientColor),
  hemiSkyColor: new THREE.Color(kf.hemiSky),
  hemiGroundColor: new THREE.Color(kf.hemiGround),
  fogColorObj: new THREE.Color(kf.fogColor),
  cloudColorObj: new THREE.Color(kf.cloudColor),
  waterShallowColor: new THREE.Color(kf.waterShallow),
  waterDeepColor: new THREE.Color(kf.waterDeep),
  sandTintColor: new THREE.Color(kf.sandTint),
}));

export function createAtmosphereState(): AtmosphereState {
  return {
    timeProgress: 0.5,
    sunDirection: new THREE.Vector3(0, 1, 0),
    sunPosition: new THREE.Vector3(0, 100, 0),
    moonDirection: new THREE.Vector3(0, -1, 0),
    moonPosition: new THREE.Vector3(0, -100, 0),
    skyTurbidity: 2.0,
    skyRayleigh: 1.0,
    skyMieCoefficient: 0.004,
    skyMieDirectionalG: 0.8,
    daySkyBlend: 1.0,
    skyZenithColor: new THREE.Color(),
    skyHorizonColor: new THREE.Color(),
    sunGlowColor: new THREE.Color(),
    sunColor: new THREE.Color(),
    sunIntensity: 2.8,
    moonColor: new THREE.Color(),
    moonIntensity: 0,
    ambientColor: new THREE.Color(),
    ambientIntensity: 0.5,
    hemiSkyColor: new THREE.Color(),
    hemiGroundColor: new THREE.Color(),
    hemiIntensity: 0.9,
    fogColor: new THREE.Color(),
    fogDensity: 0.0014,
    cloudColor: new THREE.Color("#ffffff"),
    cloudOpacity: 0.82,
    waterShallowColor: new THREE.Color(),
    waterDeepColor: new THREE.Color(),
    sandTintColor: new THREE.Color(),
    causticsIntensity: 1.0,
    starOpacity: 0.0,
    emissiveIntensity: 0.0,
    poolGlow: 0.0,
    interiorWarmth: 0.0,
    bollardIntensity: 0.0,
    firepitActive: 0.0,
    exposure: 1.04,
  };
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * Wraps any scalar progress cleanly into [0, 1).
 */
export function wrapTimeProgress(t: number): number {
  const mod = t % 1;
  return mod < 0 ? mod + 1 : mod;
}

/**
 * Zero-allocation cyclic atmosphere sampler safe to call every frame in useFrame.
 */
export function sampleAtmosphere(
  rawT: number,
  out: AtmosphereState = createAtmosphereState()
): AtmosphereState {
  const t = wrapTimeProgress(rawT);
  out.timeProgress = t;

  // Locate surrounding cyclic keyframes
  const count = PARSED_KEYFRAMES.length;
  let i0 = count - 1;
  let i1 = 0;

  for (let i = 0; i < count; i++) {
    const curr = PARSED_KEYFRAMES[i];
    const nextIdx = (i + 1) % count;
    const next = PARSED_KEYFRAMES[nextIdx];
    const nextT = nextIdx === 0 ? 1.0 : next.t;
    if (t >= curr.t && t < nextT) {
      i0 = i;
      i1 = nextIdx;
      break;
    }
  }

  const k0 = PARSED_KEYFRAMES[i0];
  const k1 = PARSED_KEYFRAMES[i1];
  const span = (i1 === 0 ? 1.0 : k1.t) - k0.t;
  const localT = span > 0 ? smooth((t - k0.t) / span) : 0;

  // Solar orbit:
  // t = 0.00 -> Midnight (-90 deg below horizon)
  // t = 0.25 -> Dawn (rising East, +X / -Z)
  // t = 0.50 -> Noon (high tropical sun, ~68 deg elevation)
  // t = 0.75 -> Dusk (setting West, -X / -Z)
  const orbitAngle = (t - 0.25) * Math.PI * 2; // 0 at Dawn, PI/2 at Noon, PI at Dusk
  const sunElevation = Math.sin(orbitAngle) * 1.18; // radians, peaks ~67.6 deg
  const sunAzimuth = Math.cos(orbitAngle); // +1 East at Dawn -> -1 West at Dusk

  const cosElev = Math.cos(sunElevation);
  // Slight tropical northern inclination (-Z) so the sun glints across the ocean toward the viewer
  out.sunDirection
    .set(sunAzimuth * cosElev, Math.sin(sunElevation), -0.58 * cosElev - 0.22)
    .normalize();
  out.sunPosition.copy(out.sunDirection).multiplyScalar(180);

  // Moon orbit (counter-phase, framed gracefully ~6.5 deg above the northern ocean horizon at Night)
  const moonAngle = orbitAngle + Math.PI;
  const moonElevation = Math.max(-0.35, Math.sin(moonAngle) * 0.115);
  const cosMoon = Math.cos(moonElevation);
  out.moonDirection
    .set(Math.cos(moonAngle) * cosMoon * 0.42 + 0.16, Math.sin(moonElevation), -0.94 * cosMoon)
    .normalize();
  out.moonPosition.copy(out.moonDirection).multiplyScalar(180);

  // Interpolate atmospheric scalars & colors
  out.skyTurbidity = lerpNum(k0.skyTurbidity, k1.skyTurbidity, localT);
  out.skyRayleigh = lerpNum(k0.skyRayleigh, k1.skyRayleigh, localT);
  out.skyMieCoefficient = lerpNum(k0.skyMieCoefficient, k1.skyMieCoefficient, localT);
  out.skyMieDirectionalG = lerpNum(k0.skyMieDirectionalG, k1.skyMieDirectionalG, localT);
  out.daySkyBlend = lerpNum(k0.daySkyBlend, k1.daySkyBlend, localT);

  out.skyZenithColor.copy(k0.skyZenithColor).lerp(k1.skyZenithColor, localT);
  out.skyHorizonColor.copy(k0.skyHorizonColor).lerp(k1.skyHorizonColor, localT);
  out.sunGlowColor.copy(k0.sunGlowColor).lerp(k1.sunGlowColor, localT);

  out.sunColor.copy(k0.sunColorObj).lerp(k1.sunColorObj, localT);
  out.sunIntensity = lerpNum(k0.sunIntensity, k1.sunIntensity, localT);
  out.moonColor.copy(k0.moonColorObj).lerp(k1.moonColorObj, localT);
  out.moonIntensity = lerpNum(k0.moonIntensity, k1.moonIntensity, localT);

  out.ambientColor.copy(k0.ambientColorObj).lerp(k1.ambientColorObj, localT);
  out.ambientIntensity = lerpNum(k0.ambientIntensity, k1.ambientIntensity, localT);
  out.hemiSkyColor.copy(k0.hemiSkyColor).lerp(k1.hemiSkyColor, localT);
  out.hemiGroundColor.copy(k0.hemiGroundColor).lerp(k1.hemiGroundColor, localT);
  out.hemiIntensity = lerpNum(k0.hemiIntensity, k1.hemiIntensity, localT);

  out.fogColor.copy(k0.fogColorObj).lerp(k1.fogColorObj, localT);
  out.fogDensity = lerpNum(k0.fogDensity, k1.fogDensity, localT);
  out.cloudColor.copy(k0.cloudColorObj).lerp(k1.cloudColorObj, localT);
  out.cloudOpacity = lerpNum(k0.cloudOpacity, k1.cloudOpacity, localT);

  out.waterShallowColor.copy(k0.waterShallowColor).lerp(k1.waterShallowColor, localT);
  out.waterDeepColor.copy(k0.waterDeepColor).lerp(k1.waterDeepColor, localT);
  out.sandTintColor.copy(k0.sandTintColor).lerp(k1.sandTintColor, localT);
  out.causticsIntensity = lerpNum(k0.causticsIntensity, k1.causticsIntensity, localT);

  out.starOpacity = lerpNum(k0.starOpacity, k1.starOpacity, localT);
  out.emissiveIntensity = lerpNum(k0.emissiveIntensity, k1.emissiveIntensity, localT);

  // Staggered architectural lighting curves for Dusk/Night villa ambiance
  const e = out.emissiveIntensity;
  out.bollardIntensity = e;
  out.interiorWarmth = Math.min(1, e * 1.12);
  out.poolGlow = Math.min(1, Math.pow(e, 0.85) * 1.15);
  // Firepit ignites exclusively in Dusk & Night (t > 0.67 or t < 0.17)
  const isEveningOrNight = t >= 0.66 || t <= 0.18;
  out.firepitActive = isEveningOrNight ? Math.min(1, Math.max(0, (e - 0.1) / 0.72)) : 0;

  out.exposure = lerpNum(k0.exposure, k1.exposure, localT);

  return out;
}

/**
 * Classifies continuous timeProgress into the closest of the 4 canonical phases.
 */
export function getPhaseFromTime(rawT: number): TimePhase {
  const t = wrapTimeProgress(rawT);
  if (t >= 0.125 && t < 0.375) return "dawn";
  if (t >= 0.375 && t < 0.625) return "noon";
  if (t >= 0.625 && t < 0.875) return "dusk";
  return "night";
}

/**
 * Determines solid Swiss HUD contrast theme:
 * - 'dark' ink & hairline borders for bright sky phases (Dawn / Noon)
 * - 'light' ink & hairline borders for dark sky phases (Dusk / Night)
 */
export function getHudThemeFromTime(rawT: number): "dark" | "light" {
  const t = wrapTimeProgress(rawT);
  return t >= 0.19 && t <= 0.71 ? "dark" : "light";
}

/**
 * Converts timeProgress [0..1] to 24-hour solar clock string (e.g. 0.50 -> "12:00").
 */
export function formatSolarTime(rawT: number): string {
  const t = wrapTimeProgress(rawT);
  const totalMinutes = Math.round(t * 24 * 60) % (24 * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}
