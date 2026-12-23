"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import {
  getBoucleFabricTextures,
  getIkatRugTextures,
  getLinenWrinkleTextures,
  getNaturalTeakRichTextures,
  getTravertineStoneTextures,
  getWovenRattanTextures,
} from "@/lib/proceduralTextures";
import { getSculptedFurnitureGeos } from "@/lib/proceduralFurniture";
import { useResortStore } from "@/store/useResortStore";
import { BathroomToilet } from "./BathroomToilet";

export type SuiteTier = "lagoon" | "horizon" | "coral";

export interface VillaInteriorProps {
  tier: SuiteTier;
  /** Cloned cluster villas still render full furnished interiors & glowing lamps, sharing singleton geometries */
  isClusterClone?: boolean;
}

/**
 * Procedurally sculpted soft-body plump pillow / sofa cushion geometry:
 * Starts from a subdivided BoxGeometry, puffs out the center with a smooth cosine dome,
 * pinches the 4 perimeter seams inward, subtly eases the corners, and adds organic cloth crease waves.
 */
function createPillowGeometry(
  width: number,
  height: number,
  depth: number,
  puffStrength = 0.62,
  wrinkleAmp = 0.008
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth, 16, 8, 12);
  const pos = geo.attributes.position;
  const hw = width * 0.5;
  const hh = height * 0.5;
  const hd = depth * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = x / hw; // [-1, 1]
    const ny = y / hh; // [-1, 1]
    const nz = z / hd; // [-1, 1]

    // Smooth cosine dome peaking at pillow center, tapering cleanly to pinched seam edges
    const domeX = Math.cos(nx * Math.PI * 0.5);
    const domeZ = Math.cos(nz * Math.PI * 0.5);
    const dome = Math.pow(Math.max(0, domeX * domeZ), 0.72);

    // Pinch height sharply along the outer seam rim (real stitched pillow profile)
    const rimPinch = 0.14 + 0.86 * dome;
    const puffedY = y * rimPinch + Math.sign(ny) * Math.pow(Math.abs(ny), 0.6) * dome * hh * puffStrength;

    // Gentle soft corner rounding in XZ while keeping subtle natural ear tips
    const radialXZ = Math.hypot(nx, nz);
    const edgePull = 1.0 - Math.max(0, radialXZ - 0.85) * 0.08 * (1 - Math.abs(ny) * 0.5);

    // Subtle organic cloth fold micro-wrinkles
    const wrinkle =
      (Math.sin(nx * 5.2 + nz * 3.8) * 0.5 +
        Math.cos(nx * 8.4 - nz * 6.2) * 0.5) *
      wrinkleAmp *
      dome;

    pos.setXYZ(i, x * edgePull, puffedY + wrinkle, z * edgePull);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedurally sculpted draped linen duvet whose left, right, and foot edges
 * round smoothly downward over the mattress with subtle organic folds.
 */
function createDrapedDuvetGeometry(
  width: number,
  thickness: number,
  depth: number
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, thickness, depth, 18, 6, 16);
  const pos = geo.attributes.position;
  const hw = width * 0.5;
  const hd = depth * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = x / hw; // [-1, 1]
    const nz = z / hd; // [-1, 1]

    // Smooth overhang drape along left/right edges and foot (+Z) of the bed
    const sideDrop = Math.pow(Math.max(0, Math.abs(nx) - 0.78) / 0.22, 2.0) * 0.16;
    const footDrop = Math.pow(Math.max(0, nz - 0.78) / 0.22, 2.0) * 0.14;
    const centerLoft =
      Math.cos(nx * Math.PI * 0.45) * Math.cos(nz * Math.PI * 0.42) * 0.045;
    const foldWave =
      Math.sin(nx * 6.5 + nz * 2.8) * 0.01 +
      Math.cos(nz * 5.2 - nx * 2.0) * 0.008;

    pos.setY(i, y + centerLoft - sideDrop - footDrop + foldWave);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-segment sculpted ceramic vessel basin (LatheGeometry).
 */
function createVesselSinkGeo(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.0),
    new THREE.Vector2(0.185, 0.045),
    new THREE.Vector2(0.215, 0.12),
    new THREE.Vector2(0.225, 0.165),
    new THREE.Vector2(0.202, 0.172),
    new THREE.Vector2(0.192, 0.16),
    new THREE.Vector2(0.178, 0.09),
    new THREE.Vector2(0.118, 0.032),
    new THREE.Vector2(0.0, 0.025),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth 48-radial-segment double-ended freestanding carved stone soaking tub
 * with a thick (0.07m) smoothly rolled ergonomic rim and recessed honed stone basin.
 */
function createCarvedStoneTubGeo(): THREE.LatheGeometry {
  const pts = [
    // Outer base & smoothly flaring stone belly
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.35, 0.0),
    new THREE.Vector2(0.41, 0.03),
    new THREE.Vector2(0.46, 0.11),
    new THREE.Vector2(0.5, 0.25),
    new THREE.Vector2(0.525, 0.43),
    new THREE.Vector2(0.535, 0.545),
    // Smoothly rolled 0.07m ergonomic stone rim
    new THREE.Vector2(0.525, 0.582),
    new THREE.Vector2(0.498, 0.594),
    new THREE.Vector2(0.47, 0.582),
    new THREE.Vector2(0.46, 0.545),
    // Recessed smooth interior soaking slope
    new THREE.Vector2(0.448, 0.39),
    new THREE.Vector2(0.412, 0.21),
    new THREE.Vector2(0.355, 0.11),
    new THREE.Vector2(0.28, 0.085),
    new THREE.Vector2(0.0, 0.08),
  ];
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved wall-mounted brushed-brass vanity faucet via TubeGeometry.
 */
function createWallFaucetGeo(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.18, -0.18),
    new THREE.Vector3(0, 0.18, -0.02),
    new THREE.Vector3(0, 0.17, 0.06),
    new THREE.Vector3(0, 0.11, 0.07),
  ]);
  return new THREE.TubeGeometry(curve, 16, 0.014, 10, false);
}

/**
 * Freestanding floor-mounted curved gooseneck brushed-brass tub filler faucet via TubeGeometry.
 */
function createTubFillerGeo(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3(0, 0.72, 0),
    new THREE.Vector3(-0.04, 0.85, 0),
    new THREE.Vector3(-0.16, 0.87, 0),
    new THREE.Vector3(-0.24, 0.8, 0),
    new THREE.Vector3(-0.25, 0.72, 0),
  ]);
  return new THREE.TubeGeometry(curve, 22, 0.017, 10, false);
}

interface SharedInteriorGeos {
  sleepPillowGeo: THREE.BufferGeometry;
  throwPillowGeo: THREE.BufferGeometry;
  duvetGeo: THREE.BufferGeometry;
  sofaSeatGeo: THREE.BufferGeometry;
  sofaBackGeo: THREE.BufferGeometry;
  lagoonDaybedGeo: THREE.BufferGeometry;
  sinkGeo: THREE.LatheGeometry;
  tubGeo: THREE.LatheGeometry;
  wallFaucetGeo: THREE.TubeGeometry;
  tubFillerGeo: THREE.TubeGeometry;
}

let sharedInteriorGeosCache: SharedInteriorGeos | null = null;

function getSharedInteriorGeos(): SharedInteriorGeos {
  if (sharedInteriorGeosCache) return sharedInteriorGeosCache;
  sharedInteriorGeosCache = {
    sleepPillowGeo: createPillowGeometry(0.72, 0.17, 0.42, 0.68, 0.008),
    throwPillowGeo: createPillowGeometry(0.52, 0.15, 0.38, 0.72, 0.007),
    duvetGeo: createDrapedDuvetGeometry(2.04, 0.12, 1.38),
    sofaSeatGeo: createPillowGeometry(1.06, 0.24, 0.84, 0.34, 0.006),
    sofaBackGeo: createPillowGeometry(1.02, 0.42, 0.24, 0.46, 0.007),
    lagoonDaybedGeo: createPillowGeometry(1.12, 0.26, 0.78, 0.35, 0.006),
    sinkGeo: createVesselSinkGeo(),
    tubGeo: createCarvedStoneTubGeo(),
    wallFaucetGeo: createWallFaucetGeo(),
    tubFillerGeo: createTubFillerGeo(),
  };
  return sharedInteriorGeosCache;
}

/**
 * Modular Nusantara-modern architectural suite interior:
 * - Shares singleton procedural GPU buffers across ALL 10 villas (Hero + Cluster Clones) for 60 FPS
 * - Sculpted plump non-boxy pillows, draped linen duvet, puffed bouclé sofa cushions & mid-century rattan desk chair
 * - High-segment carved travertine soaking tub with rolled ergonomic rim & curved brass tub filler
 * - Transient 60 FPS interiorWarmth (bedside lamps, mirror halo, downlights) & sheer curtain breeze in useFrame.
 */
export function VillaInterior({ tier, isClusterClone = false }: VillaInteriorProps) {
  const lampMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const mirrorHaloMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const downlightMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const curtainLeftRef = useRef<THREE.Mesh | null>(null);
  const curtainRightRef = useRef<THREE.Mesh | null>(null);
  const bathLightRef = useRef<THREE.PointLight | null>(null);
  const atmoRef = useRef(createAtmosphereState());

  const richTeak = useMemo(
    () => (typeof document !== "undefined" ? getNaturalTeakRichTextures() : null),
    []
  );
  const travertine = useMemo(
    () => (typeof document !== "undefined" ? getTravertineStoneTextures() : null),
    []
  );
  const linenWrinkle = useMemo(
    () => (typeof document !== "undefined" ? getLinenWrinkleTextures() : null),
    []
  );
  const boucle = useMemo(
    () => (typeof document !== "undefined" ? getBoucleFabricTextures() : null),
    []
  );
  const rattan = useMemo(
    () => (typeof document !== "undefined" ? getWovenRattanTextures() : null),
    []
  );
  const ikat = useMemo(
    () => (typeof document !== "undefined" ? getIkatRugTextures() : null),
    []
  );

  // Singleton-cached sculpted geometries shared across all 10 villas (zero per-clone GPU buffer duplication!)
  const {
    sleepPillowGeo,
    throwPillowGeo,
    duvetGeo,
    sofaSeatGeo,
    sofaBackGeo,
    lagoonDaybedGeo,
    sinkGeo,
    tubGeo,
    wallFaucetGeo,
    tubFillerGeo,
  } = useMemo(() => getSharedInteriorGeos(), []);

  const chairGeos = useMemo(() => getSculptedFurnitureGeos(), []);

  const { downlightMat, bedsideLampMat } = useMemo(
    () => ({
      downlightMat: new THREE.MeshStandardMaterial({
        color: "#fff5e0",
        emissive: new THREE.Color("#ffae52"),
        emissiveIntensity: 0,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      bedsideLampMat: new THREE.MeshStandardMaterial({
        color: "#fff3dc",
        emissive: new THREE.Color("#ffae52"),
        emissiveIntensity: 0,
        roughness: 0.88,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    }),
    []
  );

  useEffect(() => {
    downlightMatRef.current = downlightMat;
    lampMatRef.current = bedsideLampMat;
    return () => {
      downlightMat.dispose();
      bedsideLampMat.dispose();
    };
  }, [downlightMat, bedsideLampMat]);

  // Transient 60 FPS warm interior lamps, mirror LED halo, downlights & subtle sheer curtain breeze
  useFrame((state) => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    const warmth = atmo.interiorWarmth;
    const t = state.clock.elapsedTime;

    if (lampMatRef.current) {
      lampMatRef.current.emissiveIntensity = 0.15 + warmth * 2.8;
    }
    if (mirrorHaloMatRef.current) {
      mirrorHaloMatRef.current.emissiveIntensity = 0.2 + warmth * 3.1;
    }
    if (downlightMatRef.current) {
      downlightMatRef.current.emissiveIntensity = warmth * 3.0;
    }
    if (bathLightRef.current) {
      bathLightRef.current.intensity = 1.6 + warmth * 8.5;
    }

    const sway = Math.sin(t * 1.15) * 0.035;
    if (curtainLeftRef.current) {
      curtainLeftRef.current.rotation.z = sway;
      curtainLeftRef.current.rotation.x = Math.cos(t * 0.9) * 0.025;
    }
    if (curtainRightRef.current) {
      curtainRightRef.current.rotation.z = -sway * 0.85;
      curtainRightRef.current.rotation.x = Math.sin(t * 0.95 + 1.1) * 0.025;
    }
  });

  const layout = useMemo(() => {
    if (tier === "lagoon") {
      return {
        bedPos: [0.42, 0, -1.24] as [number, number, number],
        bedRotY: 0,
        headboardWidth: 2.38,
        nightstandOffset: 1.06,
        nightstandWidth: 0.34,
        livingPos: [0.56, 0, 0.36] as [number, number, number],
        credenzaPos: [0, 0, -1.68] as [number, number, number],
        credenzaRotY: 0,
        wardrobePos: [2.04, 0, -1.96] as [number, number, number],
        wardrobeRotY: Math.PI * 0.5,
        deskPos: [-1.38, 0, -0.35] as [number, number, number],
        showDesk: false,
        bathPos: [-1.72, 0, -1.06] as [number, number, number],
        bathRotY: Math.PI,
        hasTub: true,
        showBathSlats: false,
        curtainLeft: [-0.72, 1.38, 0.72] as [number, number, number],
        curtainRight: [2.25, 1.38, 0.72] as [number, number, number],
        ceilingCenter: [0.35, 2.74, -0.78] as [number, number, number],
      };
    }
    if (tier === "horizon") {
      return {
        bedPos: [1.04, 0, -2.08] as [number, number, number],
        bedRotY: 0,
        headboardWidth: 2.72,
        nightstandOffset: 1.24,
        nightstandWidth: 0.4,
        livingPos: [-2.25, 0, -1.05] as [number, number, number],
        credenzaPos: [0, 0, -1.68] as [number, number, number],
        credenzaRotY: 0,
        wardrobePos: [-3.64, 0, 0.08] as [number, number, number],
        wardrobeRotY: 0,
        deskPos: [-3.58, 0, -2.42] as [number, number, number],
        showDesk: true,
        bathPos: [3.22, 0, -2.05] as [number, number, number],
        bathRotY: 0,
        hasTub: true,
        showBathSlats: true,
        curtainLeft: [-3.7, 1.42, 0.74] as [number, number, number],
        curtainRight: [1.85, 1.42, -0.82] as [number, number, number],
        ceilingCenter: [0.0, 2.86, -1.7] as [number, number, number],
      };
    }
    return {
      bedPos: [1.08, 3.25, -0.3] as [number, number, number],
      bedRotY: -Math.PI * 0.5,
      headboardWidth: 2.5,
      nightstandOffset: 1.15,
      nightstandWidth: 0.34,
      livingPos: [0.55, 0, -0.15] as [number, number, number],
      credenzaPos: [2.42, 0, -0.1] as [number, number, number],
      credenzaRotY: -Math.PI * 0.5,
      wardrobePos: [3.26, 3.25, -2.04] as [number, number, number],
      wardrobeRotY: Math.PI,
      deskPos: [-1.58, 0, -0.95] as [number, number, number],
      showDesk: true,
      bathPos: [2.88, 3.25, -0.25] as [number, number, number],
      bathRotY: 0,
      hasTub: true,
      showBathSlats: true,
      curtainLeft: [-1.8, 1.42, 1.3] as [number, number, number],
      curtainRight: [0.02, 4.5, 0.85] as [number, number, number],
      ceilingCenter: [0.65, 2.88, -0.35] as [number, number, number],
    };
  }, [tier]);

  return (
    <group name={`VillaInterior-${tier}`}>
      {/* ==================== 1. SCULPTED KING BED + PLUMP PILLOWS + DRAPED DUVET ==================== */}
      <group position={layout.bedPos} rotation={[0, layout.bedRotY, 0]}>
        {/* Woven Flores Tenun Ikat Area Rug beneath bed */}
        <mesh
          position={[0, 0.015, 0.35]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
          frustumCulled={false}
          renderOrder={2}
        >
          <planeGeometry args={[2.7, 2.4]} />
          <meshStandardMaterial
            map={ikat?.map ?? null}
            roughnessMap={ikat?.roughnessMap ?? null}
            bumpMap={ikat?.bumpMap ?? null}
            bumpScale={0.018}
            roughness={0.94}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Satin-Oiled Rich Indonesian Teak Platform Base */}
        <mesh
          position={[0, 0.16, 0]}
          castShadow
          receiveShadow
          frustumCulled={false}
          renderOrder={2}
        >
          <boxGeometry args={[2.1, 0.24, 2.04]} />
          <meshPhysicalMaterial
            map={richTeak?.map ?? null}
            roughnessMap={richTeak?.roughnessMap ?? null}
            bumpMap={richTeak?.bumpMap ?? null}
            bumpScale={0.022}
            color="#ffffff"
            roughness={0.42}
            clearcoat={0.12}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Diagonal Woven Nusantara Rattan Headboard + Teak Frame + Warm Cove LED */}
        <mesh
          position={[0, 0.74, -0.96]}
          castShadow
          receiveShadow
          frustumCulled={false}
          renderOrder={2}
        >
          <boxGeometry args={[layout.headboardWidth, 1.15, 0.08]} />
          <meshStandardMaterial
            map={rattan?.map ?? null}
            roughnessMap={rattan?.roughnessMap ?? null}
            bumpMap={rattan?.bumpMap ?? null}
            bumpScale={0.04}
            color="#ffffff"
            roughness={0.82}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Top Teak Cap Molding on Headboard */}
        <mesh position={[0, 1.32, -0.96]} castShadow renderOrder={2}>
          <boxGeometry args={[layout.headboardWidth + 0.07, 0.05, 0.11]} />
          <meshPhysicalMaterial
            map={richTeak?.map ?? null}
            roughness={0.42}
            clearcoat={0.12}
          />
        </mesh>
        <mesh position={[0, 1.35, -0.99]} frustumCulled={false} renderOrder={2}>
          <boxGeometry args={[layout.headboardWidth - 0.13, 0.03, 0.04]} />
          <meshStandardMaterial
            ref={lampMatRef}
            color="#fff4de"
            emissive="#ffb155"
            emissiveIntensity={0.2}
            toneMapped={false}
          />
        </mesh>

        {/* Ivory Fitted Sheet Mattress */}
        <RoundedBox
          args={[1.88, 0.25, 1.88]}
          radius={0.06}
          smoothness={3}
          position={[0, 0.4, 0.02]}
          castShadow
          receiveShadow
          frustumCulled={false}
          renderOrder={2}
        >
          <meshPhysicalMaterial
            map={linenWrinkle?.map ?? null}
            roughnessMap={linenWrinkle?.roughnessMap ?? null}
            bumpMap={linenWrinkle?.bumpMap ?? null}
            bumpScale={0.028}
            color="#f4efe6"
            roughness={0.9}
            sheen={0.4}
            sheenRoughness={0.82}
            side={THREE.DoubleSide}
          />
        </RoundedBox>

        {/* Sculpted Draped Oatmeal Linen Duvet (soft hanging sides + organic cloth folds) */}
        <mesh
          geometry={duvetGeo}
          position={[0, 0.49, 0.31]}
          castShadow
          receiveShadow
          frustumCulled={false}
          renderOrder={2}
        >
          <meshPhysicalMaterial
            map={linenWrinkle?.map ?? null}
            roughnessMap={linenWrinkle?.roughnessMap ?? null}
            bumpMap={linenWrinkle?.bumpMap ?? null}
            bumpScale={0.032}
            color="#d9cfc0"
            roughness={0.9}
            sheen={0.45}
            sheenRoughness={0.8}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* 4 Sculpted Plump Non-Boxy Pillows (Warm Sand Sleeping + Terracotta Accent Throws) */}
        {[-0.45, 0.45].map((px) => (
          <group key={px}>
            {/* Rear Plump Warm-Sand Sleeping Pillow */}
            <mesh
              geometry={sleepPillowGeo}
              position={[px, 0.62, -0.68]}
              rotation={[0.34, px < 0 ? 0.05 : -0.05, 0]}
              castShadow
              receiveShadow
              renderOrder={2}
            >
              <meshPhysicalMaterial
                map={linenWrinkle?.map ?? null}
                roughnessMap={linenWrinkle?.roughnessMap ?? null}
                bumpMap={linenWrinkle?.bumpMap ?? null}
                bumpScale={0.032}
                color="#c9bba8"
                roughness={0.9}
                sheen={0.45}
                sheenRoughness={0.8}
              />
            </mesh>
            {/* Front Plump Terracotta Nusantara Throw Pillow */}
            <mesh
              geometry={throwPillowGeo}
              position={[px * 0.88, 0.6, -0.44]}
              rotation={[0.48, px < 0 ? 0.1 : -0.1, 0]}
              castShadow
              receiveShadow
              renderOrder={2}
            >
              <meshPhysicalMaterial
                map={linenWrinkle?.map ?? null}
                roughnessMap={linenWrinkle?.roughnessMap ?? null}
                bumpMap={linenWrinkle?.bumpMap ?? null}
                bumpScale={0.032}
                color="#9e543d"
                roughness={0.9}
                sheen={0.45}
                sheenRoughness={0.8}
              />
            </mesh>
          </group>
        ))}

        {/* Soft Cylindrical Bolster with Gathered Rounded End-Caps */}
        <group position={[0, 0.58, -0.22]} rotation={[0, 0, Math.PI / 2]}>
          <mesh castShadow receiveShadow renderOrder={2}>
            <capsuleGeometry args={[0.072, 0.54, 8, 18]} />
            <meshPhysicalMaterial
              map={linenWrinkle?.map ?? null}
              bumpMap={linenWrinkle?.bumpMap ?? null}
              bumpScale={0.03}
              color="#e6ded0"
              roughness={0.9}
              sheen={0.45}
              sheenRoughness={0.8}
            />
          </mesh>
        </group>

        {/* Twin Floating Rich-Teak Nightstands with Brass Drawer Pulls & Ceramic Lamps */}
        {[-layout.nightstandOffset, layout.nightstandOffset].map((nx) => (
          <group key={nx} position={[nx, 0, -0.72]}>
            <mesh position={[0, 0.42, 0]} castShadow receiveShadow renderOrder={2}>
              <boxGeometry args={[layout.nightstandWidth, 0.15, 0.38]} />
              <meshPhysicalMaterial
                map={richTeak?.map ?? null}
                roughnessMap={richTeak?.roughnessMap ?? null}
                bumpMap={richTeak?.bumpMap ?? null}
                bumpScale={0.022}
                roughness={0.42}
                clearcoat={0.12}
              />
            </mesh>
            {/* Brushed Brass Drawer Pull */}
            <mesh position={[0, 0.42, 0.2]} renderOrder={2}>
              <boxGeometry args={[0.14, 0.016, 0.022]} />
              <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
            </mesh>
            {/* Ceramic Lamp Base + Brass Collar */}
            <mesh position={[0, 0.58, -0.02]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.052, 0.078, 0.18, 16]} />
              <meshStandardMaterial color="#d8cfc0" roughness={0.55} metalness={0.06} />
            </mesh>
            <mesh position={[0, 0.68, -0.02]} renderOrder={2}>
              <cylinderGeometry args={[0.024, 0.028, 0.04, 10]} />
              <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
            </mesh>
            {/* Warm Glowing Linen Shade (both nightstands synced transiently to atm.interiorWarmth) */}
            <mesh position={[0, 0.76, -0.02]} material={bedsideLampMat} renderOrder={2}>
              <cylinderGeometry args={[0.085, 0.115, 0.17, 16]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ==================== 2. FLUTED RICH-TEAK & SMOKED-GLASS WARDROBE ==================== */}
      <group position={layout.wardrobePos} rotation={[0, layout.wardrobeRotY, 0]}>
        <mesh
          position={[0, 1.18, 0]}
          castShadow
          receiveShadow
          frustumCulled={false}
          renderOrder={2}
        >
          <boxGeometry args={[0.56, 2.36, 1.18]} />
          <meshPhysicalMaterial
            map={richTeak?.map ?? null}
            roughnessMap={richTeak?.roughnessMap ?? null}
            bumpMap={richTeak?.bumpMap ?? null}
            bumpScale={0.022}
            roughness={0.42}
            clearcoat={0.12}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Smoked Glass Display Panel + Brass Handles & Hanging Rail */}
        <mesh position={[0.29, 1.18, 0]} renderOrder={3}>
          <boxGeometry args={[0.02, 2.18, 1.06]} />
          <meshPhysicalMaterial
            color="#221e1a"
            transparent
            opacity={0.42}
            roughness={0.12}
            metalness={0.22}
          />
        </mesh>
        <mesh position={[0.31, 1.12, -0.05]} renderOrder={2}>
          <boxGeometry args={[0.02, 0.34, 0.018]} />
          <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
        </mesh>
        <mesh position={[0.31, 1.12, 0.05]} renderOrder={2}>
          <boxGeometry args={[0.02, 0.34, 0.018]} />
          <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
        </mesh>
        <mesh position={[0.08, 1.85, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.014, 0.014, 1.0, 10]} />
          <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
        </mesh>
      </group>

      {/* ==================== 3. RICH-TEAK WRITING DESK, RATTAN CHAIR & NUSANTARA COFFEE CORNER ==================== */}
      {layout.showDesk && (
      <group position={layout.deskPos}>
        <mesh position={[0, 0.74, 0]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[0.56, 0.06, 1.26]} />
          <meshPhysicalMaterial
            map={richTeak?.map ?? null}
            roughnessMap={richTeak?.roughnessMap ?? null}
            bumpMap={richTeak?.bumpMap ?? null}
            bumpScale={0.022}
            roughness={0.42}
            clearcoat={0.12}
          />
        </mesh>
        {[-0.54, 0.54].map((lz) => (
          <mesh key={lz} position={[0, 0.36, lz]} castShadow renderOrder={2}>
            <boxGeometry args={[0.46, 0.72, 0.04]} />
            <meshStandardMaterial color="#21252a" roughness={0.42} metalness={0.68} />
          </mesh>
        ))}
        {/* Sculpted Mid-Century Teak & Curved Rattan Desk Chair (Non-Boxy) */}
        <group position={[0.46, 0, 0.05]} rotation={[0, -Math.PI * 0.5, 0]}>
          <mesh geometry={chairGeos.chairLegs} castShadow renderOrder={2}>
            <meshPhysicalMaterial
              map={richTeak?.map ?? null}
              roughness={0.42}
              clearcoat={0.12}
            />
          </mesh>
          <mesh geometry={chairGeos.chairBackrest} castShadow renderOrder={2}>
            <meshStandardMaterial
              map={rattan?.map ?? null}
              bumpMap={rattan?.bumpMap ?? null}
              bumpScale={0.036}
              roughness={0.82}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={chairGeos.chairCushion} castShadow renderOrder={2}>
            <meshPhysicalMaterial
              map={boucle?.map ?? null}
              bumpMap={boucle?.bumpMap ?? null}
              bumpScale={0.03}
              color="#dfd7c8"
              roughness={0.9}
              sheen={0.45}
              sheenRoughness={0.75}
            />
          </mesh>
        </group>
        {/* Nusantara Espresso & Ceramic Cup Corner */}
        <group position={[-0.04, 0.77, -0.36]}>
          <mesh position={[0, 0.14, 0]} castShadow renderOrder={2}>
            <boxGeometry args={[0.22, 0.28, 0.18]} />
            <meshStandardMaterial color="#1c2024" roughness={0.32} metalness={0.76} />
          </mesh>
          <mesh position={[0.02, 0.04, 0.18]} renderOrder={2}>
            <cylinderGeometry args={[0.032, 0.026, 0.065, 12]} />
            <meshStandardMaterial color="#e8dfd1" roughness={0.36} />
          </mesh>
          <mesh position={[-0.04, 0.04, 0.26]} renderOrder={2}>
            <cylinderGeometry args={[0.032, 0.026, 0.065, 12]} />
            <meshStandardMaterial color="#b06a4a" roughness={0.42} />
          </mesh>
        </group>
      </group>
      )}

      {/* ==================== 4. PLUMP BOUCLÉ LOUNGE SOFA, COFFEE TABLE, IKAT RUG & TV CREDENZA ==================== */}
      <group position={layout.livingPos}>
        {tier !== "lagoon" ? (
          <>
            {/* Woven Flores Tenun Ikat Area Rug */}
            <mesh
              position={[0, 0.015, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
              frustumCulled={false}
              renderOrder={2}
            >
              <planeGeometry args={[2.8, 2.1]} />
              <meshStandardMaterial
                map={ikat?.map ?? null}
                roughnessMap={ikat?.roughnessMap ?? null}
                bumpMap={ikat?.bumpMap ?? null}
                bumpScale={0.018}
                roughness={0.94}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Plump Sculpted Cream Bouclé Lounge Sofa (Zero Boxy Edges!) */}
            <group position={[0, 0, -0.62]}>
              {/* Rich Teak Low Plinth Frame */}
              <mesh position={[0, 0.09, 0]} castShadow receiveShadow renderOrder={2}>
                <boxGeometry args={[2.32, 0.12, 0.92]} />
                <meshPhysicalMaterial
                  map={richTeak?.map ?? null}
                  roughness={0.42}
                  clearcoat={0.12}
                />
              </mesh>
              {/* Twin Vertex-Puffed Bouclé Seat Cushions */}
              {[-0.55, 0.55].map((sx) => (
                <mesh
                  key={`seat-${sx}`}
                  geometry={sofaSeatGeo}
                  position={[sx, 0.26, 0.02]}
                  castShadow
                  receiveShadow
                  renderOrder={2}
                >
                  <meshPhysicalMaterial
                    map={boucle?.map ?? null}
                    roughnessMap={boucle?.roughnessMap ?? null}
                    bumpMap={boucle?.bumpMap ?? null}
                    bumpScale={0.035}
                    color="#ffffff"
                    roughness={0.94}
                    sheen={0.4}
                    sheenRoughness={0.85}
                  />
                </mesh>
              ))}
              {/* Twin Vertex-Puffed Bouclé Backrest Cushions */}
              {[-0.54, 0.54].map((bx) => (
                <mesh
                  key={`back-${bx}`}
                  geometry={sofaBackGeo}
                  position={[bx, 0.56, -0.32]}
                  rotation={[-0.14, 0, 0]}
                  castShadow
                  receiveShadow
                  renderOrder={2}
                >
                  <meshPhysicalMaterial
                    map={boucle?.map ?? null}
                    roughnessMap={boucle?.roughnessMap ?? null}
                    bumpMap={boucle?.bumpMap ?? null}
                    bumpScale={0.035}
                    color="#f4efe6"
                    roughness={0.94}
                    sheen={0.4}
                    sheenRoughness={0.85}
                  />
                </mesh>
              ))}
              {/* Terracotta Accent Throw Pillow on Sofa Corner */}
              <mesh
                geometry={throwPillowGeo}
                position={[-0.82, 0.48, -0.14]}
                rotation={[0.28, 0.55, 0.14]}
                scale={[0.85, 0.85, 0.85]}
                castShadow
                renderOrder={2}
              >
                <meshPhysicalMaterial
                  map={linenWrinkle?.map ?? null}
                  bumpMap={linenWrinkle?.bumpMap ?? null}
                  bumpScale={0.03}
                  color="#9e543d"
                  roughness={0.9}
                  sheen={0.45}
                />
              </mesh>
            </group>

            {/* Organic Rounded Satin-Teak & Travertine Coffee Table + Tea Tray */}
            <group position={[0, 0, 0.34]}>
              <mesh position={[0, 0.32, 0]} castShadow receiveShadow renderOrder={2}>
                <cylinderGeometry args={[0.52, 0.5, 0.055, 28]} />
                <meshPhysicalMaterial
                  map={richTeak?.map ?? null}
                  roughnessMap={richTeak?.roughnessMap ?? null}
                  bumpMap={richTeak?.bumpMap ?? null}
                  bumpScale={0.022}
                  roughness={0.42}
                  clearcoat={0.14}
                />
              </mesh>
              <mesh position={[0, 0.15, 0]} castShadow renderOrder={2}>
                <cylinderGeometry args={[0.18, 0.24, 0.3, 18]} />
                <meshPhysicalMaterial
                  map={travertine?.map ?? null}
                  roughnessMap={travertine?.roughnessMap ?? null}
                  bumpMap={travertine?.bumpMap ?? null}
                  bumpScale={0.018}
                  roughness={0.36}
                  clearcoat={0.12}
                />
              </mesh>
              {/* Minimalist Ceramic Tea Tray & Pot */}
              <mesh position={[0.04, 0.36, -0.02]} renderOrder={2}>
                <cylinderGeometry args={[0.16, 0.16, 0.02, 18]} />
                <meshStandardMaterial color="#38302b" roughness={0.72} />
              </mesh>
              <mesh position={[0.02, 0.42, -0.02]} renderOrder={2}>
                <sphereGeometry args={[0.065, 14, 12]} />
                <meshStandardMaterial color="#ded2c0" roughness={0.38} />
              </mesh>
            </group>

            {/* Floating Rich-Teak Media Credenza with Brass Pulls + Dark-Glass TV */}
            <group position={layout.credenzaPos} rotation={[0, layout.credenzaRotY, 0]}>
              <mesh position={[0, 0.38, 0]} castShadow receiveShadow renderOrder={2}>
                <boxGeometry args={[2.1, 0.32, 0.4]} />
                <meshPhysicalMaterial
                  map={richTeak?.map ?? null}
                  roughnessMap={richTeak?.roughnessMap ?? null}
                  bumpMap={richTeak?.bumpMap ?? null}
                  bumpScale={0.022}
                  roughness={0.42}
                  clearcoat={0.12}
                />
              </mesh>
              {[-0.55, 0.55].map((hx) => (
                <mesh key={hx} position={[hx, 0.42, 0.21]} renderOrder={2}>
                  <boxGeometry args={[0.24, 0.016, 0.02]} />
                  <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
                </mesh>
              ))}
              <mesh position={[0, 1.05, -0.14]} castShadow renderOrder={2}>
                <boxGeometry args={[1.38, 0.78, 0.03]} />
                <meshPhysicalMaterial
                  color="#0e1217"
                  roughness={0.08}
                  metalness={0.35}
                  reflectivity={0.9}
                />
              </mesh>
            </group>
          </>
        ) : (
          /* Plump Bouclé Daybed & Travertine Side Table in Lagoon Deck Villa */
          <group>
            <mesh position={[0, 0.08, 0]} castShadow renderOrder={2}>
              <boxGeometry args={[1.14, 0.1, 0.8]} />
              <meshPhysicalMaterial map={richTeak?.map ?? null} roughness={0.42} clearcoat={0.12} />
            </mesh>
            <mesh
              geometry={lagoonDaybedGeo}
              position={[0, 0.24, 0]}
              castShadow
              receiveShadow
              renderOrder={2}
            >
              <meshPhysicalMaterial
                map={boucle?.map ?? null}
                roughnessMap={boucle?.roughnessMap ?? null}
                bumpMap={boucle?.bumpMap ?? null}
                bumpScale={0.035}
                color="#ffffff"
                roughness={0.94}
                sheen={0.4}
                sheenRoughness={0.85}
              />
            </mesh>
            <mesh position={[0.78, 0.3, 0.08]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.26, 0.24, 0.04, 20]} />
              <meshPhysicalMaterial map={richTeak?.map ?? null} roughness={0.42} clearcoat={0.14} />
            </mesh>
            <mesh position={[0.78, 0.14, 0.08]} renderOrder={2}>
              <cylinderGeometry args={[0.08, 0.11, 0.28, 14]} />
              <meshPhysicalMaterial map={travertine?.map ?? null} roughness={0.35} clearcoat={0.14} />
            </mesh>
          </group>
        )}
      </group>

      {/* ==================== 5. EN-SUITE SPA BATHROOM & CARVED TRAVERTINE SOAKING TUB ==================== */}
      <group
        name={`EnSuiteBathroom-${tier}`}
        position={layout.bathPos}
        rotation={[0, layout.bathRotY, 0]}
      >
        {/* Honed Travertine Bathroom Floor Slab */}
        <mesh
          position={[0, 0.014, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
          frustumCulled={false}
          renderOrder={2}
        >
          <planeGeometry args={[1.42, 2.38]} />
          <meshPhysicalMaterial
            map={travertine?.map ?? null}
            roughnessMap={travertine?.roughnessMap ?? null}
            bumpMap={travertine?.bumpMap ?? null}
            bumpScale={0.02}
            color="#ffffff"
            roughness={0.38}
            clearcoat={0.12}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Satin-Oiled Rich Teak-Slat Privacy Partition Screen (omitted on Lagoon which has a full architectural partition wall) */}
        {layout.showBathSlats &&
          [-0.95, -0.76, -0.57, -0.38, -0.19].map((sz) => (
            <mesh
              key={sz}
              position={[-0.68, 1.32, sz]}
              castShadow
              receiveShadow
              frustumCulled={false}
              renderOrder={2}
            >
              <boxGeometry args={[0.055, 2.64, 0.075]} />
              <meshPhysicalMaterial
                map={richTeak?.map ?? null}
                roughness={0.44}
                clearcoat={0.1}
              />
            </mesh>
          ))}

        {/* Floating Honed Travertine Stone Vanity Counter + Teak Lower Shelf */}
        <mesh
          position={[0.36, 0.82, -0.1]}
          castShadow
          receiveShadow
          frustumCulled={false}
          renderOrder={2}
        >
          <boxGeometry args={[0.52, 0.12, 1.04]} />
          <meshPhysicalMaterial
            map={travertine?.map ?? null}
            roughnessMap={travertine?.roughnessMap ?? null}
            bumpMap={travertine?.bumpMap ?? null}
            bumpScale={0.02}
            color="#ffffff"
            roughness={0.34}
            clearcoat={0.16}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0.36, 0.44, -0.1]} castShadow renderOrder={2}>
          <boxGeometry args={[0.44, 0.04, 0.98]} />
          <meshPhysicalMaterial map={richTeak?.map ?? null} roughness={0.44} clearcoat={0.1} />
        </mesh>

        {/* Sculpted Ceramic Vessel Basin (LatheGeometry) */}
        <mesh
          geometry={sinkGeo}
          position={[0.34, 0.88, -0.1]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          <meshPhysicalMaterial
            color="#f6f3ec"
            roughness={0.18}
            clearcoat={0.28}
            metalness={0.02}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Curved Wall-Mounted Brushed-Brass Vanity Faucet (TubeGeometry) */}
        <mesh
          geometry={wallFaucetGeo}
          position={[0.42, 0.96, -0.1]}
          rotation={[0, -Math.PI / 2, 0]}
          castShadow
          renderOrder={2}
        >
          <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
        </mesh>

        {/* Amber Glass Spa Amenity Bottles */}
        <mesh position={[0.38, 0.96, 0.25]} renderOrder={2}>
          <cylinderGeometry args={[0.028, 0.03, 0.14, 12]} />
          <meshPhysicalMaterial color="#8f4a16" transparent opacity={0.88} roughness={0.12} />
        </mesh>
        <mesh position={[0.42, 0.94, 0.33]} renderOrder={2}>
          <cylinderGeometry args={[0.022, 0.024, 0.1, 12]} />
          <meshPhysicalMaterial color="#a65a1e" transparent opacity={0.88} roughness={0.12} />
        </mesh>

        {/* Backlit Circular Mirror + Warm 2700K Emissive LED Halo */}
        <group position={[0.6, 1.54, -0.1]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh position={[0, 0, -0.015]} renderOrder={2}>
            <ringGeometry args={[0.34, 0.39, 36]} />
            <meshStandardMaterial
              ref={mirrorHaloMatRef}
              color="#fff2d6"
              emissive="#ffae52"
              emissiveIntensity={0.25}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>
          <mesh renderOrder={2}>
            <circleGeometry args={[0.35, 36]} />
            <meshStandardMaterial
              color="#d8e3e8"
              metalness={0.95}
              roughness={0.05}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>

        {/* Walk-In Rain Shower Zone */}
        <group position={[0.12, 0, -0.82]}>
          <mesh position={[0, 1.15, 0.38]} renderOrder={3}>
            <boxGeometry args={[0.92, 2.26, 0.025]} />
            <meshPhysicalMaterial
              color="#dcf4fa"
              transparent
              opacity={0.28}
              roughness={0.06}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0.1, 2.28, -0.05]} renderOrder={2}>
            <cylinderGeometry args={[0.016, 0.016, 0.34, 10]} />
            <meshStandardMaterial color="#1d2126" roughness={0.32} metalness={0.82} />
          </mesh>
          <mesh position={[0.1, 2.1, -0.05]} renderOrder={2}>
            <cylinderGeometry args={[0.16, 0.16, 0.025, 20]} />
            <meshStandardMaterial color="#1d2126" roughness={0.3} metalness={0.86} />
          </mesh>
          <mesh position={[0.1, 0.02, -0.18]} renderOrder={2}>
            <boxGeometry args={[0.62, 0.01, 0.06]} />
            <meshStandardMaterial color="#9aa3ab" roughness={0.28} metalness={0.86} />
          </mesh>
        </group>

        {/* SCULPTED FREESTANDING CARVED TRAVERTINE SOAKING TUB (48 radial segs, oriented cleanly clear of toilet bay) */}
        {layout.hasTub && (
          <group position={[-0.36, 0.02, 0.52]} rotation={[0, Math.PI * 0.5, 0]}>
            <mesh
              geometry={tubGeo}
              scale={[0.88, 1.0, 0.56]}
              castShadow
              receiveShadow
              renderOrder={2}
            >
              <meshPhysicalMaterial
                map={travertine?.map ?? null}
                roughnessMap={travertine?.roughnessMap ?? null}
                bumpMap={travertine?.bumpMap ?? null}
                bumpScale={0.018}
                color="#ffffff"
                roughness={0.32}
                clearcoat={0.18}
                clearcoatRoughness={0.22}
                metalness={0.02}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Brushed-Brass Overflow Slot inside Tub */}
            <mesh position={[0.37, 0.44, 0]} rotation={[0, Math.PI / 2, 0]} renderOrder={2}>
              <boxGeometry args={[0.075, 0.016, 0.014]} />
              <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
            </mesh>
            {/* Floor-Mounted Curved Gooseneck Brushed-Brass Tub Filler Faucet (TubeGeometry) */}
            <mesh geometry={tubFillerGeo} position={[0.52, 0, 0]} castShadow renderOrder={2}>
              <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
            </mesh>
            {/* Floor Brass Escutcheon Collar */}
            <mesh position={[0.52, 0.015, 0]} renderOrder={2}>
              <cylinderGeometry args={[0.045, 0.052, 0.03, 14]} />
              <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
            </mesh>
          </group>
        )}

        {/* Procedural Luxury Resort En-Suite Toilet (Porcelain Bowl, Concealed Cistern, Dual-Flush Plate, TP Holder & Jet Shower) */}
        <BathroomToilet position={[0.6, 0, 0.82]} rotationY={-Math.PI * 0.5} />

        {/* Rich-Teak Towel Ladder + Soft Rolled Linen Towels */}
        <group position={[-0.58, 0, -0.05]} rotation={[0, Math.PI * 0.48, 0.08]}>
          {[-0.18, 0.18].map((lx) => (
            <mesh key={lx} position={[lx, 0.85, 0]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.018, 0.018, 1.7, 10]} />
              <meshPhysicalMaterial map={richTeak?.map ?? null} roughness={0.44} clearcoat={0.1} />
            </mesh>
          ))}
          {[0.48, 0.88, 1.28].map((ly, idx) => (
            <group key={ly} position={[0, ly, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]} renderOrder={2}>
                <cylinderGeometry args={[0.012, 0.012, 0.36, 8]} />
                <meshPhysicalMaterial map={richTeak?.map ?? null} roughness={0.44} clearcoat={0.1} />
              </mesh>
              {idx > 0 && (
                <mesh position={[0, 0.03, 0.03]} rotation={[0, 0, Math.PI / 2]} renderOrder={2}>
                  <capsuleGeometry args={[0.048, 0.18, 6, 12]} />
                  <meshPhysicalMaterial
                    map={linenWrinkle?.map ?? null}
                    bumpMap={linenWrinkle?.bumpMap ?? null}
                    bumpScale={0.028}
                    color={idx === 1 ? "#f2ece1" : "#d8cebe"}
                    roughness={0.92}
                    sheen={0.42}
                  />
                </mesh>
              )}
            </group>
          ))}
        </group>

        {/* Warm Spa Bathroom Illumination (Hero POV detail light; clones use shared villa interior light + glowing mirror halo) */}
        {!isClusterClone && (
          <pointLight
            ref={bathLightRef}
            position={[0.1, 2.25, -0.05]}
            color="#ffcf8c"
            intensity={1.6}
            distance={7}
            decay={2}
          />
        )}
      </group>

      {/* ==================== 6. SHEER LINEN CURTAINS & RECESSED CEILING DOWNLIGHTS ==================== */}
      <mesh
        ref={curtainLeftRef}
        position={layout.curtainLeft}
        frustumCulled={false}
        renderOrder={3}
      >
        <planeGeometry args={[0.62, 2.66, 4, 8]} />
        <meshStandardMaterial
          map={linenWrinkle?.map ?? null}
          color="#f7f4ec"
          transparent
          opacity={0.46}
          roughness={0.95}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh
        ref={curtainRightRef}
        position={layout.curtainRight}
        frustumCulled={false}
        renderOrder={3}
      >
        <planeGeometry args={[0.62, 2.66, 4, 8]} />
        <meshStandardMaterial
          map={linenWrinkle?.map ?? null}
          color="#f7f4ec"
          transparent
          opacity={0.46}
          roughness={0.95}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      <group position={layout.ceilingCenter}>
        {[
          [-0.95, 0, -0.55],
          [0.95, 0, -0.55],
          [-0.95, 0, 0.55],
          [0.95, 0, 0.55],
        ].map(([dx, dy, dz], i) => (
          <mesh
            key={i}
            position={[dx, dy, dz]}
            rotation={[Math.PI / 2, 0, 0]}
            material={downlightMat}
            renderOrder={2}
          >
            <circleGeometry args={[0.07, 14]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
