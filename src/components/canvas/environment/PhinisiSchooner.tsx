"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import {
  getHullPlankTextures,
  getNaturalTeakRichTextures,
  getSailclothTextures,
  getTeakTextures,
} from "@/lib/proceduralTextures";
import { useResortStore } from "@/store/useResortStore";

export interface PhinisiSchoonerProps {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  phase?: number;
}

/**
 * Evaluates the half-beam, keel depth, and sheer height of a 22m Indonesian Phinisi hull
 * at normalized station u (0 = stern at x=-10.8, 1 = raked prow at x=+11.2).
 */
function sampleHullStation(u: number) {
  const x = -10.8 + u * 22.0;

  // Classic double-ended Sulawesi Phinisi beam envelope (max half-beam = 2.6m)
  let halfBeam: number;
  if (u < 0.24) {
    // Graceful rounded counter stern
    const k = Math.max(0, Math.min(1, u / 0.24));
    halfBeam = 2.6 * Math.pow(Math.max(0, Math.sin(k * Math.PI * 0.5)), 0.72);
  } else if (u < 0.58) {
    // Full midships body
    halfBeam = 2.6;
  } else {
    // Sleek sharp raked prow taper (clamp k to [0, 1] and cos >= 0 to prevent IEEE-754 pow(neg, 0.92) NaN)
    const k = Math.max(0, Math.min(1, (u - 0.58) / 0.42));
    halfBeam = 2.6 * Math.pow(Math.max(0, Math.cos(k * Math.PI * 0.5)), 0.92);
  }
  halfBeam = Math.max(0.03, halfBeam);

  // Elegant sheer curve: low amidships (+1.48m), sweeping up at stern (+1.95m) and high bow (+2.58m)
  const midDip = Math.pow((u - 0.46) * 2.0, 2);
  const bowLift = Math.pow(Math.max(0, u - 0.52) / 0.48, 2.2) * 0.85;
  const sternLift = Math.pow(Math.max(0, 0.38 - u) / 0.38, 2.0) * 0.32;
  const sheerY = 1.48 + midDip * 0.28 + bowLift + sternLift;

  // Keel line rises gracefully at bow forefoot and stern skeg
  const keelY =
    -1.08 +
    Math.pow(Math.max(0, u - 0.72) / 0.28, 2.0) * 1.45 +
    Math.pow(Math.max(0, 0.2 - u) / 0.2, 2.0) * 0.95;

  return { x, halfBeam, sheerY, keelY };
}

/**
 * Builds a watertight lofted half-band of the tapered wooden hull (port & starboard)
 * between normalized vertical profile parameters vStart and vEnd (0 = keel, 0.5 = waterline, 1 = gunwale).
 */
function buildLoftedHullBand(vStart: number, vEnd: number): THREE.BufferGeometry {
  const uSegs = 28;
  const vSegs = 8;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (const side of [-1, 1]) {
    const baseOffset = positions.length / 3;

    for (let i = 0; i <= uSegs; i++) {
      const u = i / uSegs;
      const st = sampleHullStation(u);

      for (let j = 0; j <= vSegs; j++) {
        const kv = j / vSegs;
        const v = vStart + (vEnd - vStart) * kv; // 0 keel -> 1 gunwale

        // Cross-section flare: sharp V at keel -> curved bilge -> subtle outward flare at bulwarks
        const widthProfile = Math.pow(v, 0.55) * (0.94 + v * 0.1);
        const y = st.keelY + (st.sheerY - st.keelY) * v;
        const z = side * st.halfBeam * widthProfile;

        // Subtle forward rake on upper bow stem
        const bowRakeX = u > 0.82 ? ((u - 0.82) / 0.18) * v * 0.72 : 0;

        positions.push(st.x + bowRakeX, y, z);
        uvs.push(u, kv);
      }
    }

    const stride = vSegs + 1;
    for (let i = 0; i < uSegs; i++) {
      for (let j = 0; j < vSegs; j++) {
        const a = baseOffset + i * stride + j;
        const b = baseOffset + (i + 1) * stride + j;
        const c = baseOffset + (i + 1) * stride + (j + 1);
        const d = baseOffset + i * stride + (j + 1);
        if (side === 1) {
          indices.push(a, b, d, b, c, d);
        } else {
          indices.push(a, d, b, b, d, c);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the fitted teak main deck surface spanning cleanly inside the hull bulwarks.
 */
function buildMainDeckGeometry(): THREE.BufferGeometry {
  const uSegs = 26;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    const st = sampleHullStation(u);
    const deckY = st.sheerY - 0.24;
    const w = st.halfBeam * 0.96;

    positions.push(st.x, deckY, -w);
    uvs.push(u * 4, 0);
    positions.push(st.x, deckY, w);
    uvs.push(u * 4, 1);
  }

  for (let i = 0; i < uSegs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a subdivided 12x12 billowing quadrilateral or triangular canvas sail
 * with parabolic wind-belly curvature: sin(u * PI) * sin(v * PI) * bellyDepth.
 */
function buildBillowingSailGeometry(
  pBottomFront: THREE.Vector3,
  pBottomBack: THREE.Vector3,
  pTopBack: THREE.Vector3,
  pTopFront: THREE.Vector3,
  bellyDepth: number
): THREE.BufferGeometry {
  const segs = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const bottom = new THREE.Vector3();
  const top = new THREE.Vector3();
  const pt = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    for (let j = 0; j <= segs; j++) {
      const v = j / segs;

      bottom.lerpVectors(pBottomFront, pBottomBack, u);
      top.lerpVectors(pTopFront, pTopBack, u);
      pt.lerpVectors(bottom, top, v);

      // Smooth parabolic wind-belly bulging out to starboard (+Z)
      const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * bellyDepth;
      pt.z += belly;

      positions.push(pt.x, pt.y, pt.z);
      uvs.push(u, v);
    }
  }

  const stride = segs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds thin taut rigging stays/shrouds as a merged set of TubeGeometry cylinders.
 */
function buildRiggingStay(a: [number, number, number], b: [number, number, number], radius = 0.022): THREE.TubeGeometry {
  const curve = new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b));
  return new THREE.TubeGeometry(curve, 2, radius, 5, false);
}

/**
 * Architecturally Accurate Procedural Indonesian Phinisi Schooner (Labuan Bajo / Pindito proportions):
 * - Lofted 22m two-tone wooden hull (deep anti-fouling maroon waterline + marine-white planked freeboard)
 * - Brass-rimmed portholes, bow anchor, slanted boarding ladder & 6.4m overhanging bowsprit
 * - 2-tier dark teak cabin deckhouse (Night warm window glow) + upper sundeck + instanced white maritime railings
 * - Twin tall white masts with cross-trees, booms, gaffs, standing rigging & 6 billowing cream canvas sails
 * - Gentle wave pitch/roll bobbing & Night masthead lanterns synced transiently inside useFrame
 */
export function PhinisiSchooner({
  position,
  rotationY = 0,
  scale = 1.0,
  phase = 0,
}: PhinisiSchoonerProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const railingsRef = useRef<THREE.InstancedMesh | null>(null);
  const portholeRimsRef = useRef<THREE.InstancedMesh | null>(null);
  const portholeGlassRef = useRef<THREE.InstancedMesh | null>(null);

  const cabinWindowMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const atmoRef = useRef(createAtmosphereState());

  const lanternMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#fff2d6",
        emissive: new THREE.Color("#ffae47"),
        emissiveIntensity: 0,
        toneMapped: false,
      }),
    []
  );

  const hullPlanks = useMemo(
    () => (typeof document !== "undefined" ? getHullPlankTextures() : null),
    []
  );
  const sailcloth = useMemo(
    () => (typeof document !== "undefined" ? getSailclothTextures() : null),
    []
  );
  const teak = useMemo(
    () => (typeof document !== "undefined" ? getTeakTextures() : null),
    []
  );
  const richTeak = useMemo(
    () => (typeof document !== "undefined" ? getNaturalTeakRichTextures() : null),
    []
  );

  // 1. Lofted hull bands, main deck, 6 curved billowing sails, and taut rigging stays
  const geometries = useMemo(() => {
    const lowerHull = buildLoftedHullBand(0.0, 0.5);
    const upperHull = buildLoftedHullBand(0.49, 1.0);
    const mainDeck = buildMainDeckGeometry();

    // 6 Billowing Gaff-Rigged Sails (tiny 0.06m headboard width on triangular tips prevents degenerate zero-area normals)
    const outerJib = buildBillowingSailGeometry(
      new THREE.Vector3(16.9, 4.75, 0),
      new THREE.Vector3(10.9, 3.05, 0),
      new THREE.Vector3(3.12, 14.8, 0),
      new THREE.Vector3(3.18, 14.8, 0),
      1.15
    );
    const innerJib = buildBillowingSailGeometry(
      new THREE.Vector3(14.3, 3.85, 0),
      new THREE.Vector3(9.0, 2.7, 0),
      new THREE.Vector3(3.32, 12.1, 0),
      new THREE.Vector3(3.38, 12.1, 0),
      0.92
    );
    const foreGaffMain = buildBillowingSailGeometry(
      new THREE.Vector3(3.3, 3.25, 0),
      new THREE.Vector3(-2.6, 3.15, 0),
      new THREE.Vector3(-2.2, 11.4, 0),
      new THREE.Vector3(3.1, 10.6, 0),
      1.35
    );
    const mainGaffMain = buildBillowingSailGeometry(
      new THREE.Vector3(-3.45, 3.55, 0),
      new THREE.Vector3(-9.6, 3.35, 0),
      new THREE.Vector3(-8.8, 10.6, 0),
      new THREE.Vector3(-3.65, 9.8, 0),
      1.25
    );
    const foreTopsail = buildBillowingSailGeometry(
      new THREE.Vector3(3.05, 10.85, 0),
      new THREE.Vector3(-2.0, 11.65, 0),
      new THREE.Vector3(2.87, 16.0, 0),
      new THREE.Vector3(2.93, 16.0, 0),
      0.72
    );
    const mainTopsail = buildBillowingSailGeometry(
      new THREE.Vector3(-3.65, 10.05, 0),
      new THREE.Vector3(-8.5, 10.85, 0),
      new THREE.Vector3(-3.83, 14.4, 0),
      new THREE.Vector3(-3.77, 14.4, 0),
      0.66
    );

    // Standing rigging stays & shrouds (dark tensioned lines)
    const stays = [
      buildRiggingStay([17.1, 4.82, 0], [3.0, 15.6, 0], 0.025), // forestay
      buildRiggingStay([14.4, 3.9, 0], [3.2, 12.6, 0], 0.02), // inner stay
      buildRiggingStay([17.1, 4.82, 0], [11.2, 1.35, 0], 0.025), // bobstay under bowsprit
      buildRiggingStay([3.0, 15.6, 0], [-3.8, 14.2, 0], 0.02), // triatic stay between masts
      buildRiggingStay([-3.8, 14.2, 0], [-10.4, 1.9, 0], 0.022), // backstay
      // Foremast port/starboard shrouds
      buildRiggingStay([3.2, 12.6, 0], [2.6, 1.7, 2.45], 0.02),
      buildRiggingStay([3.2, 12.6, 0], [2.6, 1.7, -2.45], 0.02),
      // Mainmast port/starboard shrouds
      buildRiggingStay([-3.6, 11.2, 0], [-4.2, 1.75, 2.35], 0.02),
      buildRiggingStay([-3.6, 11.2, 0], [-4.2, 1.75, -2.35], 0.02),
    ];

    return {
      lowerHull,
      upperHull,
      mainDeck,
      sails: [
        outerJib,
        innerJib,
        foreGaffMain,
        mainGaffMain,
        foreTopsail,
        mainTopsail,
      ],
      stays,
    };
  }, []);

  // 2. Crisp 2-tier white maritime deck railings + brass-rimmed portholes (InstancedMesh)
  const { railMatrices, portholeMatrices } = useMemo(() => {
    const rMats: THREE.Matrix4[] = [];
    const pMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    // Main deck white stanchions + 2 horizontal guardrail tiers following hull sheer
    const stations = 11;
    for (const side of [-1, 1]) {
      for (let i = 1; i < stations; i++) {
        const u = i / stations;
        const st = sampleHullStation(u);
        const railZ = side * (st.halfBeam * 0.94);

        // Vertical stanchion
        dummy.position.set(st.x, st.sheerY + 0.44, railZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.055, 0.88, 0.055);
        dummy.updateMatrix();
        rMats.push(dummy.matrix.clone());

        // Connect to next station with 2 horizontal maritime guardrail bars
        if (i < stations - 1) {
          const stNext = sampleHullStation((i + 1) / stations);
          const nextZ = side * (stNext.halfBeam * 0.94);
          const dx = stNext.x - st.x;
          const dy = stNext.sheerY - st.sheerY;
          const dz = nextZ - railZ;
          const segLen = Math.hypot(dx, dy, dz);
          const yaw = -Math.atan2(dz, dx);
          const pitch = Math.atan2(dy, Math.hypot(dx, dz));

          for (const hOff of [0.42, 0.84]) {
            dummy.position.set(
              (st.x + stNext.x) * 0.5,
              (st.sheerY + stNext.sheerY) * 0.5 + hOff,
              (railZ + nextZ) * 0.5
            );
            dummy.rotation.set(0, yaw, pitch);
            dummy.scale.set(segLen, 0.05, 0.05);
            dummy.updateMatrix();
            rMats.push(dummy.matrix.clone());
          }
        }
      }
    }

    // Upper sundeck crisp white perimeter railings (x: -7.4 .. +1.2, y = 3.25)
    for (const side of [-1, 1]) {
      const z = side * 1.78;
      for (let x = -7.2; x <= 1.2; x += 1.4) {
        dummy.position.set(x, 3.68, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.05, 0.86, 0.05);
        dummy.updateMatrix();
        rMats.push(dummy.matrix.clone());
      }
      for (const hOff of [3.66, 4.08]) {
        dummy.position.set(-3.0, hOff, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(8.5, 0.05, 0.05);
        dummy.updateMatrix();
        rMats.push(dummy.matrix.clone());
      }
    }

    // 10 circular brass-rimmed portholes along both sides of the white freeboard
    for (const side of [-1, 1]) {
      for (const u of [0.22, 0.34, 0.46, 0.58, 0.7]) {
        const st = sampleHullStation(u);
        const y = st.keelY + (st.sheerY - st.keelY) * 0.76;
        const z = side * (st.halfBeam * 0.91);
        dummy.position.set(st.x, y, z);
        dummy.rotation.set(Math.PI * 0.5, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pMats.push(dummy.matrix.clone());
      }
    }

    return { railMatrices: rMats, portholeMatrices: pMats };
  }, []);

  useEffect(() => {
    if (railingsRef.current) {
      railMatrices.forEach((m, i) => railingsRef.current!.setMatrixAt(i, m));
      railingsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (portholeRimsRef.current) {
      portholeMatrices.forEach((m, i) => portholeRimsRef.current!.setMatrixAt(i, m));
      portholeRimsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (portholeGlassRef.current) {
      portholeMatrices.forEach((m, i) => portholeGlassRef.current!.setMatrixAt(i, m));
      portholeGlassRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [railMatrices, portholeMatrices]);

  useEffect(() => {
    return () => {
      geometries.lowerHull.dispose();
      geometries.upperHull.dispose();
      geometries.mainDeck.dispose();
      geometries.sails.forEach((s) => s.dispose());
      geometries.stays.forEach((s) => s.dispose());
      lanternMat.dispose();
    };
  }, [geometries, lanternMat]);

  // Transient wave swell bobbing + Dusk/Night cabin & masthead lantern illumination
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(t * 0.8 + phase) * 0.12;
      groupRef.current.rotation.z = Math.sin(t * 0.62 + phase) * 0.022;
      groupRef.current.rotation.x = Math.cos(t * 0.52 + phase * 1.3) * 0.016;
    }

    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    if (cabinWindowMatRef.current) {
      cabinWindowMatRef.current.emissiveIntensity = atmo.interiorWarmth * 2.4;
    }
    lanternMat.emissiveIntensity = atmo.bollardIntensity * 4.5;
  });

  return (
    <group
      ref={groupRef}
      name="PhinisiSchooner"
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale}
    >
      {/* ==================== A. TWO-TONE LOFTED WOODEN HULL ==================== */}
      {/* Lower Submerged Anti-Fouling Hull (Deep Maroon / Rust-Red) */}
      <mesh geometry={geometries.lowerHull} castShadow receiveShadow renderOrder={2}>
        <meshStandardMaterial
          color="#4a1815"
          roughness={0.72}
          metalness={0.04}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Upper Freeboard & Flared Bulwarks (Marine-White Planked Timber PBR) */}
      <mesh geometry={geometries.upperHull} castShadow receiveShadow renderOrder={2}>
        <meshStandardMaterial
          map={hullPlanks?.map ?? null}
          roughnessMap={hullPlanks?.roughnessMap ?? null}
          bumpMap={hullPlanks?.bumpMap ?? null}
          bumpScale={0.02}
          color="#f4f3ec"
          roughness={0.48}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Fitted Varnished Teak Main Deck */}
      <mesh geometry={geometries.mainDeck} receiveShadow renderOrder={2}>
        <meshStandardMaterial
          map={teak?.map ?? null}
          roughnessMap={teak?.roughnessMap ?? null}
          color="#cfa67a"
          roughness={0.74}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Brass-Rimmed Recessed Circular Portholes (InstancedMesh) */}
      <instancedMesh
        ref={portholeRimsRef}
        args={[undefined, undefined, portholeMatrices.length]}
        renderOrder={2}
      >
        <cylinderGeometry args={[0.24, 0.24, 0.14, 14]} />
        <meshStandardMaterial color="#c8a258" roughness={0.28} metalness={0.86} />
      </instancedMesh>
      <instancedMesh
        ref={portholeGlassRef}
        args={[undefined, undefined, portholeMatrices.length]}
        renderOrder={2}
      >
        <cylinderGeometry args={[0.17, 0.17, 0.16, 12]} />
        <meshStandardMaterial color="#121c24" roughness={0.15} metalness={0.4} />
      </instancedMesh>

      {/* Dark Iron Bow Anchor tucked on Starboard Cheek */}
      <group position={[9.4, 1.55, 1.2]} rotation={[0.1, 0.4, -0.3]}>
        <mesh renderOrder={2}>
          <cylinderGeometry args={[0.045, 0.055, 1.05, 8]} />
          <meshStandardMaterial color="#20252a" roughness={0.62} metalness={0.78} />
        </mesh>
        <mesh position={[0, -0.45, 0]} rotation={[0, 0, Math.PI * 0.5]} renderOrder={2}>
          <torusGeometry args={[0.32, 0.045, 6, 12, Math.PI]} />
          <meshStandardMaterial color="#20252a" roughness={0.62} metalness={0.78} />
        </mesh>
      </group>

      {/* Slanted Teak Side Boarding Ladder descending to Waterline */}
      <group position={[1.4, 0.78, 2.72]} rotation={[0.22, 0, 0.42]}>
        {[-0.22, 0.22].map((lx) => (
          <mesh key={lx} position={[lx, 0, 0]} renderOrder={2}>
            <boxGeometry args={[0.05, 1.95, 0.08]} />
            <meshStandardMaterial map={richTeak?.map ?? null} color="#8a5a34" roughness={0.6} />
          </mesh>
        ))}
        {[-0.65, -0.32, 0, 0.32, 0.65].map((ly) => (
          <mesh key={ly} position={[0, ly, 0]} renderOrder={2}>
            <boxGeometry args={[0.48, 0.05, 0.14]} />
            <meshStandardMaterial map={richTeak?.map ?? null} color="#8a5a34" roughness={0.6} />
          </mesh>
        ))}
      </group>

      {/* Long Overhanging White-Painted Bowsprit (~22 deg upward rake) */}
      <mesh
        position={[14.0, 3.68, 0]}
        rotation={[0, 0, -1.18]}
        castShadow
        renderOrder={2}
      >
        <cylinderGeometry args={[0.09, 0.19, 6.8, 10]} />
        <meshStandardMaterial color="#ecebe4" roughness={0.5} metalness={0.02} />
      </mesh>

      {/* ==================== B. 2-TIER TEAK DECKHOUSE & CRISP WHITE RAILINGS ==================== */}
      <group name="PhinisiDeckhouse">
        {/* Main Cabin Teak-Paneled Deckhouse */}
        <mesh position={[-3.0, 2.28, 0]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[8.6, 1.75, 3.45]} />
          <meshStandardMaterial
            map={richTeak?.map ?? null}
            roughnessMap={richTeak?.roughnessMap ?? null}
            bumpMap={richTeak?.bumpMap ?? null}
            bumpScale={0.02}
            color="#8a5a34"
            roughness={0.52}
          />
        </mesh>

        {/* Recessed Cabin Windows (warm 2700K Dusk/Night glow synced to interiorWarmth) */}
        <mesh position={[-3.0, 2.48, 0]} renderOrder={2}>
          <boxGeometry args={[7.6, 0.68, 3.52]} />
          <meshStandardMaterial
            ref={cabinWindowMatRef}
            color="#1c2730"
            emissive="#ffad4d"
            emissiveIntensity={0}
            roughness={0.18}
            metalness={0.45}
            toneMapped={false}
          />
        </mesh>

        {/* Upper Sundeck Teak Floor Platform */}
        <mesh position={[-3.0, 3.22, 0]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[9.0, 0.14, 3.85]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#d6ae82" roughness={0.74} />
        </mesh>

        {/* Shaded Upper Sundeck Aft Canopy & Slim White Posts */}
        <mesh position={[-5.1, 4.95, 0]} castShadow renderOrder={2}>
          <boxGeometry args={[4.4, 0.09, 3.4]} />
          <meshStandardMaterial color="#efe9db" roughness={0.86} />
        </mesh>
        {[
          [-7.1, 4.1, 1.55],
          [-7.1, 4.1, -1.55],
          [-3.1, 4.1, 1.55],
          [-3.1, 4.1, -1.55],
        ].map(([px, py, pz], idx) => (
          <mesh key={idx} position={[px, py, pz]} renderOrder={2}>
            <cylinderGeometry args={[0.04, 0.04, 1.7, 6]} />
            <meshStandardMaterial color="#ecebe4" roughness={0.5} />
          </mesh>
        ))}

        {/* Crisp 2-Tier White Maritime Guardrails (InstancedMesh) */}
        <instancedMesh
          ref={railingsRef}
          args={[undefined, undefined, railMatrices.length]}
          castShadow
          renderOrder={2}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#f2f1ea" roughness={0.48} metalness={0.06} />
        </instancedMesh>
      </group>

      {/* ==================== C. TWIN TALL WHITE MASTS, BOOMS, RIGGING & 6 BILLOWING SAILS ==================== */}
      <group name="PhinisiRig">
        {/* Foremast (Taller Forward Mast) + Cross-Tree + Boom + Gaff */}
        <mesh position={[3.2, 8.9, 0]} rotation={[0, 0, 0.04]} castShadow renderOrder={2}>
          <cylinderGeometry args={[0.08, 0.21, 15.6, 10]} />
          <meshStandardMaterial color="#ecebe4" roughness={0.48} />
        </mesh>
        <mesh position={[3.1, 12.6, 0]} renderOrder={2}>
          <boxGeometry args={[0.12, 0.1, 2.2]} />
          <meshStandardMaterial color="#ecebe4" roughness={0.5} />
        </mesh>
        {/* Fore Boom & Angled Gaff Spar */}
        <mesh position={[0.35, 3.15, 0]} rotation={[0, 0, Math.PI * 0.5]} renderOrder={2}>
          <cylinderGeometry args={[0.065, 0.085, 6.2, 8]} />
          <meshStandardMaterial color="#d8d4c8" roughness={0.55} />
        </mesh>
        <mesh position={[0.45, 11.0, 0]} rotation={[0, 0, 1.42]} renderOrder={2}>
          <cylinderGeometry args={[0.055, 0.07, 5.6, 8]} />
          <meshStandardMaterial color="#d8d4c8" roughness={0.55} />
        </mesh>

        {/* Mainmast (Aft Mast) + Cross-Tree + Boom + Gaff */}
        <mesh position={[-3.6, 8.1, 0]} rotation={[0, 0, 0.05]} castShadow renderOrder={2}>
          <cylinderGeometry args={[0.075, 0.19, 14.0, 10]} />
          <meshStandardMaterial color="#ecebe4" roughness={0.48} />
        </mesh>
        <mesh position={[-3.7, 11.2, 0]} renderOrder={2}>
          <boxGeometry args={[0.12, 0.1, 2.0]} />
          <meshStandardMaterial color="#ecebe4" roughness={0.5} />
        </mesh>
        {/* Main Boom & Angled Gaff Spar */}
        <mesh position={[-6.5, 3.42, 0]} rotation={[0, 0, Math.PI * 0.5]} renderOrder={2}>
          <cylinderGeometry args={[0.065, 0.085, 6.4, 8]} />
          <meshStandardMaterial color="#d8d4c8" roughness={0.55} />
        </mesh>
        <mesh position={[-6.1, 10.2, 0]} rotation={[0, 0, 1.42]} renderOrder={2}>
          <cylinderGeometry args={[0.055, 0.07, 5.4, 8]} />
          <meshStandardMaterial color="#d8d4c8" roughness={0.55} />
        </mesh>

        {/* Tensioned Standing Rigging Shrouds & Stays */}
        {geometries.stays.map((stayGeo, i) => (
          <mesh key={i} geometry={stayGeo} renderOrder={2}>
            <meshStandardMaterial color="#23282e" roughness={0.72} metalness={0.35} />
          </mesh>
        ))}

        {/* 6 Curved Wind-Belly Cream Canvas Sails (512x512 Stitched Sailcloth PBR) */}
        {geometries.sails.map((sailGeo, i) => (
          <mesh key={i} geometry={sailGeo} castShadow receiveShadow renderOrder={2}>
            <meshStandardMaterial
              map={sailcloth?.map ?? null}
              roughnessMap={sailcloth?.roughnessMap ?? null}
              bumpMap={sailcloth?.bumpMap ?? null}
              bumpScale={0.025}
              color="#f7f1e3"
              roughness={0.85}
              metalness={0.0}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}

        {/* Warm Masthead & Stern Anchor Lanterns (glow warmly at Senja/Malam) */}
        <mesh position={[2.88, 16.55, 0]} material={lanternMat} renderOrder={2}>
          <sphereGeometry args={[0.15, 10, 10]} />
        </mesh>
        <mesh position={[-3.95, 14.95, 0]} material={lanternMat} renderOrder={2}>
          <sphereGeometry args={[0.13, 10, 10]} />
        </mesh>
      </group>
    </group>
  );
}
