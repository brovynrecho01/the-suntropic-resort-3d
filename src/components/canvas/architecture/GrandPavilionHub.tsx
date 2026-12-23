"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { GRAND_PAVILION } from "@/config/villas.config";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import { sampleSeabedHeight } from "@/lib/bathymetry";
import { getSculptedFurnitureGeos } from "@/lib/proceduralFurniture";
import {
  getBoucleFabricTextures,
  getConcreteTextures,
  getIkatRugTextures,
  getNaturalTeakRichTextures,
  getPavilionSignTexture,
  getReceptionPmsScreenTexture,
  getTeakTextures,
  getThatchStrawTextures,
  getTravertineStoneTextures,
  getWovenRattanTextures,
} from "@/lib/proceduralTextures";
import {
  buildEllipticalShellDeckGeos,
  buildSeashellCanopySystem,
  isInsideShellDeck,
  PAVILION_DECK_Y,
  sampleShellDeckPoint,
} from "@/lib/seashellPavilionGeo";
import { createVolumetricBeamMaterial } from "@/shaders/volumetricBeam";
import { useResortStore } from "@/store/useResortStore";
import { BollardLightGroup } from "./primitives/BollardLight";
import { PalmGrove, type PalmInstanceConfig } from "../vegetation/PalmTree";
import {
  TropicalBushCluster,
  type BushClusterConfig,
} from "../vegetation/TropicalBush";

const HUB_WORLD_POS: [number, number, number] = GRAND_PAVILION.position;
const DECK_Y = PAVILION_DECK_Y;

interface SpotlightSpec {
  offset: number;
  color: string;
  phase: number;
  isMover: boolean;
}

const STAGE_SPOTLIGHTS: SpotlightSpec[] = [
  { offset: -4.7, color: "#ffb347", phase: 0.0, isMover: false },
  { offset: -3.35, color: "#48dbfb", phase: 0.9, isMover: true },
  { offset: -2.0, color: "#ff6b6b", phase: 1.8, isMover: false },
  { offset: -0.68, color: "#ffb347", phase: 2.6, isMover: false },
  { offset: 0.68, color: "#48dbfb", phase: 3.4, isMover: false },
  { offset: 2.0, color: "#ff6b6b", phase: 4.1, isMover: false },
  { offset: 3.35, color: "#ffb347", phase: 5.0, isMover: true },
  { offset: 4.7, color: "#48dbfb", phase: 5.7, isMover: false },
];

// Parametric coastal coconut palms hugging the curved elliptical seashell perimeter
// (leaves North jetty entrance and East stage ocean backdrop unobstructed!)
const PALM_THETAS: Array<{ theta: number; h: number; lean: number; scale: number; seed: number }> = [
  { theta: 2.68, h: 7.4, lean: 1.8, scale: 1.08, seed: 1101 },
  { theta: 2.25, h: 6.1, lean: 1.45, scale: 0.94, seed: 1102 },
  { theta: 1.25, h: 6.8, lean: 1.6, scale: 1.0, seed: 1103 },
  { theta: 0.62, h: 7.5, lean: 1.85, scale: 1.08, seed: 1104 },
  { theta: -0.82, h: 7.2, lean: 1.7, scale: 1.04, seed: 1105 },
  { theta: -2.32, h: 7.3, lean: 1.75, scale: 1.06, seed: 1106 },
  { theta: -2.85, h: 6.4, lean: 1.55, scale: 0.96, seed: 1107 },
  { theta: 1.88, h: 6.2, lean: 1.4, scale: 0.92, seed: 1108 },
];

const HUB_PALMS: PalmInstanceConfig[] = PALM_THETAS.map((p) => {
  const [px, pz] = sampleShellDeckPoint(p.theta, 0.945);
  return {
    position: [px, DECK_Y + 0.48, pz],
    height: p.h,
    lean: p.lean,
    leanAngle: p.theta,
    scale: p.scale,
    seed: p.seed,
  };
});

const HUB_BUSHES: BushClusterConfig[] = [
  ...PALM_THETAS.map((p, idx) => {
    const [px, pz] = sampleShellDeckPoint(p.theta, 0.945);
    return {
      position: [px, DECK_Y + 0.46, pz] as [number, number, number],
      radius: 0.5,
      leafCount: 15,
      scale: 1.0,
      seed: 1201 + idx,
    };
  }),
  // Flanking North arrival threshold tropical planters
  { position: [-5.8, DECK_Y + 0.46, -21.2], radius: 0.46, leafCount: 14, scale: 0.94, seed: 1230 },
  { position: [5.8, DECK_Y + 0.46, -21.2], radius: 0.46, leafCount: 14, scale: 0.94, seed: 1231 },
  // Flanking Curved Reception Desk sculpted travertine floor planters
  { position: [-4.85, DECK_Y + 0.62, 13.45], radius: 0.36, leafCount: 18, scale: 0.92, seed: 1251 },
  { position: [4.85, DECK_Y + 0.62, 13.45], radius: 0.36, leafCount: 18, scale: 0.92, seed: 1252 },
];

/**
 * Reusable Welcome Lounge grouping featuring sculpted non-boxy mid-century
 * rattan armchairs, low-profile bouclé sofa, beveled travertine coffee table, and Flores Ikat rug.
 */
function WelcomeLoungeGrouping({
  position,
  rotationY = 0,
  boucle,
  rattan,
  teakRich,
  travertine,
  ikat,
}: {
  position: [number, number, number];
  rotationY?: number;
  boucle: ReturnType<typeof getBoucleFabricTextures> | null;
  rattan: ReturnType<typeof getWovenRattanTextures> | null;
  teakRich: ReturnType<typeof getNaturalTeakRichTextures> | null;
  travertine: ReturnType<typeof getTravertineStoneTextures> | null;
  ikat: ReturnType<typeof getIkatRugTextures> | null;
}) {
  const furn = useMemo(() => getSculptedFurnitureGeos(), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.015, 0]} receiveShadow renderOrder={2}>
        <boxGeometry args={[5.4, 0.03, 3.9]} />
        <meshStandardMaterial
          map={ikat?.map ?? null}
          bumpMap={ikat?.bumpMap ?? null}
          bumpScale={0.02}
          roughness={0.94}
        />
      </mesh>

      <group position={[0, 0, 1.25]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[3.2, 0.18, 0.98]} />
          <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.46} />
        </mesh>
        {[-1.0, 0, 1.0].map((sx) => (
          <mesh
            key={sx}
            geometry={furn.chairCushion}
            position={[sx, -0.1, 0.02]}
            scale={[2.15, 2.1, 1.9]}
            castShadow
            receiveShadow
            renderOrder={2}
          >
            <meshPhysicalMaterial
              map={boucle?.map ?? null}
              bumpMap={boucle?.bumpMap ?? null}
              bumpScale={0.03}
              color="#ece5d8"
              roughness={0.92}
              sheen={0.42}
            />
          </mesh>
        ))}
        {[-0.98, 0, 0.98].map((sx) => (
          <mesh
            key={`back-${sx}`}
            geometry={furn.chairCushion}
            position={[sx, 0.62, 0.32]}
            rotation={[Math.PI * 0.46, 0, 0]}
            scale={[2.1, 2.15, 1.1]}
            castShadow
            renderOrder={2}
          >
            <meshPhysicalMaterial
              map={boucle?.map ?? null}
              bumpMap={boucle?.bumpMap ?? null}
              bumpScale={0.03}
              color="#e6ddd0"
              roughness={0.92}
              sheen={0.42}
            />
          </mesh>
        ))}
      </group>

      {[-2.02, 2.02].map((ax, i) => (
        <group
          key={ax}
          position={[ax, 0, -0.22]}
          rotation={[0, i === 0 ? Math.PI * 0.42 : -Math.PI * 0.42, 0]}
          scale={[1.4, 1.06, 1.4]}
        >
          <mesh geometry={furn.chairLegs} castShadow renderOrder={2}>
            <meshPhysicalMaterial
              map={teakRich?.map ?? null}
              roughness={0.42}
              clearcoat={0.12}
            />
          </mesh>
          <mesh geometry={furn.chairBackrest} castShadow renderOrder={2}>
            <meshStandardMaterial
              map={rattan?.map ?? null}
              bumpMap={rattan?.bumpMap ?? null}
              bumpScale={0.036}
              roughness={0.82}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={furn.chairCushion} castShadow renderOrder={2}>
            <meshPhysicalMaterial
              map={boucle?.map ?? null}
              bumpMap={boucle?.bumpMap ?? null}
              bumpScale={0.03}
              color={i === 0 ? "#dfd7c8" : "#b36c52"}
              roughness={0.9}
              sheen={0.45}
            />
          </mesh>
        </group>
      ))}

      <group position={[0, 0, -0.15]}>
        <mesh
          geometry={furn.tablePedestal}
          scale={[1.18, 0.52, 1.18]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.46} />
        </mesh>
        <mesh
          geometry={furn.tableTop4}
          position={[0, 0.39, 0]}
          scale={[1.14, 1.0, 0.76]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          <meshPhysicalMaterial
            map={travertine?.map ?? null}
            bumpMap={travertine?.bumpMap ?? null}
            bumpScale={0.02}
            roughness={0.34}
            clearcoat={0.16}
          />
        </mesh>
        <mesh position={[0.16, 0.44, 0.05]} castShadow renderOrder={2}>
          <cylinderGeometry args={[0.13, 0.15, 0.05, 16]} />
          <meshStandardMaterial color="#d8cfc0" roughness={0.45} />
        </mesh>
        <mesh position={[-0.2, 0.5, -0.07]} castShadow renderOrder={2}>
          <cylinderGeometry args={[0.065, 0.095, 0.18, 14]} />
          <meshStandardMaterial color="#8f6745" roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * SCULPTURAL SEASHELL GRAND CENTRAL PAVILION (MAIN HUB) — [-22, 0, 30]
 * Phase 12 Landmark Redesign:
 * - Elliptical / softly scalloped coastal seashell floating deck (64m x 46m) with concentric travertine promenade
 * - 3 Overlapping abstract asymmetric sculptural seashell canopy vaults clad in procedural Alang-Alang thatchStraw PBR
 * - Layered feathered straw-fringe eave silhouette + 360 instanced straw-tuft edge clusters backlit at Dusk/Night
 * - 6 monumental inner-core concrete & V-twin glulam-teak piers + 18 tapered sweeping cantilever ribs + steel V-struts
 * - Interactive Curved Receptionist Desk clickable in 3D to launch the 4-Service Receptionist Hub
 */
export function GrandPavilionHub() {
  const pilingsRef = useRef<THREE.InstancedMesh | null>(null);
  const strawTuftsRef = useRef<THREE.InstancedMesh | null>(null);
  const plantersRef = useRef<THREE.InstancedMesh | null>(null);
  const slatsRef = useRef<THREE.InstancedMesh | null>(null);

  // Sculpted Dining & Bar InstancedMeshes
  const tableTop4Ref = useRef<THREE.InstancedMesh | null>(null);
  const tableTop6Ref = useRef<THREE.InstancedMesh | null>(null);
  const tablePedestalsRef = useRef<THREE.InstancedMesh | null>(null);
  const chairLegsRef = useRef<THREE.InstancedMesh | null>(null);
  const chairBacksRef = useRef<THREE.InstancedMesh | null>(null);
  const chairCushionsRef = useRef<THREE.InstancedMesh | null>(null);
  const lanternBasesRef = useRef<THREE.InstancedMesh | null>(null);
  const lanternGlobesRef = useRef<THREE.InstancedMesh | null>(null);
  const platesRef = useRef<THREE.InstancedMesh | null>(null);
  const wineGlassesRef = useRef<THREE.InstancedMesh | null>(null);
  const bottlesRef = useRef<THREE.InstancedMesh | null>(null);
  const barStoolLegsRef = useRef<THREE.InstancedMesh | null>(null);
  const barStoolSeatsRef = useRef<THREE.InstancedMesh | null>(null);
  const trussRef = useRef<THREE.InstancedMesh | null>(null);

  // Dynamic Dusk/Night Emissive Material & Light Refs (ZERO React re-renders)
  const coveMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const signBacklightMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const lanternGlobeMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const barPendantMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const grillGlowMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const planterUplightMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const receptionDeskAccentRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const stageLensMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const stageBeamMeshesRef = useRef<Array<THREE.Mesh | null>>([]);

  const hubWarmLight1Ref = useRef<THREE.PointLight | null>(null);
  const hubWarmLight2Ref = useRef<THREE.PointLight | null>(null);
  const barLightRef = useRef<THREE.PointLight | null>(null);
  const stageLightLeftRef = useRef<THREE.PointLight | null>(null);
  const stageLightRightRef = useRef<THREE.PointLight | null>(null);

  const atmoRef = useRef(createAtmosphereState());

  // Cached Procedural PBR Textures & Sculpted Geometries
  const teak = useMemo(() => (typeof document !== "undefined" ? getTeakTextures() : null), []);
  const concrete = useMemo(() => (typeof document !== "undefined" ? getConcreteTextures() : null), []);
  const teakRich = useMemo(() => (typeof document !== "undefined" ? getNaturalTeakRichTextures() : null), []);
  const travertine = useMemo(() => (typeof document !== "undefined" ? getTravertineStoneTextures() : null), []);
  const rattan = useMemo(() => (typeof document !== "undefined" ? getWovenRattanTextures() : null), []);
  const boucle = useMemo(() => (typeof document !== "undefined" ? getBoucleFabricTextures() : null), []);
  const ikat = useMemo(() => (typeof document !== "undefined" ? getIkatRugTextures() : null), []);
  const thatch = useMemo(() => (typeof document !== "undefined" ? getThatchStrawTextures() : null), []);
  const signTex = useMemo(() => (typeof document !== "undefined" ? getPavilionSignTexture() : null), []);
  const pmsTex = useMemo(() => (typeof document !== "undefined" ? getReceptionPmsScreenTexture() : null), []);
  const furn = useMemo(() => getSculptedFurnitureGeos(), []);

  // Build Elliptical Seashell Podiums & Parametric Asymmetric Shell Canopy System
  const deckGeos = useMemo(() => buildEllipticalShellDeckGeos(), []);
  const canopy = useMemo(() => buildSeashellCanopySystem(), []);

  // Custom GLSL Volumetric Stage Spotlight Materials
  const volumetricBeamMats = useMemo(
    () =>
      STAGE_SPOTLIGHTS.map((s) =>
        createVolumetricBeamMaterial(s.color, s.phase * 1.7)
      ),
    []
  );

  // Tapered organic straw tuft cone geometry for instanced eave feathering
  const strawTuftGeo = useMemo(() => {
    const g = new THREE.ConeGeometry(0.5, 1.0, 5, 1, false);
    g.rotateX(Math.PI); // tip pointing downward/outward cleanly
    return g;
  }, []);

  useEffect(() => {
    return () => {
      deckGeos.marineFoundationGeo.dispose();
      deckGeos.mainTeakDeckGeo.dispose();
      deckGeos.darkBorderGeo.dispose();
      deckGeos.travertineInlayGeo.dispose();
      canopy.outerThatchGeo.dispose();
      canopy.innerTimberVaultGeo.dispose();
      canopy.thatchEaveFringeGeo.dispose();
      canopy.cantileverRibsGeo.dispose();
      canopy.coveLightTubesGeo.dispose();
      strawTuftGeo.dispose();
      volumetricBeamMats.forEach((m) => m.dispose());
    };
  }, [deckGeos, canopy, strawTuftGeo, volumetricBeamMats]);

  // Pavilion exterior click focuses Paviliun Utama
  const onClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    const store = useResortStore.getState();
    if (store.viewMode === "pov") return;
    e.stopPropagation();
    store.selectPavilion();
  }, []);

  const onPointerOver = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (useResortStore.getState().viewMode === "pov") return;
    e.stopPropagation();
    if (typeof document !== "undefined") document.body.style.cursor = "pointer";
  }, []);

  const onPointerOut = useCallback(() => {
    if (typeof document !== "undefined") document.body.style.cursor = "auto";
  }, []);

  // Interactive Reception Desk click: opens the 4-Service Receptionist Hub (works in Exterior & POV!)
  const onReceptionClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const store = useResortStore.getState();
    if (store.selectedDestination !== "grand-pavilion") {
      store.selectPavilion();
    }
    store.openReceptionHub("reservation");
  }, []);

  const onReceptionOver = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (typeof document !== "undefined") document.body.style.cursor = "pointer";
  }, []);

  // Precompute ALL instanced matrices inside the elliptical seashell plan
  const instances = useMemo(() => {
    const dummy = new THREE.Object3D();

    // 1. Marine concrete pilings strictly inside the elliptical shell deck + perimeter ring
    const pilingMats: THREE.Matrix4[] = [];
    const addPiling = (x: number, z: number) => {
      const wx = HUB_WORLD_POS[0] + x;
      const wz = HUB_WORLD_POS[2] + z;
      const seabedY = sampleSeabedHeight(wx, wz) - 0.6;
      const topY = DECK_Y - 0.25;
      const h = Math.max(1.8, topY - seabedY);
      dummy.position.set(x, seabedY + h * 0.5, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      pilingMats.push(dummy.matrix.clone());
    };

    for (let x = -28; x <= 28; x += 6.2) {
      for (let z = -19; z <= 19; z += 6.2) {
        if (isInsideShellDeck(x, z, 0.88)) {
          addPiling(x, z);
        }
      }
    }
    for (let i = 0; i < 24; i++) {
      const theta = (i / 24) * Math.PI * 2;
      const [px, pz] = sampleShellDeckPoint(theta, 0.94);
      addPiling(px, pz);
    }

    // 2. Curved perimeter planter pods hugging the elliptical edge
    const planterMats: THREE.Matrix4[] = [];
    for (const p of PALM_THETAS) {
      const [px, pz] = sampleShellDeckPoint(p.theta, 0.945);
      dummy.position.set(px, DECK_Y + 0.26, pz);
      dummy.rotation.set(0, -p.theta + Math.PI * 0.5, 0);
      dummy.scale.set(2.35, 0.52, 1.55);
      dummy.updateMatrix();
      planterMats.push(dummy.matrix.clone());
    }
    for (const ax of [-5.8, 5.8]) {
      dummy.position.set(ax, DECK_Y + 0.26, -21.2);
      dummy.rotation.set(0, ax < 0 ? 0.18 : -0.18, 0);
      dummy.scale.set(2.6, 0.52, 1.25);
      dummy.updateMatrix();
      planterMats.push(dummy.matrix.clone());
    }

    // 3. Architectural vertical timber slats (Curved Reception Feature Screen + East-Wing Stage Open Backdrop)
    const slatMats: THREE.Matrix4[] = [];
    // Curved freestanding reception feature arc echoing the shell ellipse
    for (let i = 0; i < 36; i++) {
      const frac = i / 35 - 0.5; // -0.5 -> +0.5
      const sx = frac * 8.6;
      const curveZ = 16.55 - frac * frac * 2.1;
      const yaw = Math.atan2(-frac * 4.2, 8.6);
      dummy.position.set(sx, DECK_Y + 1.18, curveZ);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(0.08, 2.36, 0.14);
      dummy.updateMatrix();
      slatMats.push(dummy.matrix.clone());
    }
    // East-Wing Stage open acoustic backdrop (x = +24.3, z: -7.1 -> +3.9, generous gaps for ocean backdrop!)
    for (let i = 0; i < 26; i++) {
      const sz = -7.1 + (i / 25) * 11.0;
      const norm = (sz + 1.6) / 5.5;
      const h = 2.75 + Math.cos(norm * Math.PI * 0.5) * 0.45;
      dummy.position.set(24.3, DECK_Y + 0.65 + h * 0.5, sz);
      dummy.rotation.set(0, Math.PI * 0.5, 0);
      dummy.scale.set(0.085, h, 0.13);
      dummy.updateMatrix();
      slatMats.push(dummy.matrix.clone());
    }

    // 4. Zone C — Grand Restaurant Dining Grid neatly bounded inside the elliptical core (clear of piers & arrival axis)
    const tableTop4Mats: THREE.Matrix4[] = [];
    const tableTop6Mats: THREE.Matrix4[] = [];
    const tablePedestalMats: THREE.Matrix4[] = [];
    const chairLegMats: THREE.Matrix4[] = [];
    const chairBackMats: THREE.Matrix4[] = [];
    const chairCushionMats: THREE.Matrix4[] = [];
    const chairCushionColors: THREE.Color[] = [];
    const lanternBaseMats: THREE.Matrix4[] = [];
    const lanternGlobeMats: THREE.Matrix4[] = [];
    const plateMats: THREE.Matrix4[] = [];
    const wineGlassMats: THREE.Matrix4[] = [];

    const cushionPalette = [
      new THREE.Color("#dfd7c8"),
      new THREE.Color("#e6dfd2"),
      new THREE.Color("#b0684d"),
    ];

    const addSculptedDiningChair = (
      cx: number,
      cz: number,
      rotY: number,
      colorIdx: number
    ) => {
      dummy.position.set(cx, DECK_Y, cz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      const mat = dummy.matrix.clone();
      chairLegMats.push(mat);
      chairBackMats.push(mat);
      chairCushionMats.push(mat);
      chairCushionColors.push(
        cushionPalette[colorIdx % 5 === 0 ? 2 : colorIdx % 2]
      );
    };

    let chairCounter = 0;
    const addDiningSet = (tx: number, tz: number, seats: 4 | 6) => {
      dummy.position.set(tx, DECK_Y + 0.76, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      if (seats === 6) {
        tableTop6Mats.push(dummy.matrix.clone());
      } else {
        tableTop4Mats.push(dummy.matrix.clone());
      }

      const pedOffsets = seats === 6 ? [-0.62, 0.62] : [0];
      for (const px of pedOffsets) {
        dummy.position.set(tx + px, DECK_Y, tz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tablePedestalMats.push(dummy.matrix.clone());
      }

      dummy.position.set(tx, DECK_Y + 0.84, tz);
      dummy.scale.set(0.09, 0.1, 0.09);
      dummy.updateMatrix();
      lanternBaseMats.push(dummy.matrix.clone());

      dummy.position.set(tx, DECK_Y + 0.96, tz);
      dummy.scale.set(0.075, 0.14, 0.075);
      dummy.updateMatrix();
      lanternGlobeMats.push(dummy.matrix.clone());

      if (seats === 4) {
        const offsets: Array<[number, number, number, number, number, number, number]> = [
          [0, -0.94, 0, 0, -0.45, 0.16, -0.34],
          [0, 0.94, Math.PI, 0, 0.45, -0.16, 0.34],
          [-0.94, 0, Math.PI * 0.5, -0.45, 0, -0.34, -0.16],
          [0.94, 0, -Math.PI * 0.5, 0.45, 0, 0.34, 0.16],
        ];
        for (const [ox, oz, ry, px, pz, gx, gz] of offsets) {
          addSculptedDiningChair(tx + ox, tz + oz, ry, chairCounter++);
          dummy.position.set(tx + px, DECK_Y + 0.805, tz + pz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.24, 0.025, 0.24);
          dummy.updateMatrix();
          plateMats.push(dummy.matrix.clone());

          dummy.position.set(tx + gx, DECK_Y + 0.79, tz + gz);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          wineGlassMats.push(dummy.matrix.clone());
        }
      } else {
        for (const sx of [-0.68, 0, 0.68]) {
          addSculptedDiningChair(tx + sx, tz - 0.86, 0, chairCounter++);
          addSculptedDiningChair(tx + sx, tz + 0.86, Math.PI, chairCounter++);
          for (const sz of [-0.36, 0.36]) {
            dummy.position.set(tx + sx, DECK_Y + 0.805, tz + sz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(0.24, 0.025, 0.24);
            dummy.updateMatrix();
            plateMats.push(dummy.matrix.clone());

            dummy.position.set(tx + sx + 0.15, DECK_Y + 0.79, tz + sz * 0.78);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            wineGlassMats.push(dummy.matrix.clone());
          }
        }
      }
    };

    const rowsZ = [-8.4, -3.1, 2.2, 7.2];
    const colsX: Array<{ x: number; seats: 4 | 6 }> = [
      { x: -8.6, seats: 4 },
      { x: -3.8, seats: 6 },
      { x: 3.8, seats: 6 },
      { x: 8.8, seats: 4 },
      { x: 13.4, seats: 4 },
    ];
    for (const rz of rowsZ) {
      for (const col of colsX) {
        if (!isInsideShellDeck(col.x, rz, 0.78)) continue;
        // Skip if close to any inner core structural pier
        const nearPier = canopy.corePiers.some(
          (p) => Math.hypot(p.x - col.x, p.z - rz) < 3.0
        );
        if (nearPier) continue;
        addDiningSet(col.x, rz, col.seats);
      }
    }

    // 5. Zone B — 12 Sculpted Bar Stools + 36 Backlit Bottles (cleanly inside West elliptical arc)
    const barStoolLegMats: THREE.Matrix4[] = [];
    const barStoolSeatMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 8; i++) {
      const sz = -2.2 + i * 1.18;
      dummy.position.set(-14.1, DECK_Y, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      barStoolLegMats.push(dummy.matrix.clone());
      barStoolSeatMats.push(dummy.matrix.clone());
    }
    for (let i = 0; i < 4; i++) {
      const sx = -15.8 - i * 1.24;
      dummy.position.set(sx, DECK_Y, 8.65);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      barStoolLegMats.push(dummy.matrix.clone());
      barStoolSeatMats.push(dummy.matrix.clone());
    }

    const bottleMats: THREE.Matrix4[] = [];
    const bottleColors: THREE.Color[] = [];
    const bottlePalette = [
      new THREE.Color("#d98b2b"),
      new THREE.Color("#2e8b57"),
      new THREE.Color("#c94a29"),
      new THREE.Color("#d7eef2"),
    ];
    for (let tier = 0; tier < 3; tier++) {
      for (let b = 0; b < 12; b++) {
        const bz = -1.6 + b * 0.54;
        const by = DECK_Y + 1.22 + tier * 0.54;
        const bh = 0.24 + ((b + tier) % 3) * 0.05;
        dummy.position.set(-20.4, by + bh * 0.5, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.08, bh, 0.08);
        dummy.updateMatrix();
        bottleMats.push(dummy.matrix.clone());
        bottleColors.push(bottlePalette[(b + tier * 2) % bottlePalette.length]);
      }
    }

    // 6. Zone D — Matte-Black Overhead Stage Box-Truss Rig (stage-local space)
    const trussMats: THREE.Matrix4[] = [];
    const stageTopLocalY = 0.65;
    const trussTopLocalY = 4.32;
    const towerH = trussTopLocalY - stageTopLocalY;
    for (const sx of [-5.5, 5.5]) {
      for (const sz of [2.3, -2.3]) {
        for (const ox of [-0.14, 0.14]) {
          dummy.position.set(sx + ox, stageTopLocalY + towerH * 0.5, sz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.06, towerH, 0.06);
          dummy.updateMatrix();
          trussMats.push(dummy.matrix.clone());
        }
      }
    }
    for (const sz of [2.3, -2.3]) {
      for (const oy of [-0.16, 0.16]) {
        dummy.position.set(0, trussTopLocalY + oy, sz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(11.4, 0.06, 0.06);
        dummy.updateMatrix();
        trussMats.push(dummy.matrix.clone());
      }
      for (let i = 0; i < 16; i++) {
        const lx = -5.1 + (i / 15) * 10.2;
        dummy.position.set(lx, trussTopLocalY, sz);
        dummy.rotation.set(0, 0, i % 2 === 0 ? 0.65 : -0.65);
        dummy.scale.set(0.035, 0.42, 0.035);
        dummy.updateMatrix();
        trussMats.push(dummy.matrix.clone());
      }
    }
    for (const sx of [-5.5, 5.5]) {
      dummy.position.set(sx, trussTopLocalY, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.06, 0.06, 4.8);
      dummy.updateMatrix();
      trussMats.push(dummy.matrix.clone());
    }

    // 7. Elliptical waterfront deck bollards following the shell perimeter arc
    const bollardPos: Array<[number, number, number]> = [];
    const bollardCount = 26;
    for (let i = 0; i < bollardCount; i++) {
      const theta = (i / bollardCount) * Math.PI * 2;
      const [bx, bz] = sampleShellDeckPoint(theta, 0.968);
      // Leave wide unobstructed arrival threshold at North jetty junction
      if (bz < -20.0 && Math.abs(bx) < 3.4) continue;
      bollardPos.push([bx, DECK_Y, bz]);
    }

    return {
      pilingMats,
      planterMats,
      slatMats,
      tableTop4Mats,
      tableTop6Mats,
      tablePedestalMats,
      chairLegMats,
      chairBackMats,
      chairCushionMats,
      chairCushionColors,
      lanternBaseMats,
      lanternGlobeMats,
      plateMats,
      wineGlassMats,
      barStoolLegMats,
      barStoolSeatMats,
      bottleMats,
      bottleColors,
      trussMats,
      bollardPos,
    };
  }, [canopy.corePiers]);

  useEffect(() => {
    const upload = (
      ref: React.RefObject<THREE.InstancedMesh | null>,
      mats: THREE.Matrix4[],
      colors?: THREE.Color[]
    ) => {
      const mesh = ref.current;
      if (!mesh) return;
      mats.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        if (colors && colors[i]) mesh.setColorAt(i, colors[i]);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    upload(pilingsRef, instances.pilingMats);
    upload(strawTuftsRef, canopy.strawTuftMatrices);
    upload(plantersRef, instances.planterMats);
    upload(slatsRef, instances.slatMats);
    upload(tableTop4Ref, instances.tableTop4Mats);
    upload(tableTop6Ref, instances.tableTop6Mats);
    upload(tablePedestalsRef, instances.tablePedestalMats);
    upload(chairLegsRef, instances.chairLegMats);
    upload(chairBacksRef, instances.chairBackMats);
    upload(chairCushionsRef, instances.chairCushionMats, instances.chairCushionColors);
    upload(lanternBasesRef, instances.lanternBaseMats);
    upload(lanternGlobesRef, instances.lanternGlobeMats);
    upload(platesRef, instances.plateMats);
    upload(wineGlassesRef, instances.wineGlassMats);
    upload(barStoolLegsRef, instances.barStoolLegMats);
    upload(barStoolSeatsRef, instances.barStoolSeatMats);
    upload(bottlesRef, instances.bottleMats, instances.bottleColors);
    upload(trussRef, instances.trussMats);
  }, [instances, canopy.strawTuftMatrices]);

  // Curved Reception Counter arc segments (9 smoothly curving fluted-teak & travertine sections)
  const receptionArcSegments = useMemo(() => {
    const segs: Array<{ x: number; z: number; yaw: number }> = [];
    const count = 9;
    for (let i = 0; i < count; i++) {
      const frac = i / (count - 1) - 0.5; // -0.5 -> +0.5
      const x = frac * 8.1;
      const z = 13.95 - frac * frac * 2.05;
      const yaw = Math.atan2(-frac * 4.1, 8.1);
      segs.push({ x, z, yaw });
    }
    return segs;
  }, []);

  // Transient 60 FPS Dusk/Night lighting, cantilevered shell uplighting & silky GLSL volumetric stage spotlights
  useFrame((state) => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    const t = state.clock.elapsedTime;

    const warmth = atmo.interiorWarmth;
    const stageActive = atmo.firepitActive;

    if (coveMatRef.current) coveMatRef.current.emissiveIntensity = warmth * 3.1;
    if (signBacklightMatRef.current)
      signBacklightMatRef.current.emissiveIntensity = 0.25 + warmth * 2.6;
    if (receptionDeskAccentRef.current)
      receptionDeskAccentRef.current.emissiveIntensity = 0.2 + warmth * 2.4;
    if (lanternGlobeMatRef.current)
      lanternGlobeMatRef.current.emissiveIntensity = warmth * 3.4;
    for (const um of planterUplightMatsRef.current) {
      if (um) um.emissiveIntensity = warmth * 2.6;
    }
    for (const pm of barPendantMatsRef.current) {
      if (pm) pm.emissiveIntensity = warmth * 3.5;
    }
    if (grillGlowMatRef.current) {
      grillGlowMatRef.current.emissiveIntensity =
        (0.55 + Math.sin(t * 6.5) * 0.12) * (0.35 + warmth * 2.2);
    }

    if (hubWarmLight1Ref.current)
      hubWarmLight1Ref.current.intensity = warmth * 36.0;
    if (hubWarmLight2Ref.current)
      hubWarmLight2Ref.current.intensity = warmth * 32.0;
    if (barLightRef.current) barLightRef.current.intensity = warmth * 26.0;
    if (stageLightLeftRef.current)
      stageLightLeftRef.current.intensity = stageActive * 24.0;
    if (stageLightRightRef.current)
      stageLightRightRef.current.intensity = stageActive * 24.0;

    for (let i = 0; i < STAGE_SPOTLIGHTS.length; i++) {
      const spec = STAGE_SPOTLIGHTS[i];
      const pulse = 0.84 + 0.16 * Math.sin(t * 1.9 + spec.phase);

      const lensMat = stageLensMatsRef.current[i];
      if (lensMat) {
        lensMat.emissiveIntensity = stageActive * 3.8 * pulse;
      }

      const beamMat = volumetricBeamMats[i];
      const beamMesh = stageBeamMeshesRef.current[i];
      if (beamMat && beamMesh) {
        beamMesh.visible = stageActive > 0.015;
        beamMat.uniforms.uTime.value = t;
        beamMat.uniforms.uIntensity.value = stageActive * pulse;
        if (stageActive > 0.015) {
          const sweepAmp = spec.isMover ? 0.24 : 0.06;
          const sweepSpeed = spec.isMover ? 0.55 : 0.35;
          beamMesh.rotation.z = Math.sin(t * sweepSpeed + spec.phase) * sweepAmp;
          beamMesh.rotation.x =
            0.38 + Math.cos(t * 0.48 + spec.phase * 1.2) * (sweepAmp * 0.45);
        }
      }
    }
  });

  return (
    <group
      name="GrandPavilionHub"
      position={HUB_WORLD_POS}
      onClick={onClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      {/* ==================== 1. ELLIPTICAL SEASHELL FLOATING PODIUM ==================== */}
      {/* Lower submerged marine basalt foundation ring */}
      <mesh
        geometry={deckGeos.marineFoundationGeo}
        receiveShadow
        renderOrder={2}
      >
        <meshStandardMaterial
          map={concrete?.map ?? null}
          color="#322820"
          roughness={0.9}
        />
      </mesh>

      {/* Main sweeping elliptical varnished teak deck */}
      <mesh
        geometry={deckGeos.mainTeakDeckGeo}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <meshStandardMaterial
          map={teak?.map ?? null}
          roughnessMap={teak?.roughnessMap ?? null}
          bumpMap={teak?.bumpMap ?? null}
          bumpScale={0.018}
          color="#d9be9c"
          roughness={0.8}
          metalness={0.02}
        />
      </mesh>

      {/* Concentric recessed dark teak architectural accent border */}
      <mesh geometry={deckGeos.darkBorderGeo} receiveShadow renderOrder={2}>
        <meshStandardMaterial
          map={teakRich?.map ?? null}
          color="#5c3a1f"
          roughness={0.58}
        />
      </mesh>

      {/* Concentric honed travertine stone promenade & dining floor */}
      <mesh
        geometry={deckGeos.travertineInlayGeo}
        receiveShadow
        renderOrder={2}
      >
        <meshPhysicalMaterial
          map={travertine?.map ?? null}
          roughnessMap={travertine?.roughnessMap ?? null}
          bumpMap={travertine?.bumpMap ?? null}
          bumpScale={0.016}
          color="#ebe3d5"
          roughness={0.4}
          clearcoat={0.14}
        />
      </mesh>

      {/* Broad North Arrival Threshold Step seamlessly linking JettyDock (y=1.15) into Elliptical Deck (y=0.85) */}
      <group name="NorthJettyArrivalStep" position={[0, DECK_Y, -22.65]}>
        <mesh position={[0, 0.14, -0.35]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[4.6, 0.28, 1.35]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#d6b995" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.07, 0.55]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[5.2, 0.14, 0.72]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#d6b995" roughness={0.78} />
        </mesh>
      </group>

      {/* Marine Concrete Pilings strictly anchored inside elliptical footprint */}
      <instancedMesh
        ref={pilingsRef}
        args={[undefined, undefined, instances.pilingMats.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <cylinderGeometry args={[0.21, 0.25, 1, 10]} />
        <meshStandardMaterial map={concrete?.map ?? null} color="#8c8378" roughness={0.9} />
      </instancedMesh>

      {/* ==================== 2. SCULPTURAL ASYMMETRIC SEASHELL CANOPY ROOF & THATCH FRINGE ==================== */}
      {/* Outer Alang-Alang / Natural Straw Cladding across all 3 overlapping fluted seashell vaults */}
      <mesh
        geometry={canopy.outerThatchGeo}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <meshStandardMaterial
          map={thatch?.map ?? null}
          roughnessMap={thatch?.roughnessMap ?? null}
          bumpMap={thatch?.bumpMap ?? null}
          bumpScale={0.048}
          color="#d2b684"
          roughness={0.94}
          metalness={0.0}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Smooth Warm Laminated Timber Interior Seashell Vault Soffit (visible looking up in POV!) */}
      <mesh
        geometry={canopy.innerTimberVaultGeo}
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <meshStandardMaterial
          map={teakRich?.map ?? null}
          roughnessMap={teakRich?.roughnessMap ?? null}
          bumpMap={teakRich?.bumpMap ?? null}
          bumpScale={0.022}
          color="#b88454"
          roughness={0.58}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Layered Feathered Straw / Jerami Fringe Skirt tracing 100% of every sweeping shell canopy eave */}
      <mesh
        geometry={canopy.thatchEaveFringeGeo}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <meshStandardMaterial
          map={thatch?.map ?? null}
          roughnessMap={thatch?.roughnessMap ?? null}
          bumpMap={thatch?.bumpMap ?? null}
          bumpScale={0.052}
          color="#c8aa76"
          roughness={0.96}
          metalness={0.0}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 360 Instanced Delicate Straw-Tuft Edge Clusters creating authentic feathered silhouette against sky */}
      <instancedMesh
        ref={strawTuftsRef}
        args={[strawTuftGeo, undefined, canopy.strawTuftMatrices.length]}
        castShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <meshStandardMaterial
          map={thatch?.map ?? null}
          color="#c4a46d"
          roughness={0.96}
          metalness={0.0}
        />
      </instancedMesh>

      {/* ==================== 3. BOLD STRUCTURAL CANTILEVER RIBS, CORE PIERS & STEEL V-STRUTS ==================== */}
      {/* 18 Sweeping Tapered Glulam-Teak Cantilever Ribs & Concentric Structural Ring Ties */}
      <mesh
        geometry={canopy.cantileverRibsGeo}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <meshPhysicalMaterial
          map={teakRich?.map ?? null}
          roughnessMap={teakRich?.roughnessMap ?? null}
          bumpMap={teakRich?.bumpMap ?? null}
          bumpScale={0.024}
          color="#6d4322"
          roughness={0.48}
          clearcoat={0.12}
        />
      </mesh>

      {/* Warm Indirect Architectural Uplighting Cove Strips along Cantilever Ribs & Eave Arcs */}
      <mesh
        geometry={canopy.coveLightTubesGeo}
        frustumCulled={false}
        renderOrder={2}
      >
        <meshStandardMaterial
          ref={coveMatRef}
          color="#fff4de"
          emissive="#ffae52"
          emissiveIntensity={0}
          toneMapped={false}
        />
      </mesh>

      {/* 6 Heavy Anchored Inner-Core Structural Piers (Tapered Concrete Base + V-Twin Glulam Arms + Steel Pin Collars) */}
      <group name="CoreCantileverPiers">
        {canopy.corePiers.map((pier, idx) => {
          const pierH = pier.topY - DECK_Y;
          const armH = pierH - 1.35;
          const midY = DECK_Y + 1.35 + armH * 0.5;
          return (
            <group key={idx} position={[pier.x, 0, pier.z]}>
              {/* Heavy Tapered Board-Formed Concrete Structural Anchor Pedestal */}
              <mesh position={[0, DECK_Y + 0.72, 0]} castShadow receiveShadow renderOrder={2}>
                <cylinderGeometry args={[0.56, 0.78, 1.44, 12]} />
                <meshStandardMaterial
                  map={concrete?.map ?? null}
                  bumpMap={concrete?.bumpMap ?? null}
                  bumpScale={0.025}
                  color="#dbd3c6"
                  roughness={0.86}
                />
              </mesh>
              {/* Brushed Dark-Steel Base Pin-Joint Collar */}
              <mesh position={[0, DECK_Y + 1.48, 0]} castShadow renderOrder={2}>
                <cylinderGeometry args={[0.62, 0.62, 0.24, 12]} />
                <meshStandardMaterial color="#1f2329" roughness={0.36} metalness={0.84} />
              </mesh>
              {/* Sculpted V-Twin Laminated Glulam-Teak Structural Columns spreading toward shell vault */}
              {[-1, 1].map((side) => {
                const topX = pier.armDirX * 0.9 + side * pier.armSpread * 0.48;
                const topZ = pier.armDirZ * 0.9 - side * pier.armSpread * 0.22;
                const tiltZ = -Math.atan2(topX, armH);
                const tiltX = Math.atan2(topZ, armH);
                const len = Math.hypot(topX, armH, topZ);
                return (
                  <mesh
                    key={side}
                    position={[topX * 0.5, midY, topZ * 0.5]}
                    rotation={[tiltX, 0, tiltZ]}
                    castShadow
                    receiveShadow
                    renderOrder={2}
                  >
                    <cylinderGeometry args={[0.24, 0.32, len, 10]} />
                    <meshPhysicalMaterial
                      map={teakRich?.map ?? null}
                      bumpMap={teakRich?.bumpMap ?? null}
                      bumpScale={0.022}
                      color="#6f4626"
                      roughness={0.48}
                      clearcoat={0.12}
                    />
                  </mesh>
                );
              })}
              {/* Upper Brushed Dark-Steel Tension Collar Ring */}
              <mesh position={[pier.armDirX * 0.45, DECK_Y + 3.4, pier.armDirZ * 0.45]} castShadow renderOrder={2}>
                <cylinderGeometry args={[0.52, 0.52, 0.22, 12]} />
                <meshStandardMaterial color="#1f2329" roughness={0.34} metalness={0.85} />
              </mesh>
            </group>
          );
        })}

        {/* Angled Brushed Dark-Steel Cantilever V-Strut Braces launching from Core Piers to Long-Span Ribs */}
        {canopy.vStruts.map((strut, idx) => {
          const fromV = new THREE.Vector3(...strut.from);
          const toV = new THREE.Vector3(...strut.to);
          const mid = fromV.clone().add(toV).multiplyScalar(0.5);
          const dir = toV.clone().sub(fromV);
          const len = dir.length();
          const quat = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            dir.clone().normalize()
          );
          return (
            <mesh
              key={idx}
              position={[mid.x, mid.y, mid.z]}
              quaternion={quat}
              castShadow
              renderOrder={2}
            >
              <cylinderGeometry args={[0.095, 0.135, len, 8]} />
              <meshStandardMaterial color="#1e2228" roughness={0.34} metalness={0.84} />
            </mesh>
          );
        })}
      </group>

      {/* Perimeter Curved Planters, Palms, Bushes & Elliptical Waterfront Bollards */}
      <instancedMesh
        ref={plantersRef}
        args={[undefined, undefined, instances.planterMats.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial map={concrete?.map ?? null} color="#dad3c7" roughness={0.86} />
      </instancedMesh>
      <PalmGrove palms={HUB_PALMS} />
      <TropicalBushCluster clusters={HUB_BUSHES} />
      <BollardLightGroup positions={instances.bollardPos} />

      {/* Vertical Timber Slats (Curved Reception Feature Arc + East-Wing Stage Open Backdrop) */}
      <instancedMesh
        ref={slatsRef}
        args={[undefined, undefined, instances.slatMats.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial map={teakRich?.map ?? null} color="#7f512d" roughness={0.5} />
      </instancedMesh>

      {/* ==================== ZONE A: CURVED SCULPTED RECEPTIONIST LOBBY (CLICKABLE 4-SERVICE HUB!) ==================== */}
      <group name="ZoneA_ReceptionLobby">
        {/* Interactive Curved Sculpted Travertine & Fluted-Teak Reception Counter */}
        <group
          name="InteractiveReceptionCounter"
          onClick={onReceptionClick}
          onPointerOver={onReceptionOver}
          onPointerOut={onPointerOut}
        >
          {receptionArcSegments.map((seg, sIdx) => (
            <group
              key={sIdx}
              position={[seg.x, DECK_Y, seg.z]}
              rotation={[0, seg.yaw, 0]}
            >
              <mesh position={[0, 0.54, 0]} castShadow receiveShadow renderOrder={2}>
                <boxGeometry args={[1.08, 1.06, 1.12]} />
                <meshStandardMaterial
                  map={teakRich?.map ?? null}
                  bumpMap={teakRich?.bumpMap ?? null}
                  bumpScale={0.024}
                  roughness={0.46}
                />
              </mesh>
              <mesh position={[0, 1.11, 0]} castShadow receiveShadow renderOrder={2}>
                <boxGeometry args={[1.14, 0.1, 1.3]} />
                <meshPhysicalMaterial
                  map={travertine?.map ?? null}
                  bumpMap={travertine?.bumpMap ?? null}
                  bumpScale={0.018}
                  roughness={0.32}
                  clearcoat={0.18}
                />
              </mesh>
              {/* Recessed Warm Under-Counter Toe-Kick LED Accent */}
              <mesh position={[0, 0.06, -0.57]} renderOrder={2}>
                <boxGeometry args={[1.06, 0.035, 0.03]} />
                <meshStandardMaterial
                  ref={sIdx === 4 ? receptionDeskAccentRef : undefined}
                  color="#fff3d6"
                  emissive="#ffae4a"
                  emissiveIntensity={0.25}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}

          {/* Dual Sleek Reception PMS Workstations mounted cleanly on curved counter */}
          {[
            { mx: -2.05, mz: 13.84, rotY: -0.24 },
            { mx: 1.75, mz: 13.86, rotY: 0.24 },
          ].map((ws, wIdx) => (
            <group
              key={ws.mx}
              position={[ws.mx, DECK_Y + 1.16, ws.mz]}
              rotation={[0, ws.rotY, 0]}
            >
              <mesh position={[0, 0.004, 0.12]} receiveShadow renderOrder={2}>
                <boxGeometry args={[0.88, 0.008, 0.44]} />
                <meshStandardMaterial color="#1f2023" roughness={0.78} />
              </mesh>
              <mesh position={[0, 0.016, -0.14]} renderOrder={2}>
                <boxGeometry args={[0.22, 0.016, 0.16]} />
                <meshStandardMaterial color="#c4cbd2" roughness={0.28} metalness={0.86} />
              </mesh>
              <mesh position={[0, 0.16, -0.19]} renderOrder={2}>
                <boxGeometry args={[0.055, 0.28, 0.022]} />
                <meshStandardMaterial color="#c4cbd2" roughness={0.28} metalness={0.86} />
              </mesh>
              <mesh position={[0, 0.3, -0.15]} castShadow renderOrder={2}>
                <boxGeometry args={[0.62, 0.36, 0.024]} />
                <meshStandardMaterial color="#15181d" roughness={0.28} metalness={0.72} />
              </mesh>
              <mesh position={[0, 0.3, -0.165]} rotation={[0, Math.PI, 0]} renderOrder={2}>
                <planeGeometry args={[0.58, 0.32]} />
                <meshStandardMaterial
                  map={pmsTex ?? null}
                  emissive="#ffffff"
                  emissiveMap={pmsTex ?? null}
                  emissiveIntensity={0.48}
                  roughness={0.2}
                />
              </mesh>
              <mesh position={[-0.06, 0.016, 0.12]} castShadow renderOrder={2}>
                <boxGeometry args={[0.36, 0.014, 0.12]} />
                <meshStandardMaterial color="#272b30" roughness={0.45} metalness={0.55} />
              </mesh>
              <mesh position={[0.22, 0.018, 0.13]} castShadow renderOrder={2}>
                <boxGeometry args={[0.06, 0.022, 0.095]} />
                <meshStandardMaterial color="#272b30" roughness={0.4} metalness={0.5} />
              </mesh>
              <mesh position={[-0.36, 0.055, -0.02]} castShadow renderOrder={2}>
                <cylinderGeometry args={[0.036, 0.038, 0.095, 14]} />
                <meshStandardMaterial color="#c8a258" roughness={0.26} metalness={0.88} />
              </mesh>
              <mesh position={[-0.35, 0.11, -0.02]} rotation={[0.14, 0, 0.18]} renderOrder={2}>
                <cylinderGeometry args={[0.005, 0.005, 0.13, 6]} />
                <meshStandardMaterial color="#1a1d22" roughness={0.3} metalness={0.7} />
              </mesh>
              <mesh position={[0.42, 0.022, -0.04]} rotation={[0, 0.12, 0]} castShadow renderOrder={2}>
                <boxGeometry args={[0.24, 0.036, 0.31]} />
                <meshStandardMaterial color="#6e4427" roughness={0.68} />
              </mesh>
              <mesh position={[0.42, 0.046, -0.04]} rotation={[0, -0.08, 0]} castShadow renderOrder={2}>
                <boxGeometry args={[0.23, 0.014, 0.3]} />
                <meshStandardMaterial color="#e6dfd2" roughness={0.86} />
              </mesh>
              {wIdx === 0 && (
                <group position={[-0.56, 0.032, 0.08]} rotation={[0, 0.25, 0]}>
                  <mesh castShadow renderOrder={2}>
                    <boxGeometry args={[0.18, 0.05, 0.19]} />
                    <meshStandardMaterial color="#191c21" roughness={0.42} metalness={0.45} />
                  </mesh>
                  <mesh position={[-0.05, 0.035, 0]} castShadow renderOrder={2}>
                    <boxGeometry args={[0.045, 0.03, 0.18]} />
                    <meshStandardMaterial color="#1d2126" roughness={0.38} />
                  </mesh>
                </group>
              )}
            </group>
          ))}

          {/* Countertop Sculpted Matte-Ceramic Ribbed Vase + Tropical Orchid Arrangement */}
          <group position={[-3.38, DECK_Y + 1.16, 13.52]}>
            <mesh geometry={furn.ribbedVase} castShadow receiveShadow renderOrder={2}>
              <meshStandardMaterial color="#ece6db" roughness={0.82} metalness={0.02} />
            </mesh>
            {[
              { rotY: 0.2, tilt: 0.24, h: 0.56 },
              { rotY: 2.2, tilt: 0.28, h: 0.5 },
              { rotY: 4.3, tilt: 0.2, h: 0.6 },
            ].map((stem, sIdx) => (
              <group key={sIdx} position={[0, 0.32, 0]} rotation={[stem.tilt, stem.rotY, 0]}>
                <mesh position={[0, stem.h * 0.5, 0]} renderOrder={2}>
                  <cylinderGeometry args={[0.004, 0.007, stem.h, 6]} />
                  <meshStandardMaterial color="#3c5e2b" roughness={0.78} />
                </mesh>
                {[0.58, 0.78, 0.96].map((frac, bIdx) => (
                  <group key={bIdx} position={[0, stem.h * frac, 0.02]} rotation={[0.4, bIdx * 0.8, 0]}>
                    {[0, 1, 2, 3, 4].map((p) => (
                      <mesh
                        key={p}
                        rotation={[0.35, (p / 5) * Math.PI * 2, 0]}
                        position={[
                          Math.sin((p / 5) * Math.PI * 2) * 0.032,
                          0,
                          Math.cos((p / 5) * Math.PI * 2) * 0.032,
                        ]}
                        renderOrder={2}
                      >
                        <sphereGeometry args={[0.028, 8, 6]} />
                        <meshPhysicalMaterial
                          color="#fbf8f0"
                          roughness={0.86}
                          sheen={0.62}
                          sheenRoughness={0.7}
                          side={THREE.DoubleSide}
                        />
                      </mesh>
                    ))}
                    <mesh renderOrder={2}>
                      <sphereGeometry args={[0.012, 8, 6]} />
                      <meshStandardMaterial color="#f2c445" roughness={0.75} />
                    </mesh>
                  </group>
                ))}
              </group>
            ))}
            {[0.8, 2.9, 5.1].map((ang) => (
              <mesh
                key={ang}
                position={[Math.sin(ang) * 0.14, 0.44, Math.cos(ang) * 0.14]}
                rotation={[0.62, ang, 0]}
                scale={[0.12, 0.015, 0.34]}
                renderOrder={2}
              >
                <sphereGeometry args={[1, 10, 6]} />
                <meshStandardMaterial color="#3d6127" roughness={0.72} />
              </mesh>
            ))}
          </group>

          {/* Two Symmetrical Sculpted Stone/Terracotta Floor Planters Flanking Curved Reception Counter */}
          {[-4.85, 4.85].map((px, pIdx) => (
            <group key={px} position={[px, DECK_Y, 13.45]}>
              <mesh geometry={furn.floorPlanter} castShadow receiveShadow renderOrder={2}>
                <meshPhysicalMaterial
                  map={travertine?.map ?? null}
                  bumpMap={travertine?.bumpMap ?? null}
                  bumpScale={0.02}
                  color="#c9b59d"
                  roughness={0.78}
                />
              </mesh>
              <mesh position={[0, 0.66, 0]} rotation={[Math.PI * 0.5, 0, 0]} renderOrder={2}>
                <torusGeometry args={[0.31, 0.018, 6, 20]} />
                <meshStandardMaterial
                  ref={(el) => {
                    planterUplightMatsRef.current[pIdx] = el;
                  }}
                  color="#fff3d6"
                  emissive="#ffae4a"
                  emissiveIntensity={0}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}
        </group>

        {/* Backlit Brushed-Brass "THE SUNTROPIC" Architectural Wall Sign */}
        <group position={[0, DECK_Y + 1.55, 16.38]}>
          <mesh position={[0, 0, 0.03]} renderOrder={2}>
            <boxGeometry args={[4.42, 1.08, 0.03]} />
            <meshStandardMaterial
              ref={signBacklightMatRef}
              color="#ffe4b5"
              emissive="#ffae4a"
              emissiveIntensity={0.25}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0, -0.02]} rotation={[0, Math.PI, 0]} renderOrder={2}>
            <planeGeometry args={[4.3, 1.02]} />
            <meshStandardMaterial map={signTex ?? null} roughness={0.34} metalness={0.45} />
          </mesh>
        </group>

        {/* Secondary Concierge Desk + Bellboy Brass Luggage Trolley (also clickable for Concierge tab!) */}
        <group
          position={[8.2, DECK_Y, 13.4]}
          rotation={[0, -0.22, 0]}
          onClick={(e) => {
            e.stopPropagation();
            const store = useResortStore.getState();
            if (store.selectedDestination !== "grand-pavilion") {
              store.selectPavilion();
            }
            store.openReceptionHub("concierge");
          }}
          onPointerOver={onReceptionOver}
          onPointerOut={onPointerOut}
        >
          <mesh position={[0, 0.48, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[2.9, 0.96, 0.9]} />
            <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.48} />
          </mesh>
          <mesh position={[0, 1.0, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[3.06, 0.08, 1.02]} />
            <meshPhysicalMaterial map={travertine?.map ?? null} roughness={0.34} clearcoat={0.16} />
          </mesh>
          <mesh position={[-0.6, 1.24, 0.1]} castShadow renderOrder={2}>
            <boxGeometry args={[0.52, 0.32, 0.035]} />
            <meshStandardMaterial color="#181c22" roughness={0.22} metalness={0.75} />
          </mesh>
          <mesh position={[0.88, 1.22, 0]} castShadow renderOrder={2}>
            <cylinderGeometry args={[0.14, 0.18, 0.34, 14]} />
            <meshStandardMaterial color="#cfa95e" roughness={0.28} metalness={0.86} />
          </mesh>
          <group position={[2.35, 0, 0.45]}>
            <mesh position={[0, 0.12, 0]} castShadow renderOrder={2}>
              <boxGeometry args={[1.1, 0.12, 0.7]} />
              <meshStandardMaterial color="#5c2824" roughness={0.85} />
            </mesh>
            {[-0.48, 0.48].map((tx) => (
              <mesh key={tx} position={[tx, 0.96, 0]} castShadow renderOrder={2}>
                <cylinderGeometry args={[0.025, 0.025, 1.62, 8]} />
                <meshStandardMaterial color="#cfa95e" roughness={0.24} metalness={0.9} />
              </mesh>
            ))}
            <mesh position={[0, 1.76, 0]} castShadow renderOrder={2}>
              <boxGeometry args={[1.0, 0.045, 0.045]} />
              <meshStandardMaterial color="#cfa95e" roughness={0.24} metalness={0.9} />
            </mesh>
            <mesh position={[-0.16, 0.42, 0]} castShadow renderOrder={2}>
              <boxGeometry args={[0.5, 0.46, 0.26]} />
              <meshStandardMaterial color="#7a4c2d" roughness={0.64} />
            </mesh>
            <mesh position={[0.26, 0.34, 0.05]} castShadow renderOrder={2}>
              <boxGeometry args={[0.36, 0.34, 0.24]} />
              <meshStandardMaterial color="#a67c52" roughness={0.62} />
            </mesh>
          </group>
        </group>

        {/* Two Symmetrical Sculpted Welcome Lounges angled gently along the elliptical South arc */}
        <WelcomeLoungeGrouping
          position={[-14.0, DECK_Y, 12.2]}
          rotationY={0.26}
          boucle={boucle}
          rattan={rattan}
          teakRich={teakRich}
          travertine={travertine}
          ikat={ikat}
        />
        <WelcomeLoungeGrouping
          position={[14.8, DECK_Y, 11.8]}
          rotationY={-0.28}
          boucle={boucle}
          rattan={rattan}
          teakRich={teakRich}
          travertine={travertine}
          ikat={ikat}
        />
      </group>

      {/* ==================== ZONE B: SIGNATURE OVERWATER BAR & OPEN LIVE KITCHEN ==================== */}
      <group name="ZoneB_BarAndLiveKitchen">
        <group position={[-15.6, DECK_Y, 2.0]}>
          <mesh position={[0, 0.54, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[1.02, 1.08, 10.8]} />
            <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.46} />
          </mesh>
          <mesh position={[0.08, 1.12, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[1.34, 0.09, 11.05]} />
            <meshPhysicalMaterial
              map={travertine?.map ?? null}
              bumpMap={travertine?.bumpMap ?? null}
              bumpScale={0.018}
              roughness={0.32}
              clearcoat={0.18}
            />
          </mesh>
          <mesh position={[-2.55, 0.54, 5.0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[5.2, 1.08, 1.0]} />
            <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.46} />
          </mesh>
          <mesh position={[-2.55, 1.12, 5.06]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[5.45, 0.09, 1.28]} />
            <meshPhysicalMaterial map={travertine?.map ?? null} roughness={0.32} clearcoat={0.18} />
          </mesh>
        </group>

        <group position={[-20.4, DECK_Y, 1.5]}>
          <mesh position={[0, 0.56, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[0.8, 1.12, 7.2]} />
            <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.48} />
          </mesh>
          {[1.18, 1.72, 2.26].map((sy) => (
            <mesh key={sy} position={[0, sy, 0]} castShadow renderOrder={2}>
              <boxGeometry args={[0.5, 0.05, 6.9]} />
              <meshStandardMaterial color="#cfa95e" roughness={0.3} metalness={0.82} />
            </mesh>
          ))}
        </group>

        <instancedMesh
          ref={barStoolLegsRef}
          args={[furn.barStoolLegs, undefined, instances.barStoolLegMats.length]}
          castShadow
          renderOrder={2}
        >
          <meshPhysicalMaterial map={teakRich?.map ?? null} roughness={0.44} clearcoat={0.12} />
        </instancedMesh>
        <instancedMesh
          ref={barStoolSeatsRef}
          args={[furn.barStoolSeat, undefined, instances.barStoolSeatMats.length]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          <meshPhysicalMaterial
            map={boucle?.map ?? null}
            bumpMap={boucle?.bumpMap ?? null}
            bumpScale={0.028}
            color="#dfd7c8"
            roughness={0.9}
            sheen={0.42}
          />
        </instancedMesh>

        <instancedMesh
          ref={bottlesRef}
          args={[undefined, undefined, instances.bottleMats.length]}
          castShadow
          renderOrder={3}
        >
          <cylinderGeometry args={[0.35, 0.5, 1, 10]} />
          <meshPhysicalMaterial
            roughness={0.12}
            metalness={0.08}
            transmission={0.55}
            transparent
            opacity={0.9}
          />
        </instancedMesh>

        {[-2.2, -0.4, 1.4, 3.2, 5.0, 6.8].map((pz, pIdx) => (
          <group key={pz} position={[-15.4, DECK_Y + 2.75, pz]}>
            <mesh position={[0, 1.35, 0]} renderOrder={2}>
              <cylinderGeometry args={[0.012, 0.012, 2.7, 6]} />
              <meshStandardMaterial color="#1f1d1b" roughness={0.5} metalness={0.7} />
            </mesh>
            <mesh castShadow renderOrder={2}>
              <coneGeometry args={[0.24, 0.28, 16]} />
              <meshStandardMaterial color="#cfa95e" roughness={0.28} metalness={0.86} />
            </mesh>
            <mesh position={[0, -0.1, 0]} renderOrder={2}>
              <sphereGeometry args={[0.09, 10, 10]} />
              <meshStandardMaterial
                ref={(el) => {
                  barPendantMatsRef.current[pIdx] = el;
                }}
                color="#fff3d6"
                emissive="#ffae4a"
                emissiveIntensity={0}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}

        {/* Open Live Kitchen cleanly nested inside North-West elliptical arc */}
        <group name="OpenLiveKitchen" position={[-19.8, DECK_Y, -7.2]}>
          <mesh position={[3.3, 0.5, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[1.1, 1.0, 6.8]} />
            <meshStandardMaterial color="#cfd6dc" roughness={0.25} metalness={0.85} />
          </mesh>
          <mesh position={[0, 0.48, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[1.95, 0.96, 6.2]} />
            <meshStandardMaterial color="#c6ced5" roughness={0.24} metalness={0.86} />
          </mesh>
          <mesh position={[0, 0.99, -0.6]} renderOrder={2}>
            <boxGeometry args={[1.1, 0.06, 2.2]} />
            <meshStandardMaterial
              ref={grillGlowMatRef}
              color="#3a1c12"
              emissive="#ff5e14"
              emissiveIntensity={0.45}
              roughness={0.65}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 2.85, 0]} castShadow renderOrder={2}>
            <boxGeometry args={[2.2, 0.76, 6.0]} />
            <meshStandardMaterial color="#1a1d21" roughness={0.42} metalness={0.78} />
          </mesh>
          <mesh position={[0, 4.1, 0]} castShadow renderOrder={2}>
            <boxGeometry args={[0.9, 1.85, 1.35]} />
            <meshStandardMaterial color="#1d2126" roughness={0.42} metalness={0.78} />
          </mesh>
          {[-2.5, 2.5].map((rz) =>
            [-0.9, 0.9].map((rx) => (
              <mesh key={`${rx}-${rz}`} position={[rx, 4.0, rz]} renderOrder={2}>
                <cylinderGeometry args={[0.025, 0.025, 2.1, 8]} />
                <meshStandardMaterial color="#2a2f36" roughness={0.35} metalness={0.85} />
              </mesh>
            ))
          )}
        </group>
      </group>

      {/* ==================== ZONE C: SCULPTED GRAND RESTAURANT DINING (INSTANCED) ==================== */}
      <group name="ZoneC_GrandRestaurant">
        <instancedMesh
          ref={tableTop4Ref}
          args={[furn.tableTop4, undefined, instances.tableTop4Mats.length]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          <meshPhysicalMaterial
            map={teakRich?.map ?? null}
            roughnessMap={teakRich?.roughnessMap ?? null}
            bumpMap={teakRich?.bumpMap ?? null}
            bumpScale={0.02}
            roughness={0.42}
            clearcoat={0.14}
          />
        </instancedMesh>
        <instancedMesh
          ref={tableTop6Ref}
          args={[furn.tableTop6, undefined, instances.tableTop6Mats.length]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          <meshPhysicalMaterial
            map={teakRich?.map ?? null}
            roughnessMap={teakRich?.roughnessMap ?? null}
            bumpMap={teakRich?.bumpMap ?? null}
            bumpScale={0.02}
            roughness={0.42}
            clearcoat={0.14}
          />
        </instancedMesh>

        <instancedMesh
          ref={tablePedestalsRef}
          args={[furn.tablePedestal, undefined, instances.tablePedestalMats.length]}
          castShadow
          renderOrder={2}
        >
          <meshPhysicalMaterial
            map={teakRich?.map ?? null}
            color="#5c391e"
            roughness={0.48}
            clearcoat={0.1}
          />
        </instancedMesh>

        <instancedMesh
          ref={chairLegsRef}
          args={[furn.chairLegs, undefined, instances.chairLegMats.length]}
          castShadow
          renderOrder={2}
        >
          <meshPhysicalMaterial
            map={teakRich?.map ?? null}
            roughness={0.44}
            clearcoat={0.12}
          />
        </instancedMesh>
        <instancedMesh
          ref={chairBacksRef}
          args={[furn.chairBackrest, undefined, instances.chairBackMats.length]}
          castShadow
          renderOrder={2}
        >
          <meshStandardMaterial
            map={rattan?.map ?? null}
            bumpMap={rattan?.bumpMap ?? null}
            bumpScale={0.036}
            roughness={0.82}
            side={THREE.DoubleSide}
          />
        </instancedMesh>
        <instancedMesh
          ref={chairCushionsRef}
          args={[furn.chairCushion, undefined, instances.chairCushionMats.length]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          <meshPhysicalMaterial
            map={boucle?.map ?? null}
            bumpMap={boucle?.bumpMap ?? null}
            bumpScale={0.03}
            roughness={0.9}
            sheen={0.45}
            sheenRoughness={0.75}
          />
        </instancedMesh>

        <instancedMesh
          ref={lanternBasesRef}
          args={[undefined, undefined, instances.lanternBaseMats.length]}
          renderOrder={2}
        >
          <cylinderGeometry args={[0.5, 0.65, 1, 10]} />
          <meshStandardMaterial color="#c8a258" roughness={0.28} metalness={0.88} />
        </instancedMesh>
        <instancedMesh
          ref={lanternGlobesRef}
          args={[undefined, undefined, instances.lanternGlobeMats.length]}
          renderOrder={2}
        >
          <cylinderGeometry args={[0.45, 0.45, 1, 10]} />
          <meshStandardMaterial
            ref={lanternGlobeMatRef}
            color="#fff3d6"
            emissive="#ffae4a"
            emissiveIntensity={0}
            toneMapped={false}
          />
        </instancedMesh>

        <instancedMesh
          ref={platesRef}
          args={[undefined, undefined, instances.plateMats.length]}
          receiveShadow
          renderOrder={2}
        >
          <cylinderGeometry args={[0.5, 0.42, 1, 12]} />
          <meshStandardMaterial color="#f5f1e8" roughness={0.32} metalness={0.05} />
        </instancedMesh>
        <instancedMesh
          ref={wineGlassesRef}
          args={[furn.wineGlass, undefined, instances.wineGlassMats.length]}
          renderOrder={3}
        >
          <meshPhysicalMaterial
            color="#eefaff"
            transmission={0.88}
            transparent
            opacity={0.95}
            ior={1.5}
            roughness={0.06}
            metalness={0.05}
          />
        </instancedMesh>
      </group>

      {/* ==================== ZONE D: EAST ELLIPTICAL OCEAN-FACING LIVE MUSIC STAGE ==================== */}
      <group
        name="ZoneD_LiveMusicStage"
        position={[21.4, DECK_Y, -1.6]}
        rotation={[0, -Math.PI * 0.5, 0]}
      >
        <mesh position={[0, 0.325, 0]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[11.2, 0.65, 5.2]} />
          <meshStandardMaterial map={teakRich?.map ?? null} color="#4a2e19" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.11, 3.05]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[4.2, 0.22, 0.42]} />
          <meshStandardMaterial map={teakRich?.map ?? null} color="#58371f" roughness={0.54} />
        </mesh>
        <mesh position={[0, 0.32, 2.72]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[4.2, 0.22, 0.42]} />
          <meshStandardMaterial map={teakRich?.map ?? null} color="#58371f" roughness={0.54} />
        </mesh>

        <group position={[0, 0.65, 0]}>
          {/* Drum Kit */}
          <group position={[0, 0, -1.0]}>
            <mesh position={[0, 0.36, 0]} rotation={[Math.PI * 0.5, 0, 0]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.36, 0.36, 0.46, 20]} />
              <meshStandardMaterial color="#7a1f1f" roughness={0.28} metalness={0.25} />
            </mesh>
            <mesh position={[0, 0.36, 0.235]} rotation={[Math.PI * 0.5, 0, 0]} renderOrder={2}>
              <cylinderGeometry args={[0.34, 0.34, 0.02, 20]} />
              <meshStandardMaterial color="#f2ece0" roughness={0.75} />
            </mesh>
            <mesh position={[-0.22, 0.78, -0.05]} rotation={[0.4, 0, 0.12]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.14, 0.14, 0.18, 14]} />
              <meshStandardMaterial color="#7a1f1f" roughness={0.3} />
            </mesh>
            <mesh position={[0.22, 0.78, -0.05]} rotation={[0.4, 0, -0.12]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.16, 0.16, 0.2, 14]} />
              <meshStandardMaterial color="#7a1f1f" roughness={0.3} />
            </mesh>
            <mesh position={[-0.48, 0.62, -0.35]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.18, 0.18, 0.14, 14]} />
              <meshStandardMaterial color="#d8dde2" roughness={0.22} metalness={0.85} />
            </mesh>
            <mesh position={[0.56, 0.34, -0.32]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.22, 0.22, 0.44, 14]} />
              <meshStandardMaterial color="#7a1f1f" roughness={0.3} />
            </mesh>
            {[
              { x: -0.78, z: -0.22, h: 1.05, r: 0.2 },
              { x: -0.58, z: 0.22, h: 1.38, r: 0.26 },
              { x: 0.78, z: 0.12, h: 1.3, r: 0.3 },
            ].map((c, idx) => (
              <group key={idx} position={[c.x, 0, c.z]}>
                <mesh position={[0, c.h * 0.5, 0]} renderOrder={2}>
                  <cylinderGeometry args={[0.014, 0.02, c.h, 8]} />
                  <meshStandardMaterial color="#dce2e8" roughness={0.18} metalness={0.92} />
                </mesh>
                <mesh position={[0, c.h, 0]} rotation={[0.12, 0, 0]} castShadow renderOrder={2}>
                  <cylinderGeometry args={[c.r, c.r, 0.014, 18]} />
                  <meshStandardMaterial color="#e0be6c" roughness={0.22} metalness={0.92} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Stage Keyboard on X-Stand */}
          <group position={[-3.2, 0, 0.1]} rotation={[0, 0.28, 0]}>
            <mesh position={[0, 0.84, 0]} castShadow renderOrder={2}>
              <boxGeometry args={[1.48, 0.12, 0.42]} />
              <meshStandardMaterial color="#181b20" roughness={0.32} metalness={0.62} />
            </mesh>
            <mesh position={[0, 0.905, 0.09]} renderOrder={2}>
              <boxGeometry args={[1.34, 0.025, 0.16]} />
              <meshStandardMaterial color="#f6f3ec" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.42, 0]} rotation={[0, 0, 0.58]} renderOrder={2}>
              <boxGeometry args={[0.045, 0.96, 0.36]} />
              <meshStandardMaterial color="#cfd5dc" roughness={0.25} metalness={0.88} />
            </mesh>
            <mesh position={[0, 0.42, 0]} rotation={[0, 0, -0.58]} renderOrder={2}>
              <boxGeometry args={[0.045, 0.96, 0.36]} />
              <meshStandardMaterial color="#cfd5dc" roughness={0.25} metalness={0.88} />
            </mesh>
          </group>

          {/* Acoustic Guitar on Stand */}
          <group position={[3.2, 0, 0.2]} rotation={[0, -0.35, 0]}>
            <mesh position={[0, 0.38, 0]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.2, 0.22, 0.11, 16]} />
              <meshStandardMaterial color="#b07238" roughness={0.42} />
            </mesh>
            <mesh position={[0, 0.62, 0]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.15, 0.16, 0.11, 16]} />
              <meshStandardMaterial color="#b07238" roughness={0.42} />
            </mesh>
            <mesh position={[0, 0.95, 0]} castShadow renderOrder={2}>
              <boxGeometry args={[0.06, 0.62, 0.04]} />
              <meshStandardMaterial color="#422714" roughness={0.5} />
            </mesh>
          </group>

          {/* 3 Vocal Mic Stands & Floor Monitors */}
          {[-1.6, 0, 1.6].map((mx) => (
            <group key={mx}>
              <group position={[mx, 0, 1.72]}>
                <mesh position={[0, 0.02, 0]} renderOrder={2}>
                  <cylinderGeometry args={[0.15, 0.16, 0.04, 12]} />
                  <meshStandardMaterial color="#1d2126" roughness={0.45} metalness={0.7} />
                </mesh>
                <mesh position={[0, 0.78, 0]} renderOrder={2}>
                  <cylinderGeometry args={[0.012, 0.015, 1.52, 8]} />
                  <meshStandardMaterial color="#d4dae0" roughness={0.22} metalness={0.9} />
                </mesh>
                <mesh position={[0, 1.56, 0.04]} renderOrder={2}>
                  <sphereGeometry args={[0.035, 10, 10]} />
                  <meshStandardMaterial color="#8f98a3" roughness={0.3} metalness={0.85} />
                </mesh>
              </group>
              <mesh position={[mx, 0.16, 2.28]} rotation={[0.42, 0, 0]} castShadow renderOrder={2}>
                <boxGeometry args={[0.54, 0.28, 0.34]} />
                <meshStandardMaterial color="#17191d" roughness={0.75} metalness={0.2} />
              </mesh>
            </group>
          ))}

          {/* Flanking Stage PA Speaker Stacks */}
          {[-4.95, 4.95].map((px) => (
            <mesh key={px} position={[px, 0.78, 1.9]} castShadow renderOrder={2}>
              <boxGeometry args={[0.64, 1.56, 0.58]} />
              <meshStandardMaterial color="#181b20" roughness={0.72} metalness={0.25} />
            </mesh>
          ))}
        </group>

        {/* Overhead Matte-Black Box-Truss Rig */}
        <instancedMesh
          ref={trussRef}
          args={[undefined, undefined, instances.trussMats.length]}
          castShadow
          renderOrder={2}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#16191e" roughness={0.42} metalness={0.82} />
        </instancedMesh>

        {/* 8 Stage Spotlights + Custom GLSL Fresnel Volumetric Light Beams */}
        {STAGE_SPOTLIGHTS.map((spot, idx) => (
          <group key={spot.offset} position={[spot.offset, 4.04, 2.28]}>
            <mesh rotation={[0.42, 0, 0]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.11, 0.14, 0.28, 12]} />
              <meshStandardMaterial color="#181b20" roughness={0.38} metalness={0.85} />
            </mesh>
            <mesh position={[0, -0.14, -0.06]} rotation={[0.42, 0, 0]} renderOrder={3}>
              <cylinderGeometry args={[0.1, 0.1, 0.04, 12]} />
              <meshStandardMaterial
                ref={(el) => {
                  stageLensMatsRef.current[idx] = el;
                }}
                color={spot.color}
                emissive={spot.color}
                emissiveIntensity={0}
                toneMapped={false}
              />
            </mesh>
            <mesh
              ref={(el) => {
                stageBeamMeshesRef.current[idx] = el;
              }}
              position={[0, -2.05, -0.88]}
              rotation={[0.38, 0, 0]}
              material={volumetricBeamMats[idx]}
              visible={false}
              renderOrder={4}
            >
              <coneGeometry args={[1.55, 4.35, 28, 1, true]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ==================== LOCALIZED TRANSIENT DUSK/NIGHT HUB LIGHTING ==================== */}
      <pointLight
        ref={hubWarmLight1Ref}
        position={[0, DECK_Y + 4.8, 11.5]}
        color="#ffbe73"
        intensity={0}
        distance={38}
        decay={2}
      />
      <pointLight
        ref={hubWarmLight2Ref}
        position={[7, DECK_Y + 5.2, -2]}
        color="#ffbe73"
        intensity={0}
        distance={40}
        decay={2}
      />
      <pointLight
        ref={barLightRef}
        position={[-16, DECK_Y + 3.8, 1]}
        color="#ffae52"
        intensity={0}
        distance={28}
        decay={2}
      />
      <pointLight
        ref={stageLightLeftRef}
        position={[20.5, DECK_Y + 3.6, -5.2]}
        color="#ffb347"
        intensity={0}
        distance={18}
        decay={2}
      />
      <pointLight
        ref={stageLightRightRef}
        position={[20.5, DECK_Y + 3.6, 1.8]}
        color="#48dbfb"
        intensity={0}
        distance={18}
        decay={2}
      />
    </group>
  );
}
