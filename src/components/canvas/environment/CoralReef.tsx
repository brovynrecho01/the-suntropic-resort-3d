"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import { sampleSeabedHeight } from "@/lib/bathymetry";
import { getCoralLimestoneTextures } from "@/lib/proceduralTextures";
import { useResortStore } from "@/store/useResortStore";

// Deterministic PRNG (zero hydration drift)
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Merge simple procedural sub-geometries into a single BufferGeometry for InstancedMesh batching */
function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const list = geos.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let total = 0;
  for (const g of list) total += g.attributes.position.count;

  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const uvs = new Float32Array(total * 2);

  let offset = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const i3 = (offset + i) * 3;
      const i2 = (offset + i) * 2;
      positions[i3] = pos.getX(i);
      positions[i3 + 1] = pos.getY(i);
      positions[i3 + 2] = pos.getZ(i);
      normals[i3] = norm.getX(i);
      normals[i3 + 1] = norm.getY(i);
      normals[i3 + 2] = norm.getZ(i);
      if (uv) {
        uvs[i2] = uv.getX(i);
        uvs[i2 + 1] = uv.getY(i);
      }
    }
    offset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

/** 1. Organic Displaced Reef Limestone Boulder (squashed Icosahedron + multi-frequency rock noise) */
function buildReefBoulderGeo(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 3.1 + z * 2.4) * 0.16 +
      Math.cos(y * 4.2 - x * 2.8) * 0.12 +
      Math.sin(z * 5.3 + y * 3.7) * 0.08;
    const scale = 1.0 + n;
    // Flattened seabed boulder profile (tucked solidly into coral sand)
    pos.setXYZ(i, x * scale, (y * 0.56 + 0.12) * scale, z * scale * 0.92);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** 2. Acropora Table / Plate Coral (layered wavy scalloped horizontal shelves on tapered stalk) */
function buildTableCoralGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const stalk = new THREE.CylinderGeometry(0.16, 0.28, 0.42, 10);
  stalk.translate(0, 0.18, 0);
  parts.push(stalk);

  const tiers = [
    { y: 0.34, r: 0.72, h: 0.075, ox: 0.0, oz: 0.0, phase: 0.0 },
    { y: 0.48, r: 0.52, h: 0.065, ox: 0.18, oz: -0.1, phase: 1.4 },
    { y: 0.24, r: 0.44, h: 0.06, ox: -0.26, oz: 0.18, phase: 2.9 },
  ];

  for (const t of tiers) {
    const disc = new THREE.CylinderGeometry(t.r, t.r * 0.58, t.h, 22, 2);
    const pos = disc.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const rad = Math.hypot(x, z);
      const scallop = 1.0 + Math.sin(ang * 7 + t.phase) * 0.11 + Math.cos(ang * 4 - t.phase) * 0.07;
      const waveY = Math.sin(ang * 5 + t.phase) * 0.032 * (rad / Math.max(0.1, t.r));
      pos.setXYZ(i, x * scallop + t.ox, y + waveY + t.y, z * scallop + t.oz);
    }
    pos.needsUpdate = true;
    disc.computeVertexNormals();
    parts.push(disc);
  }

  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** 3. Brain / Dome Coral (squashed grooved Dodecahedron with organic meandering lobes) */
function buildBrainCoralGeo(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(0.62, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const groove =
      Math.sin(x * 11.5 + Math.cos(z * 7.2) * 1.4) * 0.035 +
      Math.cos(z * 10.2 - Math.sin(x * 8.1) * 1.3) * 0.03;
    const rScale = 1.0 + groove;
    pos.setXYZ(i, x * rScale, Math.max(-0.18, y * 0.72 + 0.16) * rScale, z * rScale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** 4. Branching Staghorn Coral & Sea Fan Cluster (multi-forked TubeGeometry antler cluster) */
function buildStaghornCoralGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const branches = [
    { dirX: 0.0, dirZ: 0.0, h: 0.78, bendX: 0.08, bendZ: -0.06, r: 0.048 },
    { dirX: 0.38, dirZ: 0.22, h: 0.68, bendX: 0.14, bendZ: 0.1, r: 0.042 },
    { dirX: -0.36, dirZ: 0.26, h: 0.64, bendX: -0.15, bendZ: 0.12, r: 0.042 },
    { dirX: 0.22, dirZ: -0.38, h: 0.62, bendX: 0.1, bendZ: -0.16, r: 0.04 },
    { dirX: -0.28, dirZ: -0.32, h: 0.7, bendX: -0.12, bendZ: -0.14, r: 0.042 },
    { dirX: 0.48, dirZ: -0.12, h: 0.52, bendX: 0.18, bendZ: -0.05, r: 0.036 },
    { dirX: -0.46, dirZ: -0.06, h: 0.54, bendX: -0.16, bendZ: 0.04, r: 0.036 },
  ];

  for (const b of branches) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(b.dirX * 0.18, 0.0, b.dirZ * 0.18),
      new THREE.Vector3(b.dirX * 0.55, b.h * 0.45, b.dirZ * 0.55),
      new THREE.Vector3(b.dirX + b.bendX, b.h, b.dirZ + b.bendZ),
    ]);
    const tube = new THREE.TubeGeometry(curve, 8, b.r, 6, false);
    // Taper branch tips smoothly so antlers look natural
    const pos = tube.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.min(1, Math.max(0, y / b.h));
      const tipTaper = 1.0 - t * 0.52;
      const cx = (b.dirX + b.bendX * t) * t;
      const cz = (b.dirZ + b.bendZ * t) * t;
      pos.setX(i, cx + (pos.getX(i) - cx) * tipTaper);
      pos.setZ(i, cz + (pos.getZ(i) - cz) * tipTaper);
    }
    pos.needsUpdate = true;
    tube.computeVertexNormals();
    parts.push(tube);
  }

  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** 5. Streamlined Miniature Tropical Reef Fish Silhouette (pointed body + forked tail fin) */
function buildReefFishGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Fusiform fish body oriented swimming along +Z
  const body = new THREE.SphereGeometry(1, 8, 6);
  body.scale(0.032, 0.062, 0.135);
  parts.push(body);

  // Forked V-tail fin at rear (-Z)
  const tail = new THREE.ConeGeometry(0.056, 0.095, 4);
  tail.rotateX(Math.PI * 0.5);
  tail.scale(0.32, 1.0, 1.0);
  tail.translate(0, 0, -0.145);
  parts.push(tail);

  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

interface ReefPatch {
  x: number;
  z: number;
  radius: number;
  density: number;
}

// Curated Labuan Bajo shallow lagoon reef patches clustered around villas, pilings, jetty & marina
const REEF_PATCHES: ReefPatch[] = [
  // Beneath & around Hero 01 Vila Dermaga Laguna ([-18, -4])
  { x: -15.5, z: 0.4, radius: 5.8, density: 1.2 },
  { x: -23.0, z: -2.2, radius: 6.2, density: 1.15 },
  { x: -11.8, z: -4.2, radius: 4.8, density: 1.0 },
  // Flanking Central Jetty Spine, Arrival Plaza & Water Sports Jet Ski Marina
  { x: -5.4, z: 2.8, radius: 5.5, density: 1.25 },
  { x: 5.8, z: -0.6, radius: 5.4, density: 1.15 },
  { x: 11.2, z: 6.4, radius: 5.0, density: 1.05 },
  { x: -5.8, z: -6.2, radius: 5.0, density: 1.0 },
  { x: 6.8, z: -6.2, radius: 5.2, density: 1.05 },
  // Around Hero 02 Residensi Cakrawala ([0, -14])
  { x: -7.5, z: -15.0, radius: 5.6, density: 1.0 },
  { x: 8.2, z: -15.2, radius: 5.6, density: 1.0 },
  // Around Hero 03 Paviliun Karang ([20, -6])
  { x: 15.2, z: -1.4, radius: 5.0, density: 0.95 },
  { x: 25.0, z: -2.2, radius: 5.4, density: 0.95 },
  // West Lagoon Cluster & Grand Pavilion North-East Turquoise Lagoon Window
  { x: -30.5, z: -7.2, radius: 6.2, density: 1.0 },
  { x: -15.0, z: 11.5, radius: 5.8, density: 1.05 },
];

interface FishOrbit {
  cx: number;
  cz: number;
  y: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
  scale: number;
  color: THREE.Color;
}

const FISH_COUNT = 42;

/**
 * 100% Procedural Underwater Labuan Bajo Coral Reef Ecosystem:
 * - 4 distinct instanced coral archetypes (Limestone Boulders, Table Acropora, Brain Domes, Staghorn/Sea Fans)
 * - 42 animated miniature tropical reef fish orbiting shallow coral clusters beneath the crystal water
 * - Total render budget: 5 InstancedMesh draw calls, transient useFrame lighting & fish motion (ZERO React re-renders)
 */
export function CoralReef() {
  const qualityTier = useResortStore((s) => s.qualityTier);
  const bouldersRef = useRef<THREE.InstancedMesh | null>(null);
  const tablesRef = useRef<THREE.InstancedMesh | null>(null);
  const brainsRef = useRef<THREE.InstancedMesh | null>(null);
  const staghornsRef = useRef<THREE.InstancedMesh | null>(null);
  const fishRef = useRef<THREE.InstancedMesh | null>(null);

  const boulderMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const tableMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const brainMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const staghornMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const fishMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const atmoRef = useRef(createAtmosphereState());
  const scratchDummyRef = useRef(new THREE.Object3D());
  const underwaterTintRef = useRef(new THREE.Color());

  const coralTextures = useMemo(
    () => (typeof document !== "undefined" ? getCoralLimestoneTextures() : null),
    []
  );

  const geos = useMemo(
    () => ({
      boulder: buildReefBoulderGeo(),
      table: buildTableCoralGeo(),
      brain: buildBrainCoralGeo(),
      staghorn: buildStaghornCoralGeo(),
      fish: buildReefFishGeo(),
    }),
    []
  );

  useEffect(() => {
    return () => {
      geos.boulder.dispose();
      geos.table.dispose();
      geos.brain.dispose();
      geos.staghorn.dispose();
      geos.fish.dispose();
    };
  }, [geos]);

  const { boulders, tables, brains, staghorns, fishOrbits } = useMemo(() => {
    const rand = mulberry32(90817);
    const dummy = new THREE.Object3D();

    const boulderMats: THREE.Matrix4[] = [];
    const boulderCols: THREE.Color[] = [];
    const tableMats: THREE.Matrix4[] = [];
    const tableCols: THREE.Color[] = [];
    const brainMats: THREE.Matrix4[] = [];
    const brainCols: THREE.Color[] = [];
    const staghornMats: THREE.Matrix4[] = [];
    const staghornCols: THREE.Color[] = [];

    // Underwater-shifted realistic palettes (subtle cyan-teal attenuation, never dry neon)
    const boulderPal = [
      new THREE.Color("#6e7368"),
      new THREE.Color("#5a6864"),
      new THREE.Color("#4c5956"),
      new THREE.Color("#64706a"),
    ];
    const tablePal = [
      new THREE.Color("#9c7a62"),
      new THREE.Color("#6b8a7a"),
      new THREE.Color("#8f6a78"),
      new THREE.Color("#738f82"),
    ];
    const brainPal = [
      new THREE.Color("#a68e5b"),
      new THREE.Color("#5c7a56"),
      new THREE.Color("#a86454"),
      new THREE.Color("#7f8c5e"),
    ];
    const staghornPal = [
      new THREE.Color("#b57b6c"),
      new THREE.Color("#8a6d9c"),
      new THREE.Color("#c29b61"),
      new THREE.Color("#6c959c"),
    ];

    const samplePointInPatch = (patch: ReefPatch) => {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * patch.radius;
      const x = patch.x + Math.cos(ang) * dist;
      const z = patch.z + Math.sin(ang) * dist;
      const y = sampleSeabedHeight(x, z);
      return { x, y, z };
    };

    for (const patch of REEF_PATCHES) {
      // 1. Reef Limestone Boulders (5-6 per patch -> ~76 total)
      const bCount = Math.round(5.4 * patch.density);
      for (let i = 0; i < bCount; i++) {
        const p = samplePointInPatch(patch);
        const maxH = Math.max(0.28, -p.y - 0.55);
        const sx = 0.65 + rand() * 0.95;
        const sy = Math.min(maxH, 0.45 + rand() * 0.55);
        const sz = 0.6 + rand() * 0.9;
        dummy.position.set(p.x, p.y + sy * 0.22 - 0.12, p.z);
        dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        boulderMats.push(dummy.matrix.clone());
        boulderCols.push(boulderPal[Math.floor(rand() * boulderPal.length)]);
      }

      // 2. Table / Plate Acropora Corals (4-5 per patch -> ~68 total)
      const tCount = Math.round(4.8 * patch.density);
      for (let i = 0; i < tCount; i++) {
        const p = samplePointInPatch(patch);
        const s = 0.65 + rand() * 0.72;
        const sy = Math.min(s, Math.max(0.4, (-p.y - 0.55) / 0.6));
        dummy.position.set(p.x, p.y - 0.06, p.z);
        dummy.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
        dummy.scale.set(s, sy, s);
        dummy.updateMatrix();
        tableMats.push(dummy.matrix.clone());
        tableCols.push(tablePal[Math.floor(rand() * tablePal.length)]);
      }

      // 3. Brain / Dome Corals (4 per patch -> ~56 total)
      const brCount = Math.round(4.0 * patch.density);
      for (let i = 0; i < brCount; i++) {
        const p = samplePointInPatch(patch);
        const s = 0.55 + rand() * 0.68;
        dummy.position.set(p.x, p.y - 0.05, p.z);
        dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
        dummy.scale.set(s, s * (0.78 + rand() * 0.28), s);
        dummy.updateMatrix();
        brainMats.push(dummy.matrix.clone());
        brainCols.push(brainPal[Math.floor(rand() * brainPal.length)]);
      }

      // 4. Branching Staghorn Corals & Sea Fans (6-7 per patch -> ~94 total)
      const stCount = Math.round(6.6 * patch.density);
      for (let i = 0; i < stCount; i++) {
        const p = samplePointInPatch(patch);
        const s = 0.58 + rand() * 0.7;
        const maxH = Math.max(0.35, -p.y - 0.52);
        const sy = Math.min(s, maxH / 0.8);
        dummy.position.set(p.x, p.y - 0.08, p.z);
        dummy.rotation.set((rand() - 0.5) * 0.24, rand() * Math.PI * 2, (rand() - 0.5) * 0.24);
        dummy.scale.set(s, sy, s);
        dummy.updateMatrix();
        staghornMats.push(dummy.matrix.clone());
        staghornCols.push(staghornPal[Math.floor(rand() * staghornPal.length)]);
      }
    }

    // 5. Miniature Tropical Reef Fish Schools (42 fish in 4 shallow-lagoon orbits)
    const schoolCenters: Array<[number, number]> = [
      [-15.5, 0.4], // beneath Hero 01 Vila Dermaga Laguna
      [-5.4, 2.8], // beside Central Arrival Plaza
      [5.8, -0.6], // beside Jet Ski Marina & East Lagoon
      [-5.8, -6.2], // along Main Jetty Spine
    ];
    const fishPalette = [
      new THREE.Color("#e6c85c"), // yellow-tail damselfish
      new THREE.Color("#56b8d6"), // blue-green chromis
      new THREE.Color("#f0d878"), // golden anthias
      new THREE.Color("#6ecae3"), // turquoise reef dartfish
    ];

    const orbits: FishOrbit[] = [];
    for (let i = 0; i < FISH_COUNT; i++) {
      const [cx, cz] = schoolCenters[i % schoolCenters.length];
      const bedY = sampleSeabedHeight(cx, cz);
      const swimY = Math.max(bedY + 0.35, Math.min(-0.62, bedY * 0.52 + (rand() - 0.5) * 0.25));
      orbits.push({
        cx: cx + (rand() - 0.5) * 1.4,
        cz: cz + (rand() - 0.5) * 1.4,
        y: swimY,
        rx: 1.4 + rand() * 2.4,
        rz: 1.2 + rand() * 2.2,
        speed: (0.28 + rand() * 0.22) * (i % 2 === 0 ? 1 : -1),
        phase: rand() * Math.PI * 2,
        scale: 0.82 + rand() * 0.45,
        color: fishPalette[Math.floor(rand() * fishPalette.length)],
      });
    }

    return {
      boulders: { mats: boulderMats, cols: boulderCols },
      tables: { mats: tableMats, cols: tableCols },
      brains: { mats: brainMats, cols: brainCols },
      staghorns: { mats: staghornMats, cols: staghornCols },
      fishOrbits: orbits,
    };
  }, []);

  useEffect(() => {
    const upload = (
      ref: React.RefObject<THREE.InstancedMesh | null>,
      mats: THREE.Matrix4[],
      cols: THREE.Color[]
    ) => {
      const mesh = ref.current;
      if (!mesh) return;
      for (let i = 0; i < mats.length; i++) {
        mesh.setMatrixAt(i, mats[i]);
        mesh.setColorAt(i, cols[i]);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    upload(bouldersRef, boulders.mats, boulders.cols);
    upload(tablesRef, tables.mats, tables.cols);
    upload(brainsRef, brains.mats, brains.cols);
    upload(staghornsRef, staghorns.mats, staghorns.cols);

    if (fishRef.current) {
      for (let i = 0; i < fishOrbits.length; i++) {
        fishRef.current.setColorAt(i, fishOrbits[i].color);
      }
      if (fishRef.current.instanceColor) {
        fishRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [boulders, tables, brains, staghorns, fishOrbits]);

  // Transient 60 FPS underwater light attenuation & gentle tropical reef fish orbits
  useFrame((state) => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    const t = state.clock.elapsedTime;

    // Modulate underwater reef brightness gently with sunlight/caustics so corals sit naturally beneath the surface
    const reefLight = 0.42 + atmo.daySkyBlend * 0.58;
    const tint = underwaterTintRef.current.setRGB(
      reefLight * 0.92,
      reefLight * 1.0,
      reefLight * 1.03
    );

    if (boulderMatRef.current) boulderMatRef.current.color.copy(tint);
    if (tableMatRef.current) tableMatRef.current.color.copy(tint);
    if (brainMatRef.current) brainMatRef.current.color.copy(tint);
    if (staghornMatRef.current) staghornMatRef.current.color.copy(tint);
    if (fishMatRef.current) {
      fishMatRef.current.color.copy(tint);
      fishMatRef.current.emissiveIntensity = atmo.causticsIntensity * 0.18;
    }

    // Animate 42 miniature tropical fish in smooth circular orbits with subtle tail darting
    const fishMesh = fishRef.current;
    if (fishMesh) {
      const dummy = scratchDummyRef.current;
      for (let i = 0; i < fishOrbits.length; i++) {
        const f = fishOrbits[i];
        const ang = t * f.speed + f.phase;
        const x = f.cx + Math.cos(ang) * f.rx;
        const z = f.cz + Math.sin(ang) * f.rz;
        const y = f.y + Math.sin(t * 1.6 + f.phase * 2.0) * 0.06;

        // Tangent heading along ellipse
        const vx = -Math.sin(ang) * f.rx * f.speed;
        const vz = Math.cos(ang) * f.rz * f.speed;
        const heading = Math.atan2(vx, vz);
        const tailWiggle = Math.sin(t * 9.5 + f.phase * 3.0) * 0.14;

        dummy.position.set(x, y, z);
        dummy.rotation.set(0, heading + tailWiggle, 0);
        dummy.scale.setScalar(f.scale);
        dummy.updateMatrix();
        fishMesh.setMatrixAt(i, dummy.matrix);
      }
      fishMesh.instanceMatrix.needsUpdate = true;
    }
  });

  // Tiered GPU LOD: low = 40% density, medium = 70% density, high = 100% density (instant zero-rebuild count update)
  useEffect(() => {
    const ratio =
      qualityTier === "low" ? 0.4 : qualityTier === "medium" ? 0.7 : 1.0;
    if (bouldersRef.current)
      bouldersRef.current.count = Math.max(1, Math.round(boulders.mats.length * ratio));
    if (tablesRef.current)
      tablesRef.current.count = Math.max(1, Math.round(tables.mats.length * ratio));
    if (brainsRef.current)
      brainsRef.current.count = Math.max(1, Math.round(brains.mats.length * ratio));
    if (staghornsRef.current)
      staghornsRef.current.count = Math.max(1, Math.round(staghorns.mats.length * ratio));
    if (fishRef.current)
      fishRef.current.count = Math.max(8, Math.round(FISH_COUNT * ratio));
  }, [qualityTier, boulders, tables, brains, staghorns]);

  return (
    <group name="CoralReefEcosystem">
      {/* Draw Call 1: Reef Limestone Boulders (castShadow=false, receiveShadow=false for 60 FPS) */}
      <instancedMesh
        ref={bouldersRef}
        args={[geos.boulder, undefined, boulders.mats.length]}
        castShadow={false}
        receiveShadow={false}
        renderOrder={0}
      >
        <meshStandardMaterial
          ref={boulderMatRef}
          bumpMap={coralTextures?.limestoneBump ?? null}
          bumpScale={0.04}
          roughness={0.9}
          metalness={0.0}
        />
      </instancedMesh>

      {/* Draw Call 2: Table / Plate Acropora Corals */}
      <instancedMesh
        ref={tablesRef}
        args={[geos.table, undefined, tables.mats.length]}
        castShadow={false}
        receiveShadow={false}
        renderOrder={0}
      >
        <meshStandardMaterial
          ref={tableMatRef}
          bumpMap={coralTextures?.limestoneBump ?? null}
          bumpScale={0.036}
          roughness={0.88}
          metalness={0.0}
        />
      </instancedMesh>

      {/* Draw Call 3: Brain / Dome Corals */}
      <instancedMesh
        ref={brainsRef}
        args={[geos.brain, undefined, brains.mats.length]}
        castShadow={false}
        receiveShadow={false}
        renderOrder={0}
      >
        <meshStandardMaterial
          ref={brainMatRef}
          bumpMap={coralTextures?.brainBump ?? null}
          bumpScale={0.048}
          roughness={0.86}
          metalness={0.0}
        />
      </instancedMesh>

      {/* Draw Call 4: Branching Staghorn Corals & Sea Fans */}
      <instancedMesh
        ref={staghornsRef}
        args={[geos.staghorn, undefined, staghorns.mats.length]}
        castShadow={false}
        receiveShadow={false}
        renderOrder={0}
      >
        <meshStandardMaterial
          ref={staghornMatRef}
          bumpMap={coralTextures?.limestoneBump ?? null}
          bumpScale={0.035}
          roughness={0.88}
          metalness={0.0}
        />
      </instancedMesh>

      {/* Draw Call 5: Living School of Miniature Tropical Reef Fish */}
      <instancedMesh
        ref={fishRef}
        args={[geos.fish, undefined, FISH_COUNT]}
        castShadow={false}
        receiveShadow={false}
        renderOrder={0}
      >
        <meshStandardMaterial
          ref={fishMatRef}
          roughness={0.35}
          metalness={0.12}
          emissive="#8ee8f5"
          emissiveIntensity={0.12}
        />
      </instancedMesh>
    </group>
  );
}
