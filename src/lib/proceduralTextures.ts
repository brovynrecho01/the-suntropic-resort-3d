import * as THREE from "three";
import type { QualityTier } from "./gpuDetector";

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function resolveTextureTier(_tier?: QualityTier): QualityTier {
  return "high";
}

// Tier-keyed procedural texture cache locked to full Phase 9 resolution (512-1024px, anisotropy = 4)
const tierTextureCaches = new Map<QualityTier, Map<string, unknown>>();

function getTierBucket(tier: QualityTier): Map<string, unknown> {
  let bucket = tierTextureCaches.get(tier);
  if (!bucket) {
    bucket = new Map<string, unknown>();
    tierTextureCaches.set(tier, bucket);
  }
  return bucket;
}

export function getTextureResolution(
  highSize: number,
  _tier?: QualityTier
): number {
  return highSize;
}

export function getTextureAnisotropy(_tier?: QualityTier): number {
  return 4;
}

// Deterministic 2D value noise helpers (zero external assets, zero Math.random drift)
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += valueNoise2(x * freq, y * freq) * amp;
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  clampEdge = false,
  tier?: QualityTier
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = getTextureAnisotropy(tier);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Singleton caches (generated once on mount, reused across entire resort)
let teakCache: PBRTextureSet | null = null;
let concreteCache: PBRTextureSet | null = null;
let palmBarkCache: PBRTextureSet | null = null;
let leafCache: PBRTextureSet | null = null;
let petalBumpCache: THREE.CanvasTexture | null = null;
let sandCache: THREE.CanvasTexture | null = null;
let linenCache: PBRTextureSet | null = null;
let rattanCache: PBRTextureSet | null = null;
let ikatRugCache: PBRTextureSet | null = null;
let hullPlankCache: PBRTextureSet | null = null;
let sailclothCache: PBRTextureSet | null = null;
let linenWrinkleCache: PBRTextureSet | null = null;
let boucleFabricCache: PBRTextureSet | null = null;
let naturalTeakRichCache: PBRTextureSet | null = null;
let travertineStoneCache: PBRTextureSet | null = null;
let wovenRattanCache: PBRTextureSet | null = null;
let thatchStrawCache: PBRTextureSet | null = null;
let cloudDataUrlCache: string | null = null;

/**
 * 1. Weathered Tropical Teak Wood PBR Set (512x512)
 */
export function getTeakTextures(tier?: QualityTier): PBRTextureSet {
  const resolved = resolveTextureTier(tier);
  const bucket = getTierBucket(resolved);
  const existing = bucket.get("teak") as PBRTextureSet | undefined;
  if (existing) return existing;

  const size = getTextureResolution(512, resolved);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const ny = y / size;
      for (let x = 0; x < size; x++) {
        const nx = x / size;

        const warp = fbm2(nx * 2.5, ny * 10.0, 3) * 0.45;
        const ring = Math.sin((ny * 18.0 + warp * 8.5) * Math.PI * 2) * 0.5 + 0.5;
        const fineFiber = fbm2(nx * 6.0, ny * 72.0, 3);
        const microPore = hash2(x * 0.35, y * 1.9);
        const poreDip = microPore > 0.92 ? -0.18 : 0.0;
        const patina = fbm2(nx * 3.0 + 11.4, ny * 5.0 + 4.1, 3);

        const tone = ring * 0.42 + fineFiber * 0.48 + poreDip;

        const r = 138 + tone * 46 + patina * 18;
        const g = 100 + tone * 36 + patina * 16;
        const b = 64 + tone * 24 + patina * 14;

        const rough = 158 + (1.0 - tone) * 44 + patina * 22 + (poreDip < 0 ? 32 : 0);
        const bump = 122 + (ring * 0.5 + fineFiber * 0.5) * 42 + poreDip * 140;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  const result: PBRTextureSet = {
    map: finalizeTexture(colorCanvas, 1, 1, true, false, resolved),
    roughnessMap: finalizeTexture(roughCanvas, 1, 1, false, false, resolved),
    bumpMap: finalizeTexture(bumpCanvas, 1, 1, false, false, resolved),
  };
  bucket.set("teak", result);
  teakCache = result;
  return result;
}

/**
 * 2. Tropical Brutalist Board-Formed Concrete / Warm Limestone PBR Set (512x512)
 */
export function getConcreteTextures(tier?: QualityTier): PBRTextureSet {
  const resolved = resolveTextureTier(tier);
  const bucket = getTierBucket(resolved);
  const existing = bucket.get("concrete") as PBRTextureSet | undefined;
  if (existing) return existing;

  const size = getTextureResolution(512, resolved);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    const panelsY = 4;
    const panelH = size / panelsY;

    for (let y = 0; y < size; y++) {
      const panelIdx = Math.floor(y / panelH);
      const localY = y % panelH;
      const isSeam = localY < 2 || localY > panelH - 2;
      const panelShift = (hash2(panelIdx * 7.3, 19.1) - 0.5) * 10;

      for (let x = 0; x < size; x++) {
        const nx = x / size;
        const ny = y / size;

        const cloud = fbm2(nx * 5.5, ny * 5.5, 4);
        const fineAgg = fbm2(nx * 44.0, ny * 44.0, 2);
        const microSpeck = (hash2(x * 1.13, y * 1.71) - 0.5) * 12;
        const boardGrain = fbm2(nx * 3.0, ny * 48.0 + panelIdx * 2.1, 2) * 8;

        let tieDimple = 0;
        const localCenterY = localY - panelH * 0.5;
        for (let tx = 0.25; tx <= 0.75; tx += 0.5) {
          const dx = x - tx * size;
          const dist = Math.hypot(dx, localCenterY);
          if (dist < 6.5) {
            tieDimple = Math.max(tieDimple, 1.0 - dist / 6.5);
          }
        }

        let base =
          204 +
          (cloud - 0.5) * 24 +
          (fineAgg - 0.5) * 12 +
          boardGrain * 0.4 +
          panelShift +
          microSpeck * 0.45;
        let bump = 136 + (fineAgg - 0.5) * 26 + boardGrain * 0.8 + microSpeck * 0.8;
        let rough = 204 + (1.0 - cloud) * 26 + (fineAgg - 0.5) * 18;

        if (isSeam) {
          base -= 26;
          bump -= 55;
          rough += 24;
        }
        if (tieDimple > 0) {
          base -= tieDimple * 34;
          bump -= tieDimple * 75;
          rough += tieDimple * 20;
        }

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(base + 4);
        cImg.data[idx + 1] = clampByte(base + 1);
        cImg.data[idx + 2] = clampByte(base - 6);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  const result: PBRTextureSet = {
    map: finalizeTexture(colorCanvas, 1, 1, true, false, resolved),
    roughnessMap: finalizeTexture(roughCanvas, 1, 1, false, false, resolved),
    bumpMap: finalizeTexture(bumpCanvas, 1, 1, false, false, resolved),
  };
  bucket.set("concrete", result);
  concreteCache = result;
  return result;
}

/**
 * 3. High-Detail Coconut Palm Bark PBR Set (1024x1024)
 * Irregular wavy horizontal leaf-scar rings (wider at base, tighter toward crown),
 * vertical fibrous bark cracks & micro-fissures, weathered ash-grey sun bleaching
 * (#8c7d6b to #4a3c30), and faint olive-moss tinting near the trunk base.
 */
export function getPalmBarkTextures(tier?: QualityTier): PBRTextureSet {
  const resolved = resolveTextureTier(tier);
  const bucket = getTierBucket(resolved);
  const existing = bucket.get("palmBark") as PBRTextureSet | undefined;
  if (existing) return existing;

  const size = getTextureResolution(1024, resolved);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      // Note: Canvas y=0 is top (crown), y=size is bottom (root base)
      const vFromBase = 1.0 - y / size; // 0 at base -> 1 at crown

      // Non-linear vertical ring density: wider rings near base, tighter scars near crown
      const ringCoordBase = 18.0 * vFromBase + 10.5 * vFromBase * vFromBase;
      const baseMossMask = Math.max(0, 1.0 - vFromBase * 3.8);

      for (let x = 0; x < size; x++) {
        const u = x / size;
        // Seamless horizontal wrapping angle for cylindrical trunk UV
        const ang = u * Math.PI * 2;
        const cx = Math.cos(ang);
        const sx = Math.sin(ang);

        // Organic irregular wavy leaf-scar ring profile
        const ringWarp =
          Math.sin(ang * 2.0 + vFromBase * 4.5) * 0.24 +
          (fbm2(cx * 1.8 + 4.2, vFromBase * 8.0 + sx * 1.8, 3) - 0.5) * 0.65;

        const ringPhaseRaw = ringCoordBase + ringWarp;
        const ringIndex = Math.floor(ringPhaseRaw);
        const ringFrac = ringPhaseRaw - ringIndex;

        // Sharp shadowed horizontal scar recess + weathered overhanging lip
        const scarGroove =
          ringFrac < 0.14
            ? Math.sin((ringFrac / 0.14) * Math.PI)
            : 0.0;
        const scarLip =
          ringFrac >= 0.14 && ringFrac < 0.34
            ? Math.sin(((ringFrac - 0.14) / 0.2) * Math.PI)
            : 0.0;
        const ringBandShift = (hash2(ringIndex * 3.1, 7.7) - 0.5) * 14;

        // Vertical fibrous bark striations & deep longitudinal fissures
        const verticalFiber = fbm2(u * 48.0, vFromBase * 11.0, 3);
        const crackField = fbm2(u * 26.0 + 3.4, vFromBase * 6.5, 3);
        const deepFissure = crackField < 0.31 ? (0.31 - crackField) / 0.31 : 0.0;

        // Sun-bleached coastal ash-grey patches
        const bleach = fbm2(cx * 1.4 + 9.2, vFromBase * 5.2 + sx * 1.4, 3);
        const mossNoise = fbm2(cx * 2.6 + 1.5, vFromBase * 9.0 + sx * 2.6, 3);
        const mossFactor = baseMossMask * Math.max(0, (mossNoise - 0.42) * 1.6);

        // Blend between deep fibrous brown (#4a3c30) and weathered ash-grey (#8c7d6b)
        const sunMix = Math.max(0, Math.min(1, bleach * 0.72 + scarLip * 0.28 + (verticalFiber - 0.5) * 0.25));
        let r = 74 + sunMix * 66 + ringBandShift - scarGroove * 42 - deepFissure * 36;
        let g = 60 + sunMix * 65 + ringBandShift * 0.9 - scarGroove * 36 - deepFissure * 30;
        let b = 48 + sunMix * 59 + ringBandShift * 0.8 - scarGroove * 30 - deepFissure * 24;

        // Faint olive-moss patina near root base
        if (mossFactor > 0.01) {
          r = r * (1 - mossFactor * 0.38) + 68 * (mossFactor * 0.38);
          g = g * (1 - mossFactor * 0.38) + 84 * (mossFactor * 0.38);
          b = b * (1 - mossFactor * 0.38) + 46 * (mossFactor * 0.38);
        }

        // Tactile dry-bark roughness (0.84 - 0.98)
        const rough = 220 + scarGroove * 28 + deepFissure * 24 - scarLip * 12;
        // High-relief bump for raking tropical sunlight
        const bump =
          128 +
          scarLip * 58 +
          (verticalFiber - 0.5) * 44 -
          scarGroove * 96 -
          deepFissure * 85;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  const result: PBRTextureSet = {
    map: finalizeTexture(colorCanvas, 1, 1, true, false, resolved),
    roughnessMap: finalizeTexture(roughCanvas, 1, 1, false, false, resolved),
    bumpMap: finalizeTexture(bumpCanvas, 1, 1, false, false, resolved),
  };
  bucket.set("palmBark", result);
  palmBarkCache = result;
  return result;
}

/**
 * 4. Botanical Palm Leaflet & Tropical Leaf PBR Set (512x512)
 * Rich chlorophyll gradient (#2d4c1e base -> #486e28 mid -> #7d8a32 sun-stressed tip),
 * crisp central midrib vein, fine parallel micro-striations, and organic matte-waxy roughness (0.58-0.82).
 */
export function getLeafTextures(tier?: QualityTier): PBRTextureSet {
  const resolved = resolveTextureTier(tier);
  const bucket = getTierBucket(resolved);
  const existing = bucket.get("leaf") as PBRTextureSet | undefined;
  if (existing) return existing;

  const size = getTextureResolution(512, resolved);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      // Canvas y=size -> uv.y=0 (leaf base), y=0 -> uv.y=1 (leaf tip)
      const tipT = 1.0 - y / size;

      for (let x = 0; x < size; x++) {
        const u = x / size;
        const distFromMid = Math.abs(u - 0.5) * 2.0; // 0 at midrib -> 1 at leaf edge

        // Crisp central midrib vein tapering toward tip
        const midribWidth = 0.055 * (1.0 - tipT * 0.55);
        const midrib = Math.max(0, 1.0 - distFromMid / Math.max(0.01, midribWidth));

        // Fine parallel longitudinal micro-veins + subtle organic chlorophyll mottling
        const parallelStriations = Math.sin(u * 130.0 * Math.PI) * 0.5 + 0.5;
        const fineVein = Math.pow(parallelStriations, 3.0);
        const mottle = fbm2(u * 9.0, tipT * 12.0, 3);

        // 3-stop natural botanical chlorophyll gradient:
        // Base #2d4c1e (45,76,30) -> Mid #486e28 (72,110,40) -> Tip #7d8a32 (125,138,50)
        let r: number;
        let g: number;
        let b: number;
        if (tipT < 0.62) {
          const k = tipT / 0.62;
          r = 45 + (72 - 45) * k;
          g = 76 + (110 - 76) * k;
          b = 30 + (40 - 30) * k;
        } else {
          const k = (tipT - 0.62) / 0.38;
          r = 72 + (125 - 72) * k;
          g = 110 + (138 - 110) * k;
          b = 40 + (50 - 40) * k;
        }

        // Subtle warm golden-yellow midrib & micro-vein contrast
        r += midrib * 38 + (mottle - 0.5) * 16 + fineVein * 6;
        g += midrib * 42 + (mottle - 0.5) * 18 + fineVein * 8;
        b += midrib * 12 + (mottle - 0.5) * 10;

        // Slight sun-dried edge crispness
        const edgeDry = Math.pow(distFromMid, 4.0) * tipT * 0.35;
        r += edgeDry * 24;
        g += edgeDry * 16;

        // Organic matte-waxy roughness (0.58 - 0.82 -> 148..209) — never uniform plastic specular
        const rough = 152 + (1.0 - fineVein) * 28 + mottle * 26 + edgeDry * 22;
        // Tactile raised midrib + fine parallel vein bump
        const bump = 118 + midrib * 86 + fineVein * 28 + (mottle - 0.5) * 14;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  const result: PBRTextureSet = {
    map: finalizeTexture(colorCanvas, 1, 1, true, true, resolved),
    roughnessMap: finalizeTexture(roughCanvas, 1, 1, false, true, resolved),
    bumpMap: finalizeTexture(bumpCanvas, 1, 1, false, true, resolved),
  };
  bucket.set("leaf", result);
  leafCache = result;
  return result;
}

/**
 * 5. Micro-Veined Velvety Flower Petal Bump Map (256x256)
 */
export function getPetalBumpTexture(): THREE.CanvasTexture {
  if (petalBumpCache) return petalBumpCache;

  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      const v = 1.0 - y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size - 0.5;
        // Radiating delicate petal micro-veins + papery crinkle
        const fanAngle = Math.atan2(u, v + 0.15);
        const vein = Math.sin(fanAngle * 42.0) * 0.5 + 0.5;
        const crinkle = fbm2(u * 14.0 + 2.0, v * 14.0, 3);
        const b = clampByte(116 + vein * 34 + (crinkle - 0.5) * 38);

        const idx = (y * size + x) * 4;
        img.data[idx] = b;
        img.data[idx + 1] = b;
        img.data[idx + 2] = b;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  petalBumpCache = finalizeTexture(canvas, 1, 1, false, true);
  return petalBumpCache;
}

/**
 * 6. Coral Sand Ripple & Grain Texture (256x256)
 */
export function getSandTextures(): THREE.CanvasTexture {
  if (sandCache) return sandCache;

  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x / size) * Math.PI * 2;
        const v = (y / size) * Math.PI * 2;

        const ripple =
          Math.sin(u * 6.0 + Math.sin(v * 2.0) * 1.1) * 0.5 +
          Math.sin(u * 12.0 - v * 4.0) * 0.2;
        const grain = (hash2(x, y) - 0.5) * 18.0;

        const idx = (y * size + x) * 4;
        data[idx] = clampByte(236 + ripple * 10 + grain);
        data[idx + 1] = clampByte(223 + ripple * 9 + grain);
        data[idx + 2] = clampByte(197 + ripple * 8 + grain);
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
  }

  sandCache = finalizeTexture(canvas, 36, 36, true);
  return sandCache;
}

/**
 * 7. Woven Resort Oat/Alabaster Linen PBR Set (256x256) with natural soft fabric wrinkle bump
 */
export function getLinenTextures(): PBRTextureSet {
  if (linenCache) return linenCache;

  const size = 256;
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const warp = Math.sin(x * 1.5707) * 0.5 + 0.5;
        const weft = Math.sin(y * 1.5707) * 0.5 + 0.5;
        const weave = ((x + y) & 2) === 0 ? warp : weft;
        const wrinkle = fbm2(x * 0.032, y * 0.032, 3);

        const base = 228 + (weave - 0.5) * 12 + (wrinkle - 0.5) * 16;
        const bump = 112 + weave * 32 + (wrinkle - 0.5) * 46;
        const rough = 228 + (1.0 - weave) * 16;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(base + 5);
        cImg.data[idx + 1] = clampByte(base + 1);
        cImg.data[idx + 2] = clampByte(base - 8);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  linenCache = {
    map: finalizeTexture(colorCanvas, 4, 4, true),
    roughnessMap: finalizeTexture(roughCanvas, 4, 4, false),
    bumpMap: finalizeTexture(bumpCanvas, 4, 4, false),
  };
  return linenCache;
}

/**
 * 8. Woven Nusantara Rattan Cane PBR Set (256x256)
 * For sculpted bed headboards, writing chairs, and interior accents.
 */
export function getRattanTextures(): PBRTextureSet {
  if (rattanCache) return rattanCache;

  const size = 256;
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    const cell = 16;
    for (let y = 0; y < size; y++) {
      const cy = Math.floor(y / cell);
      const fy = (y % cell) / cell;
      for (let x = 0; x < size; x++) {
        const cx = Math.floor(x / cell);
        const fx = (x % cell) / cell;

        const isHoriz = (cx + cy) % 2 === 0;
        const arch = isHoriz
          ? Math.sin(fx * Math.PI) * (1.0 - Math.abs(fy - 0.5) * 0.7)
          : Math.sin(fy * Math.PI) * (1.0 - Math.abs(fx - 0.5) * 0.7);
        const seamGap = Math.min(Math.abs(fx - 0.5), Math.abs(fy - 0.5)) > 0.44 ? -0.35 : 0;
        const tone = arch + seamGap + (hash2(x * 0.3, y * 0.3) - 0.5) * 0.08;

        const r = 152 + tone * 58;
        const g = 118 + tone * 46;
        const b = 76 + tone * 30;
        const bump = 96 + arch * 120 + seamGap * 120;
        const rough = 186 + (1.0 - arch) * 52;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  rattanCache = {
    map: finalizeTexture(colorCanvas, 3, 2, true),
    roughnessMap: finalizeTexture(roughCanvas, 3, 2, false),
    bumpMap: finalizeTexture(bumpCanvas, 3, 2, false),
  };
  return rattanCache;
}

/**
 * 9. Flores Tenun Ikat / Woven Jute Area Rug PBR Set (512x512)
 */
export function getIkatRugTextures(): PBRTextureSet {
  if (ikatRugCache) return ikatRugCache;

  const size = getTextureResolution(512);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const ny = y / size;
      const bandDist = Math.min(ny, 1.0 - ny);
      for (let x = 0; x < size; x++) {
        const nx = x / size;
        const weave =
          (Math.sin(x * 1.1) * 0.5 + 0.5) * 0.55 +
          (Math.sin(y * 1.8) * 0.5 + 0.5) * 0.45;
        const grain = (hash2(x, y) - 0.5) * 14;

        // Warm natural woven hemp/jute ground (#d8cbb6)
        let r = 212 + weave * 14 + grain;
        let g = 198 + weave * 12 + grain;
        let b = 175 + weave * 10 + grain;

        // Flores Tenun Ikat geometric diamond motifs along border bands
        const isOuterBand = bandDist > 0.08 && bandDist < 0.2;
        const isAccentStripe =
          (bandDist > 0.06 && bandDist <= 0.08) ||
          (bandDist >= 0.2 && bandDist < 0.22);

        if (isAccentStripe) {
          // Deep Flores indigo-charcoal stripe
          r = 46 + weave * 10;
          g = 54 + weave * 12;
          b = 64 + weave * 14;
        } else if (isOuterBand) {
          const diamond =
            Math.abs(((nx * 14) % 1) - 0.5) +
            Math.abs((((bandDist - 0.08) / 0.12) % 1) - 0.5);
          if (diamond < 0.34) {
            // Earthy Nusantara terracotta motif
            r = 152 + weave * 16;
            g = 78 + weave * 10;
            b = 56 + weave * 8;
          } else if (diamond < 0.44) {
            r = 58 + weave * 10;
            g = 62 + weave * 10;
            b = 68 + weave * 10;
          }
        }

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(232 + (1 - weave) * 20);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(108 + weave * 56 + grain);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  ikatRugCache = {
    map: finalizeTexture(colorCanvas, 1, 1, true, true),
    roughnessMap: finalizeTexture(roughCanvas, 1, 1, false, true),
    bumpMap: finalizeTexture(bumpCanvas, 1, 1, false, true),
  };
  return ikatRugCache;
}

/**
 * 10. Marine-White Painted Timber Hull Planking PBR Set (512x512)
 * Horizontal wooden hull strakes (#ecebe4) with recessed caulk seams & salt weathering.
 */
export function getHullPlankTextures(): PBRTextureSet {
  if (hullPlankCache) return hullPlankCache;

  const size = getTextureResolution(512);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    const planks = 14;
    const plankH = size / planks;

    for (let y = 0; y < size; y++) {
      const plankIdx = Math.floor(y / plankH);
      const localY = y % plankH;
      const isSeam = localY < 2 || localY > plankH - 1.5;
      const plankTone = (hash2(plankIdx * 5.7, 3.1) - 0.5) * 6;

      for (let x = 0; x < size; x++) {
        const nx = x / size;
        const ny = y / size;

        const woodGrain = fbm2(nx * 6.0, ny * 64.0, 2) * 7;
        const saltWear = fbm2(nx * 5.0 + 2.3, ny * 4.5 + 8.1, 3);

        let r = 236 + plankTone + (woodGrain - 3.5) - (saltWear > 0.62 ? 8 : 0);
        let g = 235 + plankTone + (woodGrain - 3.5) - (saltWear > 0.62 ? 7 : 0);
        let b = 228 + plankTone + (woodGrain - 3.5) - (saltWear > 0.62 ? 5 : 0);
        let rough = 118 + saltWear * 56 + (woodGrain - 3.5) * 3;
        let bump = 132 + (woodGrain - 3.5) * 6;

        if (isSeam) {
          r -= 28;
          g -= 28;
          b -= 26;
          rough += 64;
          bump -= 72;
        }

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  hullPlankCache = {
    map: finalizeTexture(colorCanvas, 3, 1, true),
    roughnessMap: finalizeTexture(roughCanvas, 3, 1, false),
    bumpMap: finalizeTexture(bumpCanvas, 3, 1, false),
  };
  return hullPlankCache;
}

/**
 * 11. Woven Cream Phinisi Sailcloth PBR Set (512x512)
 * Off-white/warm-cream canvas (#efe7d6) with vertical stitched panel seams & ochre sun-warmed edges.
 */
export function getSailclothTextures(): PBRTextureSet {
  if (sailclothCache) return sailclothCache;

  const size = getTextureResolution(512);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    const panels = 7;
    const panelW = size / panels;

    for (let y = 0; y < size; y++) {
      const ny = y / size;
      for (let x = 0; x < size; x++) {
        const nx = x / size;
        const localX = x % panelW;
        const isSeam = localX < 2.5 || localX > panelW - 1.5;
        const edgeDist = Math.min(nx, 1 - nx, ny, 1 - ny);
        const edgeWarmth = Math.max(0, 1.0 - edgeDist * 6.0);

        const weave =
          (Math.sin(x * 1.4) * 0.5 + 0.5) * 0.5 +
          (Math.sin(y * 1.4) * 0.5 + 0.5) * 0.5;
        const canvasCloud = fbm2(nx * 5.0, ny * 5.0, 3);

        let r = 239 + (weave - 0.5) * 10 + (canvasCloud - 0.5) * 10 - edgeWarmth * 6;
        let g = 231 + (weave - 0.5) * 10 + (canvasCloud - 0.5) * 10 - edgeWarmth * 12;
        let b = 214 + (weave - 0.5) * 10 + (canvasCloud - 0.5) * 10 - edgeWarmth * 22;
        let rough = 214 + (1 - weave) * 22;
        let bump = 122 + weave * 34;

        if (isSeam) {
          r -= 16;
          g -= 18;
          b -= 20;
          bump += 48;
          rough += 18;
        }

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  sailclothCache = {
    map: finalizeTexture(colorCanvas, 1, 1, true, true),
    roughnessMap: finalizeTexture(roughCanvas, 1, 1, false, true),
    bumpMap: finalizeTexture(bumpCanvas, 1, 1, false, true),
  };
  return sailclothCache;
}

/**
 * 12. High-Detail Organic Linen Wrinkle PBR Set (512x512)
 * Cross-hatched natural linen weave + soft diagonal organic fabric creases/folds.
 */
export function getLinenWrinkleTextures(): PBRTextureSet {
  if (linenWrinkleCache) return linenWrinkleCache;

  const size = getTextureResolution(512);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const ny = y / size;
      for (let x = 0; x < size; x++) {
        const nx = x / size;

        // Crisp fine cross-hatched linen threads
        const threadX = Math.sin(x * 1.9) * 0.5 + 0.5;
        const threadY = Math.sin(y * 1.9) * 0.5 + 0.5;
        const slub = fbm2(nx * 28.0, ny * 6.0, 2) * 0.35 + fbm2(nx * 6.0, ny * 28.0, 2) * 0.35;
        const weave = (threadX + threadY) * 0.5;

        // Soft organic diagonal fabric folds & creases
        const diag = nx * 4.2 + ny * 3.1 + fbm2(nx * 3.5, ny * 3.5, 3) * 1.8;
        const crease = Math.sin(diag * Math.PI * 2) * 0.5 + 0.5;
        const microFold = fbm2(nx * 8.5 + 4.1, ny * 8.5 + 1.9, 3);

        const base = 236 + (weave - 0.5) * 10 + (crease - 0.5) * 14 + (microFold - 0.5) * 10 + (slub - 0.35) * 8;
        const bump = 112 + weave * 28 + crease * 58 + (microFold - 0.5) * 44;
        const rough = 224 + (1.0 - weave) * 20 + (1.0 - crease) * 10;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(base + 3);
        cImg.data[idx + 1] = clampByte(base + 1);
        cImg.data[idx + 2] = clampByte(base - 4);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  linenWrinkleCache = {
    map: finalizeTexture(colorCanvas, 2, 2, true),
    roughnessMap: finalizeTexture(roughCanvas, 2, 2, false),
    bumpMap: finalizeTexture(bumpCanvas, 2, 2, false),
  };
  return linenWrinkleCache;
}

/**
 * 13. Tactile Cream/Oatmeal Bouclé Fabric PBR Set (512x512)
 * Looped warm bouclé weave (#ddd5c7 to #c8beae) with rich tactile pebble bump.
 */
export function getBoucleFabricTextures(): PBRTextureSet {
  if (boucleFabricCache) return boucleFabricCache;

  const size = getTextureResolution(512);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const ny = y / size;
      for (let x = 0; x < size; x++) {
        const nx = x / size;

        // Multi-scale knotted bouclé yarn loops
        const loop1 = fbm2(nx * 46.0, ny * 46.0, 2);
        const loop2 = fbm2(nx * 88.0 + 7.2, ny * 88.0 + 3.4, 2);
        const knot = Math.pow(loop1 * 0.65 + loop2 * 0.35, 1.35);
        const fleck = (hash2(Math.floor(x / 2), Math.floor(y / 2)) - 0.5) * 18;

        // Warm cream/oatmeal palette (#c8beae -> #ddd5c7)
        const r = 198 + knot * 26 + fleck * 0.65;
        const g = 188 + knot * 27 + fleck * 0.62;
        const b = 172 + knot * 27 + fleck * 0.58;

        const bump = 82 + knot * 146 + fleck * 1.4;
        const rough = 234 + (1.0 - knot) * 20;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  boucleFabricCache = {
    map: finalizeTexture(colorCanvas, 3, 3, true),
    roughnessMap: finalizeTexture(roughCanvas, 3, 3, false),
    bumpMap: finalizeTexture(bumpCanvas, 3, 3, false),
  };
  return boucleFabricCache;
}

/**
 * 14. Rich Satin-Oiled Indonesian Natural Teak PBR Set (512x512)
 * Deep warm Nusantara teak (#7c4f2b to #563419) with flowing grain rings & fine pores.
 */
export function getNaturalTeakRichTextures(): PBRTextureSet {
  if (naturalTeakRichCache) return naturalTeakRichCache;

  const size = getTextureResolution(512);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const ny = y / size;
      for (let x = 0; x < size; x++) {
        const nx = x / size;

        const swirl = fbm2(nx * 2.2, ny * 8.5, 3) * 0.55;
        const ring = Math.sin((ny * 16.0 + swirl * 9.0) * Math.PI * 2) * 0.5 + 0.5;
        const fiber = fbm2(nx * 5.0, ny * 82.0, 3);
        const pore = hash2(x * 0.4, y * 2.2) > 0.93 ? -0.22 : 0.0;

        const t = Math.max(0, Math.min(1, ring * 0.52 + fiber * 0.42 + pore));
        // Rich Indonesian oiled teak (#563419 -> #7c4f2b with subtle golden highlight)
        const r = 84 + t * 50;
        const g = 50 + t * 36;
        const b = 24 + t * 22;

        // Satin hand-rubbed oil finish roughness (0.36 - 0.56)
        const rough = 94 + (1.0 - t) * 44 + (pore < 0 ? 48 : 0);
        const bump = 124 + ring * 38 + (fiber - 0.5) * 32 + pore * 160;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  naturalTeakRichCache = {
    map: finalizeTexture(colorCanvas, 1, 1, true),
    roughnessMap: finalizeTexture(roughCanvas, 1, 1, false),
    bumpMap: finalizeTexture(bumpCanvas, 1, 1, false),
  };
  return naturalTeakRichCache;
}

/**
 * 15. Honed Travertine / Bali Limestone PBR Set (512x512)
 * Warm sedimentary veins (#e4dccd to #cfc3ae) with tiny natural honed stone pits.
 */
export function getTravertineStoneTextures(): PBRTextureSet {
  if (travertineStoneCache) return travertineStoneCache;

  const size = getTextureResolution(512);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const ny = y / size;
      for (let x = 0; x < size; x++) {
        const nx = x / size;

        // Horizontal sedimentary mineral veining
        const warp = fbm2(nx * 3.5, ny * 6.0, 3) * 0.35;
        const veinBand = Math.sin((ny * 11.0 + warp * 5.0) * Math.PI * 2) * 0.5 + 0.5;
        const mineralCloud = fbm2(nx * 9.0 + 3.1, ny * 18.0 + 1.4, 4);
        const fineGrain = fbm2(nx * 40.0, ny * 40.0, 2);

        // Characteristic tiny horizontal travertine pores/pits
        const pitNoise = fbm2(nx * 18.0 + 12.0, ny * 54.0 + 5.0, 2);
        const isPit = pitNoise < 0.24 ? (0.24 - pitNoise) / 0.24 : 0.0;

        const mixT = Math.max(0, Math.min(1, veinBand * 0.45 + mineralCloud * 0.45 + fineGrain * 0.1));
        const r = 207 + mixT * 23 - isPit * 36;
        const g = 195 + mixT * 26 - isPit * 34;
        const b = 174 + mixT * 31 - isPit * 32;

        // Honed smooth limestone with rougher micro-pits
        const rough = 78 + (1.0 - mixT) * 32 + isPit * 110;
        const bump = 136 + (mineralCloud - 0.5) * 24 - isPit * 98;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  travertineStoneCache = {
    map: finalizeTexture(colorCanvas, 2, 1, true),
    roughnessMap: finalizeTexture(roughCanvas, 2, 1, false),
    bumpMap: finalizeTexture(bumpCanvas, 2, 1, false),
  };
  return travertineStoneCache;
}

/**
 * 16. Crisp Diagonal Indonesian Woven Rattan / Cane Webbing PBR Set (512x512)
 * Warm honey cane strands (#b8915e) over deep shadow crevices (#4a351d).
 */
export function getWovenRattanTextures(): PBRTextureSet {
  if (wovenRattanCache) return wovenRattanCache;

  const size = getTextureResolution(512);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    const period = 32;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // 45-degree rotated diagonal cane coordinates
        const u = ((x + y) % period) / period;
        const v = (((x - y) % period) + period) % period / period;

        const strandU = Math.max(0, 1.0 - Math.abs(u - 0.5) * 3.2);
        const strandV = Math.max(0, 1.0 - Math.abs(v - 0.5) * 3.2);

        const cellX = Math.floor((x + y) / period);
        const cellY = Math.floor((x - y + 4096) / period);
        const overU = (cellX + cellY) % 2 === 0;

        const archU = Math.sin(v * Math.PI) * strandU;
        const archV = Math.sin(u * Math.PI) * strandV;

        const cane = overU
          ? Math.max(archU, archV * 0.55)
          : Math.max(archV, archU * 0.55);

        const fiberNoise = (hash2(x * 0.5, y * 0.5) - 0.5) * 14;
        // Blend between shadow crevice (#4a351d) and honey cane (#b8915e)
        const r = 74 + cane * 114 + fiberNoise;
        const g = 53 + cane * 94 + fiberNoise * 0.85;
        const b = 29 + cane * 66 + fiberNoise * 0.65;

        const bump = 42 + cane * 195;
        const rough = 232 - cane * 42;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  wovenRattanCache = {
    map: finalizeTexture(colorCanvas, 2.5, 2, true),
    roughnessMap: finalizeTexture(roughCanvas, 2.5, 2, false),
    bumpMap: finalizeTexture(bumpCanvas, 2.5, 2, false),
  };
  return wovenRattanCache;
}

/**
 * 17. 100% Procedural Wispy Tropical Cumulus Puff Sprite (data URL, ZERO external .png)
 * Cached in-memory once so @react-three/drei <Clouds> renders zero network requests.
 */
export function getProceduralCloudDataUrl(): string {
  if (cloudDataUrlCache) return cloudDataUrlCache;
  if (typeof document === "undefined") return "";

  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      const ny = (y / size) * 2 - 1;
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * 2 - 1;
        const r = Math.hypot(nx * 0.94, ny * 1.06);

        // Multi-octave organic fluffy cumulus lobes (never a hard circular disc)
        const n1 = fbm2((nx + 1.5) * 2.4, (ny + 1.5) * 2.4, 4);
        const n2 = fbm2((nx + 4.1) * 5.2, (ny + 3.7) * 5.2, 3);
        const edge = 1.0 - Math.min(1, Math.max(0, (r - 0.12) / 0.86));
        const softEdge = edge * edge * (3 - 2 * edge);
        const density = Math.max(0, Math.min(1, softEdge * (0.58 + n1 * 0.56 + (n2 - 0.5) * 0.25)));

        // Subtle sunlit cumulus top-to-bottom internal volume shading
        const topLight = Math.max(0, Math.min(1, 0.88 - ny * 0.14 + (n1 - 0.5) * 0.12));
        const cVal = clampByte(topLight * 255);
        const alpha = clampByte(Math.pow(density, 1.25) * 235);

        const idx = (y * size + x) * 4;
        img.data[idx] = cVal;
        img.data[idx + 1] = cVal;
        img.data[idx + 2] = cVal;
        img.data[idx + 3] = alpha;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  cloudDataUrlCache = canvas.toDataURL("image/png");
  return cloudDataUrlCache;
}

let pavilionSignCache: THREE.CanvasTexture | null = null;

/**
 * 18. Backlit Brushed-Brass Reception Sign Texture ("THE SUNTROPIC · LABUAN BAJO")
 * 100% Procedural CanvasTexture cached once on mount.
 */
export function getPavilionSignTexture(): THREE.CanvasTexture {
  if (pavilionSignCache) return pavilionSignCache;

  const w = 1024;
  const h = 256;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Deep smoked-teak bronze backing plate
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#241911");
    bg.addColorStop(0.5, "#322217");
    bg.addColorStop(1, "#20160f");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle hairline brass border
    ctx.strokeStyle = "rgba(214, 177, 108, 0.55)";
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Primary brushed-brass editorial wordmark
    ctx.fillStyle = "#ebd09c";
    ctx.font = '600 64px "Helvetica Neue", Helvetica, Arial, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("THE  SUNTROPIC", w / 2, h * 0.44);

    // Subtitle
    ctx.fillStyle = "rgba(235, 208, 156, 0.78)";
    ctx.font = '500 22px "Courier New", monospace';
    ctx.fillText("LABUAN BAJO  ·  FLORES", w / 2, h * 0.74);
  }

  pavilionSignCache = finalizeTexture(canvas, 1, 1, true, true);
  return pavilionSignCache;
}

let receptionPmsCache: THREE.CanvasTexture | null = null;

/**
 * 19. Dark-Mode Resort Check-In PMS Dashboard Texture for Reception Dual Monitors (512x256)
 * 100% Procedural CanvasTexture cached once on mount (ZERO external assets).
 */
export function getReceptionPmsScreenTexture(): THREE.CanvasTexture {
  if (receptionPmsCache) return receptionPmsCache;

  const w = 512;
  const h = 256;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Deep architectural slate dashboard background
    ctx.fillStyle = "#0b131d";
    ctx.fillRect(0, 0, w, h);

    // Top header bar
    ctx.fillStyle = "#121f2e";
    ctx.fillRect(0, 0, w, 38);
    ctx.fillStyle = "#e6c98e";
    ctx.font = '600 13px "Courier New", monospace';
    ctx.fillText("THE SUNTROPIC PMS  —  ARRIVALS", 16, 23);

    // Labuan Bajo live weather badge on right
    ctx.fillStyle = "#5eead4";
    ctx.font = '600 11px "Courier New", monospace';
    ctx.fillText("LABUAN BAJO  29°C · CERAH", 322, 23);

    // Left panel: Villa Occupancy Grid (10 Overwater Suites)
    ctx.fillStyle = "#94a3b8";
    ctx.font = '600 10px "Courier New", monospace';
    ctx.fillText("STATUS GUGUSAN VILA (10 UNIT)", 16, 62);

    const units = [
      { code: "01A", label: "LAGUNA", col: "#34d399" },
      { code: "01B", label: "LAGUNA", col: "#fbbf24" },
      { code: "02A", label: "CAKRAWALA", col: "#34d399" },
      { code: "02B", label: "CAKRAWALA", col: "#38bdf8" },
      { code: "03A", label: "KARANG", col: "#34d399" },
      { code: "03B", label: "KARANG", col: "#fbbf24" },
    ];
    units.forEach((u, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = 16 + col * 116;
      const by = 74 + row * 54;
      ctx.fillStyle = "#132030";
      ctx.fillRect(bx, by, 106, 44);
      ctx.fillStyle = u.col;
      ctx.fillRect(bx, by, 4, 44);
      ctx.fillStyle = "#f1f5f9";
      ctx.font = '700 12px "Courier New", monospace';
      ctx.fillText(u.code, bx + 12, by + 18);
      ctx.fillStyle = "#94a3b8";
      ctx.font = '500 9px "Courier New", monospace';
      ctx.fillText(u.label, bx + 12, by + 33);
    });

    // Right panel: Today's VIP Arrivals list
    ctx.fillStyle = "#94a3b8";
    ctx.font = '600 10px "Courier New", monospace';
    ctx.fillText("KEDATANGAN TAMU HARI INI", 262, 62);

    const rows = [
      { guest: "Bpk. Pratama · 02 Cakrawala", status: "CHECK-IN 14:00" },
      { guest: "Ibu Kartika · 03 Karang", status: "PHINISI DOCK" },
      { guest: "Tamu VIP · 01 Laguna", status: "SIAP HUNI" },
      { guest: "Sunset Stage · 18:30", status: "AKUSTIK LIVE" },
    ];
    rows.forEach((r, idx) => {
      const ry = 76 + idx * 42;
      ctx.fillStyle = "#111d2c";
      ctx.fillRect(262, ry, 234, 34);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = '600 10px "Helvetica Neue", Arial, sans-serif';
      ctx.fillText(r.guest, 272, ry + 15);
      ctx.fillStyle = "#fbbf24";
      ctx.font = '600 9px "Courier New", monospace';
      ctx.fillText(r.status, 272, ry + 28);
    });
  }

  receptionPmsCache = finalizeTexture(canvas, 1, 1, true, true);
  return receptionPmsCache;
}

export interface CoralTextureSet {
  limestoneBump: THREE.CanvasTexture;
  brainBump: THREE.CanvasTexture;
}

let coralTexCache: CoralTextureSet | null = null;

/**
 * 20. Procedural Underwater Coral Limestone & Brain Coral Ridge Bump Maps (256x256)
 * Cached once on mount — ZERO external image assets.
 */
export function getCoralLimestoneTextures(): CoralTextureSet {
  if (coralTexCache) return coralTexCache;

  const size = 256;
  const limeCanvas = createCanvas(size, size);
  const brainCanvas = createCanvas(size, size);
  const lCtx = limeCanvas.getContext("2d");
  const bCtx = brainCanvas.getContext("2d");

  if (lCtx && bCtx) {
    const lImg = lCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const ny = y / size;
      for (let x = 0; x < size; x++) {
        const nx = x / size;

        // 1. Porous pitted calcareous coral limestone
        const coarse = fbm2(nx * 9.0, ny * 9.0, 3);
        const fine = fbm2(nx * 28.0 + 3.1, ny * 28.0 + 7.4, 2);
        const poreRaw = hash2(Math.floor(x * 0.5), Math.floor(y * 0.5));
        const pore = poreRaw > 0.84 ? -62 : 0;
        const lv = clampByte(115 + (coarse - 0.5) * 95 + (fine - 0.5) * 65 + pore);

        // 2. Meandering labyrinthine brain-coral groove ridges
        const wx = fbm2(nx * 5.0 + 1.4, ny * 5.0 + 2.8, 3) * 1.45;
        const wy = fbm2(nx * 5.0 + 8.2, ny * 5.0 + 4.1, 3) * 1.45;
        const ridge = Math.sin((nx * 11.0 + wx) * Math.PI * 2) * Math.cos((ny * 11.0 + wy) * Math.PI * 2);
        const bv = clampByte(128 + ridge * 96 + (fine - 0.5) * 24);

        const idx = (y * size + x) * 4;
        lImg.data[idx] = lv;
        lImg.data[idx + 1] = lv;
        lImg.data[idx + 2] = lv;
        lImg.data[idx + 3] = 255;

        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    lCtx.putImageData(lImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  coralTexCache = {
    limestoneBump: finalizeTexture(limeCanvas, 2, 2, false),
    brainBump: finalizeTexture(brainCanvas, 2, 2, false),
  };
  return coralTexCache;
}

/**
 * 21. Indonesian Alang-Alang / Natural Straw Thatch PBR Set (512x512)
 * Warm sun-bleached straw fibers (#b89b6a, #8e7248, #d4bc8d) with dense directional
 * straw stalks, layered hand-bundled thatch shadow overlaps, high bump relief & dry matte roughness.
 */
export function getThatchStrawTextures(): PBRTextureSet {
  if (thatchStrawCache) return thatchStrawCache;

  const size = getTextureResolution(512);
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const ny = y / size;
      // Layered overlapping thatch shingle bands (6 horizontal courses per tile)
      const coursePhase = (ny * 6.0) % 1.0;
      const courseShadow =
        coursePhase < 0.14 ? 0.62 + (coursePhase / 0.14) * 0.38 : 1.0;
      const courseEdgeRidge = coursePhase < 0.08 ? -42 : 0;

      for (let x = 0; x < size; x++) {
        const nx = x / size;

        // Dense vertical/radial straw stalk bundles with subtle natural drift
        const drift = (fbm2(nx * 6.0, ny * 4.0, 2) - 0.5) * 0.035;
        const sx = nx + drift;
        const fineStalk = fbm2(sx * 165.0, ny * 11.0, 3);
        const coarseBundle = fbm2(sx * 38.0 + 4.2, ny * 6.0 + 1.7, 3);
        const microStrand = hash2(Math.floor(sx * 420), Math.floor(ny * 28));
        const sunBleach = fbm2(nx * 5.0 + 9.1, ny * 5.0 + 2.3, 3);

        // Combine stalk brightness (0 = deep straw shadow crevice, 1 = sunlit golden alang-alang blade)
        const straw = Math.max(
          0,
          Math.min(
            1,
            fineStalk * 0.52 +
              coarseBundle * 0.28 +
              microStrand * 0.14 +
              sunBleach * 0.12 -
              0.04
          )
        );

        // Rich Indonesian straw palette: #8e7248 -> #b89b6a -> #d4bc8d
        const r = (126 + straw * 94) * courseShadow;
        const g = (101 + straw * 88) * courseShadow;
        const b = (63 + straw * 76) * courseShadow;

        // Dry natural matte straw roughness (0.86 - 0.98)
        const rough = 222 + (1.0 - straw) * 28 + (1.0 - courseShadow) * 18;
        // High tactile bump relief along vertical stalks & course overlaps
        const bump =
          78 +
          fineStalk * 118 +
          (microStrand - 0.5) * 52 +
          courseEdgeRidge;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = clampByte(r);
        cImg.data[idx + 1] = clampByte(g);
        cImg.data[idx + 2] = clampByte(b);
        cImg.data[idx + 3] = 255;

        const rv = clampByte(rough);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;

        const bv = clampByte(bump);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  thatchStrawCache = {
    map: finalizeTexture(colorCanvas, 5, 3, true),
    roughnessMap: finalizeTexture(roughCanvas, 5, 3, false),
    bumpMap: finalizeTexture(bumpCanvas, 5, 3, false),
  };
  return thatchStrawCache;
}

/**
 * Convenience tiered accessor that primes active texture resolution/anisotropy
 * ('low': 256px/aniso 1, 'medium': 512px/aniso 2, 'high': 512-1024px/aniso 4).
 */
export function getProceduralTextures(tier?: QualityTier) {
  const resolved = resolveTextureTier(tier);
  return {
    tier: resolved,
    teak: getTeakTextures(resolved),
    concrete: getConcreteTextures(resolved),
    palmBark: getPalmBarkTextures(resolved),
    leaf: getLeafTextures(resolved),
    sand: getSandTextures(),
  };
}
