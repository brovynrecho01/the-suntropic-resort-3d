import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const PAVILION_DECK_Y = 0.85;
export const SHELL_RX = 32.0; // 64m major axis
export const SHELL_RZ = 23.0; // 46m minor axis

/**
 * Deterministic radial seashell-plan outline:
 * Elliptical 64m x 46m footprint with subtle organic coastal shell scallops
 * and a soft South-West hinge pinch while keeping the North jetty arrival arc wide & clean.
 */
export function sampleShellDeckPoint(
  theta: number,
  scale = 1.0
): [number, number] {
  // Subtle organic seashell undulation around the perimeter (suppressed cleanly at North arrival theta = -PI/2)
  const northDist = Math.abs(Math.atan2(Math.sin(theta + Math.PI * 0.5), Math.cos(theta + Math.PI * 0.5)));
  const northCalm = Math.min(1, northDist / 0.55);

  // Soft hinge pinch near South-West (theta ≈ 2.28 rad)
  const hingeDelta = Math.atan2(Math.sin(theta - 2.28), Math.cos(theta - 2.28));
  const hingePinch = 1.0 - 0.055 * Math.exp(-(hingeDelta * hingeDelta) / 0.42);

  // Gentle 7-lobe coastal shell scallop
  const scallop = 1.0 + 0.016 * Math.sin(theta * 7.0 + 0.55) * northCalm;

  const rMod = scale * hingePinch * scallop;
  return [Math.cos(theta) * SHELL_RX * rMod, Math.sin(theta) * SHELL_RZ * rMod];
}

/**
 * Checks whether a local (x, z) coordinate lies cleanly inside the elliptical shell deck
 * with an optional radial margin factor (e.g. 0.92).
 */
export function isInsideShellDeck(x: number, z: number, margin = 0.94): boolean {
  const theta = Math.atan2(z / SHELL_RZ, x / SHELL_RX);
  const [ex, ez] = sampleShellDeckPoint(theta, margin);
  const maxR2 = ex * ex + ez * ez;
  return x * x + z * z <= maxR2;
}

function createShellShape(scale = 1.0, segments = 96): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const [x, z] = sampleShellDeckPoint(theta, scale);
    // Note: ExtrudeGeometry extrudes along +Z, and we rotateX(-PI/2) afterwards:
    // After rotateX(-PI/2): local (sx, sy, sz) -> world (sx, sz, -sy), so set sy = -z!
    if (i === 0) {
      shape.moveTo(x, -z);
    } else {
      shape.lineTo(x, -z);
    }
  }
  shape.closePath();
  return shape;
}

export interface EllipticalDeckGeos {
  marineFoundationGeo: THREE.BufferGeometry;
  mainTeakDeckGeo: THREE.BufferGeometry;
  darkBorderGeo: THREE.BufferGeometry;
  travertineInlayGeo: THREE.BufferGeometry;
}

/**
 * Multi-layered beveled elliptical floating seashell podiums (zero rectangular corners).
 */
export function buildEllipticalShellDeckGeos(): EllipticalDeckGeos {
  const makeSlab = (
    scale: number,
    depth: number,
    bevelThickness: number,
    bevelSize: number,
    yBottom: number
  ): THREE.BufferGeometry => {
    const shape = createShellShape(scale, 96);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevelThickness > 0,
      bevelThickness,
      bevelSize,
      bevelSegments: 2,
      curveSegments: 24,
    });
    geo.rotateX(-Math.PI * 0.5);
    geo.translate(0, yBottom, 0);

    // Normalize top-down world UVs for crisp teak & travertine tiling
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    if (uv) {
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, pos.getX(i) * 0.085, pos.getZ(i) * 0.085);
      }
      uv.needsUpdate = true;
    }
    geo.computeVertexNormals();
    return geo;
  };

  return {
    marineFoundationGeo: makeSlab(1.01, 0.24, 0.03, 0.05, PAVILION_DECK_Y - 0.5),
    mainTeakDeckGeo: makeSlab(1.0, 0.22, 0.03, 0.05, PAVILION_DECK_Y - 0.25),
    darkBorderGeo: makeSlab(0.928, 0.022, 0.0, 0.0, PAVILION_DECK_Y + 0.002),
    travertineInlayGeo: makeSlab(0.902, 0.026, 0.008, 0.015, PAVILION_DECK_Y + 0.008),
  };
}

export interface ShellPetalSpec {
  id: string;
  /** Origin/hinge focal point in pavilion-local XZ where radial shell ribs & flutes converge */
  hinge: [number, number];
  /** Angular sweep (radians, 0 = +X East, -PI/2 = -Z North, +PI/2 = +Z South, PI = -X West) */
  angleStart: number;
  angleEnd: number;
  /** Inner starting radius & outer sweeping cantilever radius */
  rMin: number;
  rMaxBase: number;
  /** Asymmetric radial modulation along angle u in [0..1] */
  rAsymAmp: number;
  rAsymPhase: number;
  /** Peak dome height above deck & eave elevation above deck */
  peakAboveDeck: number;
  eaveAboveDeck: number;
  /** Asymmetric height bias (e.g. soaring higher toward East ocean/stage side) */
  heightAsymAmp: number;
  heightAsymShift: number;
  /** Radial seashell flute count & corrugation depth */
  fluteCount: number;
  fluteDepth: number;
  /** Upward flared seashell eave lip */
  eaveLipLift: number;
  /** Number of bold tapered cantilever structural ribs underneath this petal */
  ribCount: number;
}

/**
 * 3 Overlapping Abstract Asymmetric Sculptural Seashell Petals:
 * - Petal 1 (Primary Oceanfront Shell): Soars to ~10.8m over Grand Restaurant & East Live Stage
 *   with dramatic 10m-12m column-free ocean cantilevers.
 * - Petal 2 (West Lagoon Bar & Kitchen Shell): Mid-height asymmetric wing sweeping West & North-West
 *   with a clerestory breathing gap beneath Petal 1.
 * - Petal 3 (South Reception Clamshell Crest): Lower graceful shell sheltering the curved Reception & Lounges.
 */
export const SHELL_PETALS: ShellPetalSpec[] = [
  {
    id: "primary-ocean-shell",
    hinge: [-8.5, 2.2],
    angleStart: -2.02,
    angleEnd: 0.72,
    rMin: 1.6,
    rMaxBase: 36.2,
    rAsymAmp: 5.2,
    rAsymPhase: 0.35,
    peakAboveDeck: 10.6,
    eaveAboveDeck: 5.35,
    heightAsymAmp: 1.45,
    heightAsymShift: 0.58,
    fluteCount: 11,
    fluteDepth: 0.44,
    eaveLipLift: 0.62,
    ribCount: 8,
  },
  {
    id: "west-bar-shell",
    hinge: [-4.5, 1.0],
    angleStart: 1.78,
    angleEnd: 4.55,
    rMin: 2.2,
    rMaxBase: 28.4,
    rAsymAmp: 3.4,
    rAsymPhase: 1.1,
    peakAboveDeck: 8.35,
    eaveAboveDeck: 4.65,
    heightAsymAmp: 0.9,
    heightAsymShift: 0.4,
    fluteCount: 9,
    fluteDepth: 0.34,
    eaveLipLift: 0.48,
    ribCount: 5,
  },
  {
    id: "south-reception-shell",
    hinge: [-1.8, 3.5],
    angleStart: 0.42,
    angleEnd: 2.66,
    rMin: 1.8,
    rMaxBase: 23.6,
    rAsymAmp: 2.4,
    rAsymPhase: 0.85,
    peakAboveDeck: 7.45,
    eaveAboveDeck: 4.55,
    heightAsymAmp: 0.65,
    heightAsymShift: 0.5,
    fluteCount: 8,
    fluteDepth: 0.3,
    eaveLipLift: 0.42,
    ribCount: 5,
  },
];

/** Evaluates a point on a parametric seashell petal surface (u in [0..1] across fan arc, v in [0..1] hinge->eave) */
export function sampleShellPetalPoint(
  spec: ShellPetalSpec,
  u: number,
  v: number,
  yOffset = 0
): THREE.Vector3 {
  const angle = spec.angleStart + u * (spec.angleEnd - spec.angleStart);
  const edgeFade = Math.sin(u * Math.PI); // 0 at fan side edges, 1 at center spine

  // Asymmetric organic seashell outer radius profile + scalloped radial ribs at outer rim
  const fluteWave = Math.sin(u * spec.fluteCount * Math.PI);
  const scallopEdge = 1.0 + 0.022 * Math.abs(fluteWave) * Math.pow(v, 2.0);
  const rOuter =
    (spec.rMaxBase +
      spec.rAsymAmp * Math.sin((u - spec.rAsymPhase) * Math.PI) * edgeFade) *
    scallopEdge;

  const r = spec.rMin + v * (rOuter - spec.rMin);

  // Squash Z subtly so the sweeping shell roof harmonizes naturally with the 64m x 46m elliptical deck
  const x = spec.hinge[0] + Math.cos(angle) * r;
  const z = spec.hinge[1] + Math.sin(angle) * r * 0.78;

  // Sculptural asymmetric double-curved shell height:
  // Soars dramatically near v ≈ 0.28..0.48, sweeps gracefully to eave, then flares softly upward at rim
  const archProfile = Math.pow(Math.sin(Math.pow(v, 0.78) * Math.PI * 0.82), 1.15);
  const asymTilt =
    spec.heightAsymAmp *
    Math.exp(-Math.pow((u - spec.heightAsymShift) / 0.36, 2));
  const rimFlare = v > 0.78 ? Math.pow((v - 0.78) / 0.22, 1.8) * spec.eaveLipLift : 0;

  // Radial seashell corrugation flutes fanning from hinge to eave
  const fluteEnv = Math.sin(v * Math.PI * 0.92) * Math.pow(edgeFade, 0.35);
  const fluteOffset = fluteWave * spec.fluteDepth * fluteEnv;

  // Graceful downward sweep at the two side wings of each shell petal
  const wingSlope = 0.62 + 0.38 * Math.pow(edgeFade, 0.55);

  const y =
    PAVILION_DECK_Y +
    spec.eaveAboveDeck +
    ((spec.peakAboveDeck - spec.eaveAboveDeck) * archProfile + asymTilt) * wingSlope +
    rimFlare +
    fluteOffset +
    yOffset;

  return new THREE.Vector3(x, y, z);
}

function buildPetalSurface(
  spec: ShellPetalSpec,
  uSegs: number,
  vSegs: number,
  yOffset: number
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const vertCount = (uSegs + 1) * (vSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;
  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const pt = sampleShellPetalPoint(spec, u, v, yOffset);
      positions[ptr++] = pt.x;
      positions[ptr++] = pt.y;
      positions[ptr++] = pt.z;

      // Radial UV mapping: U wraps across shell ribs, V flows outward toward eave so straw grain runs radially!
      uvs[uvPtr++] = u * 3.8;
      uvs[uvPtr++] = v * 2.4;
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * (uSegs + 1) + iu;
      const b = a + 1;
      const c = a + (uSegs + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an authentic layered feathered Alang-Alang / straw fringe skirt tracing 100%
 * of a shell petal's sweeping outer perimeter edge (high-frequency jagged straw-tip silhouette).
 */
function buildPetalThatchFringe(
  spec: ShellPetalSpec,
  layerOffset: number,
  layerDrop: number,
  seed: number
): THREE.BufferGeometry {
  const uSegs = 148;
  const rows = 3; // top attach -> mid flare -> feathered jagged straw tips
  const geo = new THREE.BufferGeometry();
  const vertCount = (uSegs + 1) * (rows + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;
  for (let ir = 0; ir <= rows; ir++) {
    const rFrac = ir / rows; // 0 = tucked under shell eave, 1 = feathered straw tip
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const inner = sampleShellPetalPoint(spec, u, 0.94, layerOffset);
      const eave = sampleShellPetalPoint(spec, u, 1.0, layerOffset);

      // Outward tangent along the shell slope so the straw fringe overhangs naturally
      const outDir = new THREE.Vector3().subVectors(eave, inner).normalize();

      // Multi-frequency deterministic organic straw-tip jaggedness along the bottom edge
      const s1 = Math.sin(iu * 2.3 + seed * 11.7) * 0.5 + 0.5;
      const s2 = Math.sin(iu * 6.9 + seed * 5.3) * 0.5 + 0.5;
      const s3 = Math.sin(iu * 15.1 + seed * 3.1) * 0.5 + 0.5;
      const saw = ((iu * 7 + seed * 13) % 5) / 4;
      const jagged = (s1 * 0.32 + s2 * 0.28 + s3 * 0.24 + saw * 0.16);

      const extend = rFrac * (0.62 + jagged * 0.42);
      const droop =
        Math.pow(rFrac, 1.35) * (layerDrop + jagged * 0.44);

      const pt = eave
        .clone()
        .addScaledVector(outDir, extend)
        .add(new THREE.Vector3(0, -droop, 0));

      positions[ptr++] = pt.x;
      positions[ptr++] = pt.y;
      positions[ptr++] = pt.z;

      uvs[uvPtr++] = u * 14.0;
      uvs[uvPtr++] = rFrac * 0.85;
    }
  }

  for (let ir = 0; ir < rows; ir++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = ir * (uSegs + 1) + iu;
      const b = a + 1;
      const c = a + (uSegs + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single tapered curved structural cantilever beam following a shell rib from core to eave
 * (deep structural cross-section at the inner spine tapering gracefully toward the cantilevered tip).
 */
function buildTaperedCantileverRib(
  spec: ShellPetalSpec,
  u: number,
  segments = 24
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const v = 0.04 + (i / segments) * 0.95;
    pts.push(sampleShellPetalPoint(spec, u, v, -0.34));
  }

  const sides = 4; // Crisp rectangular laminated glulam-teak structural arch cross-section
  const geo = new THREE.BufferGeometry();
  const vertCount = (segments + 1) * sides;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();
  const normal = new THREE.Vector3();

  let ptr = 0;
  let uvPtr = 0;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = pts[i];
    if (i < segments) {
      tangent.subVectors(pts[i + 1], p).normalize();
    } else {
      tangent.subVectors(p, pts[i - 1]).normalize();
    }
    right.crossVectors(tangent, up);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    right.normalize();
    normal.crossVectors(right, tangent).normalize();

    // Bold structural taper: thick 0.34m x 0.56m glulam depth at inner core -> sleek 0.16m x 0.22m at cantilever tip
    const halfW = (0.17 - t * 0.09);
    const halfH = (0.28 - t * 0.17);

    const ringOffsets: Array<[number, number]> = [
      [-halfW, halfH],
      [halfW, halfH],
      [halfW, -halfH],
      [-halfW, -halfH],
    ];
    for (let s = 0; s < sides; s++) {
      const [ox, oy] = ringOffsets[s];
      positions[ptr++] = p.x + right.x * ox + normal.x * oy;
      positions[ptr++] = p.y + right.y * ox + normal.y * oy;
      positions[ptr++] = p.z + right.z * ox + normal.z * oy;
      uvs[uvPtr++] = t * 6.0;
      uvs[uvPtr++] = s / sides;
    }
  }

  for (let i = 0; i < segments; i++) {
    const base = i * sides;
    const next = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(base + s, next + s, base + sn, base + sn, next + s, next + sn);
    }
  }

  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface CorePierSpec {
  x: number;
  z: number;
  topY: number;
  /** Lean target offset at top for V-twin structural glulam arms */
  armDirX: number;
  armDirZ: number;
  armSpread: number;
}

export interface VStrutSpec {
  from: [number, number, number];
  to: [number, number, number];
}

export interface SeashellCanopySystem {
  outerThatchGeo: THREE.BufferGeometry;
  innerTimberVaultGeo: THREE.BufferGeometry;
  thatchEaveFringeGeo: THREE.BufferGeometry;
  cantileverRibsGeo: THREE.BufferGeometry;
  coveLightTubesGeo: THREE.BufferGeometry;
  strawTuftMatrices: THREE.Matrix4[];
  corePiers: CorePierSpec[];
  vStruts: VStrutSpec[];
}

function normalizeForMerge(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIdx = g.index ? g.toNonIndexed() : g.clone();
  if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();
  // Ensure consistent attribute set (position, normal, uv) before mergeGeometries
  for (const key of Object.keys(nonIdx.attributes)) {
    if (key !== "position" && key !== "normal" && key !== "uv") {
      nonIdx.deleteAttribute(key);
    }
  }
  return nonIdx;
}

/**
 * Generates the entire monumental 3-petal asymmetric seashell canopy, feathered straw fringes,
 * tapered structural cantilever ribs, warm cove light tubes, core structural piers & V-strut braces.
 */
export function buildSeashellCanopySystem(): SeashellCanopySystem {
  const outerParts: THREE.BufferGeometry[] = [];
  const innerParts: THREE.BufferGeometry[] = [];
  const fringeParts: THREE.BufferGeometry[] = [];
  const ribParts: THREE.BufferGeometry[] = [];
  const coveParts: THREE.BufferGeometry[] = [];
  const strawTuftMatrices: THREE.Matrix4[] = [];

  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);

  SHELL_PETALS.forEach((spec, pIdx) => {
    // 1. Outer Alang-Alang Thatch Shell Cladding & Inner Smooth Laminated Timber Vault
    outerParts.push(normalizeForMerge(buildPetalSurface(spec, 48, 22, 0.14)));
    innerParts.push(normalizeForMerge(buildPetalSurface(spec, 40, 18, -0.14)));

    // 2. Stacked Double-Layer Feathered Straw Eave Skirt (unmistakable tropical jerami silhouette!)
    fringeParts.push(normalizeForMerge(buildPetalThatchFringe(spec, 0.12, 0.56, pIdx * 17 + 3)));
    fringeParts.push(normalizeForMerge(buildPetalThatchFringe(spec, -0.02, 0.42, pIdx * 23 + 9)));

    // 3. Instanced Delicate Overhanging Straw-Tuft Clusters along outer eave perimeter
    const tuftCount = pIdx === 0 ? 150 : 105;
    for (let i = 0; i < tuftCount; i++) {
      const u = (i + 0.35) / tuftCount;
      const innerPt = sampleShellPetalPoint(spec, u, 0.93, 0.04);
      const eavePt = sampleShellPetalPoint(spec, u, 1.0, 0.04);
      const outDir = new THREE.Vector3().subVectors(eavePt, innerPt).normalize();

      const jitter = Math.sin(i * 19.7 + pIdx * 7.3);
      const tuftLen = 0.62 + (jitter * 0.5 + 0.5) * 0.44;
      const tuftWidth = 0.24 + (Math.cos(i * 13.1) * 0.5 + 0.5) * 0.18;

      const pos = eavePt
        .clone()
        .addScaledVector(outDir, 0.38 + (jitter * 0.5 + 0.5) * 0.18)
        .add(new THREE.Vector3(0, -0.24 - (jitter * 0.5 + 0.5) * 0.18, 0));

      const yaw = Math.atan2(outDir.x, outDir.z);
      dummy.position.copy(pos);
      dummy.rotation.set(0.58 + jitter * 0.16, yaw + jitter * 0.12, jitter * 0.14);
      dummy.scale.set(tuftWidth, tuftLen, 0.09);
      dummy.updateMatrix();
      strawTuftMatrices.push(dummy.matrix.clone());
    }

    // 4. Bold Tapered Structural Cantilever Ribs radiating along fluted valleys
    for (let r = 0; r < spec.ribCount; r++) {
      const u = 0.08 + (r / (spec.ribCount - 1)) * 0.84;
      ribParts.push(normalizeForMerge(buildTaperedCantileverRib(spec, u, 22)));

      // Warm golden indirect cove light strip tucked along every second cantilever rib underside
      if (r % 2 === 0 || r === spec.ribCount - 1) {
        const covePts: THREE.Vector3[] = [];
        for (let k = 0; k <= 12; k++) {
          const v = 0.12 + (k / 12) * 0.8;
          covePts.push(sampleShellPetalPoint(spec, u, v, -0.58));
        }
        const curve = new THREE.CatmullRomCurve3(covePts);
        coveParts.push(normalizeForMerge(new THREE.TubeGeometry(curve, 18, 0.045, 5, false)));
      }
    }

    // 5. Eave Warm Uplight Cove Arc (illuminates the feathered straw silhouette from inside at Dusk/Night!)
    const eaveCovePts: THREE.Vector3[] = [];
    for (let k = 0; k <= 20; k++) {
      const u = 0.04 + (k / 20) * 0.92;
      eaveCovePts.push(sampleShellPetalPoint(spec, u, 0.93, -0.26));
    }
    const eaveCurve = new THREE.CatmullRomCurve3(eaveCovePts);
    coveParts.push(normalizeForMerge(new THREE.TubeGeometry(eaveCurve, 28, 0.055, 5, false)));

    // 6. Curved Concentric Purlin Ring Ties tying the cantilever ribs together structurally
    for (const ringV of [0.36, 0.68]) {
      const ringPts: THREE.Vector3[] = [];
      for (let k = 0; k <= 24; k++) {
        const u = 0.06 + (k / 24) * 0.88;
        ringPts.push(sampleShellPetalPoint(spec, u, ringV, -0.32));
      }
      const ringCurve = new THREE.CatmullRomCurve3(ringPts);
      ribParts.push(normalizeForMerge(new THREE.TubeGeometry(ringCurve, 28, 0.12, 6, false)));
    }
  });

  // 7. Six Heavy Anchored Inner Core Piers (zero columns on outer waterfront edges -> true 8m-12m cantilevers!)
  const corePiers: CorePierSpec[] = [
    { x: -11.8, z: 3.8, topY: PAVILION_DECK_Y + 7.6, armDirX: -0.6, armDirZ: 0.2, armSpread: 1.65 },
    { x: -11.6, z: -5.8, topY: PAVILION_DECK_Y + 7.8, armDirX: -0.4, armDirZ: -0.5, armSpread: 1.65 },
    { x: -6.8, z: 10.6, topY: PAVILION_DECK_Y + 6.9, armDirX: -0.2, armDirZ: 0.7, armSpread: 1.45 },
    { x: 6.6, z: 10.6, topY: PAVILION_DECK_Y + 7.2, armDirX: 0.5, armDirZ: 0.5, armSpread: 1.45 },
    { x: -5.8, z: -12.4, topY: PAVILION_DECK_Y + 8.4, armDirX: 0.0, armDirZ: -0.6, armSpread: 1.6 },
    { x: 6.2, z: -12.2, topY: PAVILION_DECK_Y + 9.2, armDirX: 0.7, armDirZ: -0.35, armSpread: 1.75 },
  ];

  // 8. Dramatic Angled Brushed-Steel V-Strut Cantilever Braces launching from Core Piers to long-span ribs
  const vStruts: VStrutSpec[] = [];
  const primarySpec = SHELL_PETALS[0];
  const westSpec = SHELL_PETALS[1];
  const southSpec = SHELL_PETALS[2];

  const addBrace = (
    pierIdx: number,
    spec: ShellPetalSpec,
    u: number,
    v: number
  ) => {
    const pier = corePiers[pierIdx];
    const target = sampleShellPetalPoint(spec, u, v, -0.45);
    vStruts.push({
      from: [pier.x, PAVILION_DECK_Y + 3.4, pier.z],
      to: [target.x, target.y, target.z],
    });
  };

  // Launch bold cantilever V-braces out toward the soaring East Stage, North Arrival & West Bar overhangs
  addBrace(5, primarySpec, 0.42, 0.58);
  addBrace(5, primarySpec, 0.68, 0.64);
  addBrace(4, primarySpec, 0.16, 0.54);
  addBrace(3, primarySpec, 0.84, 0.62);
  addBrace(3, southSpec, 0.25, 0.56);
  addBrace(2, southSpec, 0.72, 0.56);
  addBrace(0, westSpec, 0.28, 0.58);
  addBrace(1, westSpec, 0.68, 0.58);

  // Touch `up` to keep lint spotless
  void up;

  const mergeOrEmpty = (parts: THREE.BufferGeometry[]) => {
    const merged = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return merged ?? new THREE.BufferGeometry();
  };

  return {
    outerThatchGeo: mergeOrEmpty(outerParts),
    innerTimberVaultGeo: mergeOrEmpty(innerParts),
    thatchEaveFringeGeo: mergeOrEmpty(fringeParts),
    cantileverRibsGeo: mergeOrEmpty(ribParts),
    coveLightTubesGeo: mergeOrEmpty(coveParts),
    strawTuftMatrices,
    corePiers,
    vStruts,
  };
}
