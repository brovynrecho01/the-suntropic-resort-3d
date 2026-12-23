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
  getTravertineStoneTextures,
  getWovenRattanTextures,
} from "@/lib/proceduralTextures";
import { createVolumetricBeamMaterial } from "@/shaders/volumetricBeam";
import { useResortStore } from "@/store/useResortStore";
import { BollardLightGroup } from "./primitives/BollardLight";
import { PalmGrove, type PalmInstanceConfig } from "../vegetation/PalmTree";
import {
  TropicalBushCluster,
  type BushClusterConfig,
} from "../vegetation/TropicalBush";

const HUB_WORLD_POS: [number, number, number] = GRAND_PAVILION.position;
const DECK_Y = 0.85;
const HUB_W = 64;
const HUB_D = 42;
const ROOF_EAVE_Y = DECK_Y + 4.5; // 5.35m world (4.5m above deck)
const ROOF_RIDGE_Y = DECK_Y + 7.5; // 8.35m world (7.5m above deck)

/** Graceful concave Nusantara-modern roof height profile along local Z */
function sampleRoofY(z: number, halfDepth: number): number {
  const t = Math.min(1, Math.max(0, Math.abs(z) / halfDepth));
  return (
    ROOF_EAVE_Y +
    (ROOF_RIDGE_Y - ROOF_EAVE_Y) * Math.pow(Math.max(0, 1 - t), 1.55)
  );
}

function buildSweepingRoofGeometry(
  width: number,
  depth: number,
  yOffset: number
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, depth, 24, 32);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const halfD = depth * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    pos.setY(i, sampleRoofY(z, halfD) + yOffset);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

interface SpotlightSpec {
  offset: number; // along stage front truss (-5.2 -> +5.2)
  color: string;
  phase: number;
  isMover: boolean;
}

const STAGE_SPOTLIGHTS: SpotlightSpec[] = [
  { offset: -5.1, color: "#ffb347", phase: 0.0, isMover: false },
  { offset: -3.65, color: "#48dbfb", phase: 0.9, isMover: true },
  { offset: -2.2, color: "#ff6b6b", phase: 1.8, isMover: false },
  { offset: -0.75, color: "#ffb347", phase: 2.6, isMover: false },
  { offset: 0.75, color: "#48dbfb", phase: 3.4, isMover: false },
  { offset: 2.2, color: "#ff6b6b", phase: 4.1, isMover: false },
  { offset: 3.65, color: "#ffb347", phase: 5.0, isMover: true },
  { offset: 5.1, color: "#48dbfb", phase: 5.7, isMover: false },
];

// Perimeter coastal coconut palms framing the 4 corners & edges of the Grand Pavilion
const HUB_PALMS: PalmInstanceConfig[] = [
  { position: [-30.4, DECK_Y + 0.52, 19.6], height: 7.4, lean: 1.85, leanAngle: 2.45, scale: 1.08, seed: 1101 },
  { position: [-28.8, DECK_Y + 0.52, 19.8], height: 5.9, lean: 1.4, leanAngle: 2.1, scale: 0.92, seed: 1102 },
  { position: [30.4, DECK_Y + 0.52, 19.6], height: 7.6, lean: 1.8, leanAngle: 0.65, scale: 1.1, seed: 1103 },
  { position: [28.8, DECK_Y + 0.52, 19.8], height: 6.1, lean: 1.35, leanAngle: 0.95, scale: 0.94, seed: 1104 },
  { position: [-30.4, DECK_Y + 0.52, -19.4], height: 7.2, lean: 1.75, leanAngle: -2.45, scale: 1.05, seed: 1105 },
  { position: [30.4, DECK_Y + 0.52, -19.4], height: 7.5, lean: 1.8, leanAngle: -0.65, scale: 1.08, seed: 1106 },
  { position: [-30.5, DECK_Y + 0.52, 0.5], height: 6.5, lean: 1.65, leanAngle: 3.05, scale: 0.98, seed: 1107 },
  { position: [30.5, DECK_Y + 0.52, 10.5], height: 6.7, lean: 1.65, leanAngle: 0.25, scale: 1.0, seed: 1108 },
];

const HUB_BUSHES: BushClusterConfig[] = [
  // Outer perimeter planter foliage
  { position: [-30.4, DECK_Y + 0.5, 19.6], radius: 0.52, leafCount: 16, scale: 1.05, seed: 1201 },
  { position: [30.4, DECK_Y + 0.5, 19.6], radius: 0.52, leafCount: 16, scale: 1.05, seed: 1202 },
  { position: [-30.4, DECK_Y + 0.5, -19.4], radius: 0.52, leafCount: 16, scale: 1.05, seed: 1203 },
  { position: [30.4, DECK_Y + 0.5, -19.4], radius: 0.52, leafCount: 16, scale: 1.05, seed: 1204 },
  { position: [-30.5, DECK_Y + 0.5, 0.5], radius: 0.48, leafCount: 14, scale: 0.96, seed: 1205 },
  { position: [30.5, DECK_Y + 0.5, 10.5], radius: 0.48, leafCount: 14, scale: 0.96, seed: 1206 },
  { position: [-10.5, DECK_Y + 0.5, -19.8], radius: 0.48, leafCount: 14, scale: 0.95, seed: 1207 },
  { position: [10.5, DECK_Y + 0.5, -19.8], radius: 0.48, leafCount: 14, scale: 0.95, seed: 1208 },
  { position: [-10.5, DECK_Y + 0.5, 19.8], radius: 0.48, leafCount: 14, scale: 0.95, seed: 1209 },
  { position: [10.5, DECK_Y + 0.5, 19.8], radius: 0.48, leafCount: 14, scale: 0.95, seed: 1210 },
  // Flanking Reception Desk Sculpted Floor Planter Foliage (multi-tiered lush tropical accent)
  { position: [-5.15, DECK_Y + 0.62, 14.4], radius: 0.36, leafCount: 18, scale: 0.92, seed: 1251 },
  { position: [5.15, DECK_Y + 0.62, 14.4], radius: 0.36, leafCount: 18, scale: 0.92, seed: 1252 },
];

/**
 * Reusable Welcome Lounge grouping featuring sculpted non-boxy mid-century
 * rattan armchairs, low-profile bouclé sofa, beveled travertine coffee table, and Flores Ikat rug.
 */
function WelcomeLoungeGrouping({
  position,
  boucle,
  rattan,
  teakRich,
  travertine,
  ikat,
}: {
  position: [number, number, number];
  boucle: ReturnType<typeof getBoucleFabricTextures> | null;
  rattan: ReturnType<typeof getWovenRattanTextures> | null;
  teakRich: ReturnType<typeof getNaturalTeakRichTextures> | null;
  travertine: ReturnType<typeof getTravertineStoneTextures> | null;
  ikat: ReturnType<typeof getIkatRugTextures> | null;
}) {
  const furn = useMemo(() => getSculptedFurnitureGeos(), []);

  return (
    <group position={position}>
      {/* Woven Flores Ikat Area Rug */}
      <mesh position={[0, 0.015, 0]} receiveShadow renderOrder={2}>
        <boxGeometry args={[5.8, 0.03, 4.2]} />
        <meshStandardMaterial
          map={ikat?.map ?? null}
          bumpMap={ikat?.bumpMap ?? null}
          bumpScale={0.02}
          roughness={0.94}
        />
      </mesh>

      {/* Low-Profile Sculpted Cream Bouclé Sofa (North-facing) */}
      <group position={[0, 0, 1.35]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[3.4, 0.18, 1.02]} />
          <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.46} />
        </mesh>
        {[-1.06, 0, 1.06].map((sx) => (
          <mesh
            key={sx}
            geometry={furn.chairCushion}
            position={[sx, -0.1, 0.02]}
            scale={[2.25, 2.1, 1.95]}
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
        {[-1.04, 0, 1.04].map((sx) => (
          <mesh
            key={`back-${sx}`}
            geometry={furn.chairCushion}
            position={[sx, 0.62, 0.34]}
            rotation={[Math.PI * 0.46, 0, 0]}
            scale={[2.2, 2.2, 1.1]}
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

      {/* Two Flanking Sculpted Mid-Century Rattan Lounge Armchairs (Scaled Sculpted Chair) */}
      {[-2.15, 2.15].map((ax, i) => (
        <group
          key={ax}
          position={[ax, 0, -0.25]}
          rotation={[0, i === 0 ? Math.PI * 0.42 : -Math.PI * 0.42, 0]}
          scale={[1.45, 1.08, 1.45]}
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

      {/* Sculpted Travertine Coffee Table + Ceramic Tea Set */}
      <group position={[0, 0, -0.15]}>
        <mesh
          geometry={furn.tablePedestal}
          position={[0, 0, 0]}
          scale={[1.2, 0.52, 1.2]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.46} />
        </mesh>
        <mesh
          geometry={furn.tableTop4}
          position={[0, 0.39, 0]}
          scale={[1.18, 1.0, 0.78]}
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
        <mesh position={[0.18, 0.44, 0.05]} castShadow renderOrder={2}>
          <cylinderGeometry args={[0.14, 0.16, 0.05, 16]} />
          <meshStandardMaterial color="#d8cfc0" roughness={0.45} />
        </mesh>
        <mesh position={[-0.22, 0.5, -0.08]} castShadow renderOrder={2}>
          <cylinderGeometry args={[0.07, 0.1, 0.18, 14]} />
          <meshStandardMaterial color="#8f6745" roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * GRAND CENTRAL OVERWATER PAVILION (MAIN HUB) — [-22, 0, 30]
 * Phase 8 Upgraded Architecture:
 * - Anchored cleanly on the South-West flank so initial Hero view of the lagoon & villas is 100% unobstructed
 * - Wide-open welcoming North Jetty Arrival Promenade (zero stage/walls blocking arrival)
 * - Zone A: 5-Star Reception Desk with dual glowing PMS monitors, leather desk mats, keyboards, brass pen holders,
 *           sculpted ribbed ceramic orchid vase & flanking sculpted stone/terracotta floral floor planters
 * - Zone B: Signature L-Shaped Overwater Bar (sculpted bar stools, backlit bottles, pendants) & Open Live Kitchen
 * - Zone C: Grand Restaurant (20 beveled teak dining tables, 96 ergonomic sculpted rattan & bouclé chairs, wine glasses)
 * - Zone D: Relocated East-Wing Ocean-Facing Live Music Mini Stage facing inward toward diners with smooth GLSL volumetric beams
 */
export function GrandPavilionHub() {
  const qualityTier = useResortStore((s) => s.qualityTier);
  const isHighTier = qualityTier === "high";
  const pilingsRef = useRef<THREE.InstancedMesh | null>(null);
  const plinthsRef = useRef<THREE.InstancedMesh | null>(null);
  const columnsRef = useRef<THREE.InstancedMesh | null>(null);
  const raftersRef = useRef<THREE.InstancedMesh | null>(null);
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

  const stageLensMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const stageBeamMeshesRef = useRef<Array<THREE.Mesh | null>>([]);

  const hubWarmLight1Ref = useRef<THREE.PointLight | null>(null);
  const hubWarmLight2Ref = useRef<THREE.PointLight | null>(null);
  const barLightRef = useRef<THREE.PointLight | null>(null);
  const stageLightLeftRef = useRef<THREE.PointLight | null>(null);
  const stageLightRightRef = useRef<THREE.PointLight | null>(null);

  const atmoRef = useRef(createAtmosphereState());

  // Cached Procedural PBR Textures & Sculpted Furniture Geometries
  const teak = useMemo(() => (typeof document !== "undefined" ? getTeakTextures() : null), []);
  const concrete = useMemo(() => (typeof document !== "undefined" ? getConcreteTextures() : null), []);
  const teakRich = useMemo(() => (typeof document !== "undefined" ? getNaturalTeakRichTextures() : null), []);
  const travertine = useMemo(() => (typeof document !== "undefined" ? getTravertineStoneTextures() : null), []);
  const rattan = useMemo(() => (typeof document !== "undefined" ? getWovenRattanTextures() : null), []);
  const boucle = useMemo(() => (typeof document !== "undefined" ? getBoucleFabricTextures() : null), []);
  const ikat = useMemo(() => (typeof document !== "undefined" ? getIkatRugTextures() : null), []);
  const signTex = useMemo(() => (typeof document !== "undefined" ? getPavilionSignTexture() : null), []);
  const pmsTex = useMemo(() => (typeof document !== "undefined" ? getReceptionPmsScreenTexture() : null), []);
  const furn = useMemo(() => getSculptedFurnitureGeos(), []);

  // Custom GLSL Volumetric Stage Spotlight Materials (one per spotlight for per-beam color & seed)
  const volumetricBeamMats = useMemo(
    () =>
      STAGE_SPOTLIGHTS.map((s) =>
        createVolumetricBeamMaterial(s.color, s.phase * 1.7)
      ),
    []
  );

  // Click interaction: select Paviliun Utama when clicking exterior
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

  // Sweeping Nusantara roof geometries
  const { roofTopGeo, roofSoffitGeo } = useMemo(
    () => ({
      roofTopGeo: buildSweepingRoofGeometry(67.6, 45.6, 0.24),
      roofSoffitGeo: buildSweepingRoofGeometry(66.8, 44.8, 0.0),
    }),
    []
  );

  useEffect(() => {
    return () => {
      roofTopGeo.dispose();
      roofSoffitGeo.dispose();
      volumetricBeamMats.forEach((m) => m.dispose());
    };
  }, [roofTopGeo, roofSoffitGeo, volumetricBeamMats]);

  // Precompute ALL instanced matrices once on mount
  const instances = useMemo(() => {
    const dummy = new THREE.Object3D();

    // 1. Marine concrete pilings beneath the 64m x 42m platform anchored to seabed
    const pilingMats: THREE.Matrix4[] = [];
    for (let x = -30; x <= 30; x += 6) {
      for (let z = -19.5; z <= 19.5; z += 6.5) {
        const wx = HUB_WORLD_POS[0] + x;
        const wz = HUB_WORLD_POS[2] + z;
        const seabedY = sampleSeabedHeight(wx, wz) - 0.55;
        const topY = DECK_Y - 0.14;
        const h = Math.max(1.8, topY - seabedY);
        dummy.position.set(x, seabedY + h * 0.5, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, h, 1);
        dummy.updateMatrix();
        pilingMats.push(dummy.matrix.clone());
      }
    }

    // 2. Monumental open-air colonnade (positioned cleanly around perimeter, zero stage/arrival obstruction)
    const plinthMats: THREE.Matrix4[] = [];
    const columnMats: THREE.Matrix4[] = [];
    const colCoords: Array<[number, number]> = [
      [-29.2, -19.0],
      [-14.4, -19.0],
      [14.4, -19.0],
      [29.2, -19.0],
      [-29.2, -6.4],
      [-29.2, 6.4],
      [14.4, 10.6],
      [29.2, 10.6],
      [-29.2, 19.0],
      [-14.4, 19.0],
      [14.4, 19.0],
      [29.2, 19.0],
    ];
    for (const [cx, cz] of colCoords) {
      const roofH = sampleRoofY(cz, 22.8) - 0.04;
      const plinthH = 0.56;
      dummy.position.set(cx, DECK_Y + plinthH * 0.5, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.72, plinthH, 0.72);
      dummy.updateMatrix();
      plinthMats.push(dummy.matrix.clone());

      const colH = Math.max(3.8, roofH - (DECK_Y + plinthH));
      dummy.position.set(cx, DECK_Y + plinthH + colH * 0.5, cz);
      dummy.scale.set(0.42, colH, 0.42);
      dummy.updateMatrix();
      columnMats.push(dummy.matrix.clone());
    }

    // 3. Exposed timber ceiling rafters, purlins & tie-beams
    const rafterMats: THREE.Matrix4[] = [];
    for (let rx = -31.2; rx <= 31.3; rx += 3.9) {
      for (const side of [-1, 1]) {
        const zA = side * 0.5;
        const zB = side * 21.8;
        const yA = sampleRoofY(zA, 22.8) - 0.16;
        const yB = sampleRoofY(zB, 22.8) - 0.16;
        const midZ = (zA + zB) * 0.5;
        const midY = (yA + yB) * 0.5;
        const dz = zB - zA;
        const dy = yB - yA;
        const len = Math.hypot(dz, dy);
        const pitch = Math.atan2(dy, dz);

        dummy.position.set(rx, midY, midZ);
        dummy.rotation.set(-pitch, 0, 0);
        dummy.scale.set(0.18, 0.24, len);
        dummy.updateMatrix();
        rafterMats.push(dummy.matrix.clone());
      }
      dummy.position.set(rx, ROOF_EAVE_Y + 0.25, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.16, 0.22, 38.4);
      dummy.updateMatrix();
      rafterMats.push(dummy.matrix.clone());
    }
    for (const pz of [-19.0, -11.5, -4.5, 4.5, 11.5, 19.0]) {
      const py = sampleRoofY(pz, 22.8) - 0.22;
      dummy.position.set(0, py, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(64.8, 0.22, 0.18);
      dummy.updateMatrix();
      rafterMats.push(dummy.matrix.clone());
    }

    // 4. Perimeter low minimalist teak/concrete planter boxes
    const planterMats: THREE.Matrix4[] = [];
    const planterCoords: Array<[number, number, number, number]> = [
      [-30.4, 19.6, 2.2, 2.2],
      [30.4, 19.6, 2.2, 2.2],
      [-30.4, -19.4, 2.2, 2.2],
      [30.4, -19.4, 2.2, 2.2],
      [-30.5, 0.5, 1.6, 3.2],
      [30.5, 10.5, 1.6, 3.2],
      [-10.5, -19.8, 3.4, 1.3],
      [10.5, -19.8, 3.4, 1.3],
      [-10.5, 19.8, 3.4, 1.3],
      [10.5, 19.8, 3.4, 1.3],
    ];
    for (const [px, pz, pw, pd] of planterCoords) {
      dummy.position.set(px, DECK_Y + 0.28, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(pw, 0.56, pd);
      dummy.updateMatrix();
      planterMats.push(dummy.matrix.clone());
    }

    // 5. Architectural vertical timber slats (Reception low feature screen + Relocated East-Wing Stage open ocean backdrop)
    const slatMats: THREE.Matrix4[] = [];
    // Reception freestanding low screen (z = 16.8, x: -4.2 -> +4.2, height 2.35m)
    for (let i = 0; i < 34; i++) {
      const sx = -4.2 + (i / 33) * 8.4;
      dummy.position.set(sx, DECK_Y + 1.18, 16.8);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.08, 2.36, 0.14);
      dummy.updateMatrix();
      slatMats.push(dummy.matrix.clone());
    }
    // Relocated East-Wing Stage open acoustic backdrop (x = +26.9, z: -8.8 -> +2.8, generous gaps so ocean shines through)
    for (let i = 0; i < 28; i++) {
      const sz = -8.8 + (i / 27) * 11.6;
      const norm = (sz + 3.0) / 5.8;
      const h = 2.85 + Math.cos(norm * Math.PI * 0.5) * 0.45;
      dummy.position.set(26.9, DECK_Y + 0.65 + h * 0.5, sz);
      dummy.rotation.set(0, Math.PI * 0.5, 0);
      dummy.scale.set(0.085, h, 0.13);
      dummy.updateMatrix();
      slatMats.push(dummy.matrix.clone());
    }

    // 6. Zone C — Grand Restaurant Dining Grid (20 sculpted dining sets, 96 ergonomic chairs, clear central promenade!)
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
      new THREE.Color("#dfd7c8"), // coastal oatmeal
      new THREE.Color("#e6dfd2"), // warm ivory linen
      new THREE.Color("#b0684d"), // warm coastal terracotta accent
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
      // Beveled tabletop (at y = 0.76m above deck)
      dummy.position.set(tx, DECK_Y + 0.76, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      if (seats === 6) {
        tableTop6Mats.push(dummy.matrix.clone());
      } else {
        tableTop4Mats.push(dummy.matrix.clone());
      }

      // Sculpted architectural turned pedestal(s)
      const pedOffsets = seats === 6 ? [-0.62, 0.62] : [0];
      for (const px of pedOffsets) {
        dummy.position.set(tx + px, DECK_Y, tz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tablePedestalMats.push(dummy.matrix.clone());
      }

      // Cordless brass table lantern at center
      dummy.position.set(tx, DECK_Y + 0.84, tz);
      dummy.scale.set(0.09, 0.1, 0.09);
      dummy.updateMatrix();
      lanternBaseMats.push(dummy.matrix.clone());

      dummy.position.set(tx, DECK_Y + 0.96, tz);
      dummy.scale.set(0.075, 0.14, 0.075);
      dummy.updateMatrix();
      lanternGlobeMats.push(dummy.matrix.clone());

      // Ergonomic sculpted chairs + plates + stemmed crystal wine glasses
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

    // 4 neat symmetrical rows × 5 columns centered around wide North-South arrival axis (X = 0)
    // Leaves East Wing (X: +20..+28) wide open for the relocated Live Music Stage & audience floor!
    const rowsZ = [-9.2, -3.4, 2.4, 8.2];
    const colsX: Array<{ x: number; seats: 4 | 6 }> = [
      { x: -9.4, seats: 4 },
      { x: -4.2, seats: 6 },
      { x: 4.2, seats: 6 },
      { x: 9.8, seats: 4 },
      { x: 14.8, seats: 4 },
    ];
    for (const rz of rowsZ) {
      for (const col of colsX) {
        addDiningSet(col.x, rz, col.seats);
      }
    }

    // 7. Zone B — 12 Sculpted Bar Stools + 36 Backlit Bottles
    const barStoolLegMats: THREE.Matrix4[] = [];
    const barStoolSeatMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 8; i++) {
      const sz = -2.4 + i * 1.26;
      dummy.position.set(-14.75, DECK_Y, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      barStoolLegMats.push(dummy.matrix.clone());
      barStoolSeatMats.push(dummy.matrix.clone());
    }
    for (let i = 0; i < 4; i++) {
      const sx = -16.4 - i * 1.28;
      dummy.position.set(sx, DECK_Y, 9.05);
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
        const bz = -1.6 + b * 0.56;
        const by = DECK_Y + 1.22 + tier * 0.54;
        const bh = 0.24 + ((b + tier) % 3) * 0.05;
        dummy.position.set(-21.2, by + bh * 0.5, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.08, bh, 0.08);
        dummy.updateMatrix();
        bottleMats.push(dummy.matrix.clone());
        bottleColors.push(bottlePalette[(b + tier * 2) % bottlePalette.length]);
      }
    }

    // 8. Zone D — Matte-Black Overhead Stage Box-Truss Rig (in stage-local space so group rotation places it cleanly in East Wing!)
    const trussMats: THREE.Matrix4[] = [];
    const stageTopLocalY = 0.65;
    const trussTopLocalY = 4.35;
    const towerH = trussTopLocalY - stageTopLocalY;
    for (const sx of [-6.0, 6.0]) {
      for (const sz of [2.5, -2.5]) {
        for (const ox of [-0.14, 0.14]) {
          dummy.position.set(sx + ox, stageTopLocalY + towerH * 0.5, sz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.06, towerH, 0.06);
          dummy.updateMatrix();
          trussMats.push(dummy.matrix.clone());
        }
      }
    }
    for (const sz of [2.5, -2.5]) {
      for (const oy of [-0.16, 0.16]) {
        dummy.position.set(0, trussTopLocalY + oy, sz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(12.4, 0.06, 0.06);
        dummy.updateMatrix();
        trussMats.push(dummy.matrix.clone());
      }
      for (let i = 0; i < 16; i++) {
        const lx = -5.6 + (i / 15) * 11.2;
        dummy.position.set(lx, trussTopLocalY, sz);
        dummy.rotation.set(0, 0, i % 2 === 0 ? 0.65 : -0.65);
        dummy.scale.set(0.035, 0.42, 0.035);
        dummy.updateMatrix();
        trussMats.push(dummy.matrix.clone());
      }
    }
    for (const sx of [-6.0, 6.0]) {
      dummy.position.set(sx, trussTopLocalY, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.06, 0.06, 5.2);
      dummy.updateMatrix();
      trussMats.push(dummy.matrix.clone());
    }

    // Perimeter waterfront bollards
    const bollardPos: Array<[number, number, number]> = [];
    for (let bx = -27; bx <= 27; bx += 9) {
      bollardPos.push([bx, DECK_Y, 20.5]);
      if (Math.abs(bx) > 3) bollardPos.push([bx, DECK_Y, -20.5]);
    }
    for (let bz = -14; bz <= 14; bz += 7) {
      bollardPos.push([-31.4, DECK_Y, bz], [31.4, DECK_Y, bz]);
    }

    return {
      pilingMats,
      plinthMats,
      columnMats,
      rafterMats,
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
  }, []);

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
    upload(plinthsRef, instances.plinthMats);
    upload(columnsRef, instances.columnMats);
    upload(raftersRef, instances.rafterMats);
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
  }, [instances]);

  // Transient 60 FPS Dusk/Night lighting, bar/table lanterns & silky GLSL volumetric stage spotlights
  useFrame((state) => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    const t = state.clock.elapsedTime;

    const warmth = atmo.interiorWarmth;
    const stageActive = atmo.firepitActive; // 0.0 at Noon, alive & pulsing during Dusk & Night

    if (coveMatRef.current) coveMatRef.current.emissiveIntensity = warmth * 2.8;
    if (signBacklightMatRef.current)
      signBacklightMatRef.current.emissiveIntensity = 0.25 + warmth * 2.6;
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
      hubWarmLight1Ref.current.intensity = warmth * 32.0;
    if (hubWarmLight2Ref.current)
      hubWarmLight2Ref.current.intensity = warmth * 28.0;
    if (barLightRef.current) barLightRef.current.intensity = warmth * 26.0;
    if (stageLightLeftRef.current)
      stageLightLeftRef.current.intensity = stageActive * 24.0;
    if (stageLightRightRef.current)
      stageLightRightRef.current.intensity = stageActive * 24.0;

    // Smooth GLSL Volumetric Spotlight Beams (Fresnel edge fade + dust shimmer + slow moving-head sweep)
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
      {/* ==================== MONUMENTAL PLATFORM & OPEN-AIR CANOPY ==================== */}
      <mesh position={[0, DECK_Y - 0.14, 0]} castShadow receiveShadow renderOrder={2}>
        <boxGeometry args={[HUB_W, 0.28, HUB_D]} />
        <meshStandardMaterial
          map={teak?.map ?? null}
          roughnessMap={teak?.roughnessMap ?? null}
          bumpMap={teak?.bumpMap ?? null}
          bumpScale={0.018}
          color="#d9be9c"
          roughness={0.82}
          metalness={0.02}
        />
      </mesh>

      <mesh position={[0, DECK_Y - 0.3, 0]} receiveShadow renderOrder={2}>
        <boxGeometry args={[HUB_W + 0.16, 0.14, HUB_D + 0.16]} />
        <meshStandardMaterial color="#35261b" roughness={0.88} />
      </mesh>

      <mesh position={[0, DECK_Y + 0.01, 0]} receiveShadow renderOrder={2}>
        <boxGeometry args={[58, 0.04, 36]} />
        <meshPhysicalMaterial
          map={travertine?.map ?? null}
          roughnessMap={travertine?.roughnessMap ?? null}
          bumpMap={travertine?.bumpMap ?? null}
          bumpScale={0.016}
          color="#ebe3d5"
          roughness={0.42}
          clearcoat={0.12}
        />
      </mesh>

      {/* Marine Concrete Pilings */}
      <instancedMesh
        ref={pilingsRef}
        args={[undefined, undefined, instances.pilingMats.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <cylinderGeometry args={[0.2, 0.23, 1, 10]} />
        <meshStandardMaterial map={concrete?.map ?? null} color="#8c8378" roughness={0.9} />
      </instancedMesh>

      {/* Open-Air Colonnade */}
      <instancedMesh
        ref={plinthsRef}
        args={[undefined, undefined, instances.plinthMats.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={concrete?.map ?? null}
          bumpMap={concrete?.bumpMap ?? null}
          bumpScale={0.02}
          color="#dcd5c9"
          roughness={0.86}
        />
      </instancedMesh>
      <instancedMesh
        ref={columnsRef}
        args={[undefined, undefined, instances.columnMats.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={teakRich?.map ?? null}
          roughnessMap={teakRich?.roughnessMap ?? null}
          bumpMap={teakRich?.bumpMap ?? null}
          bumpScale={0.022}
          roughness={0.48}
        />
      </instancedMesh>

      {/* Sweeping Multi-Bay Nusantara-Modern Timber Roof Canopy (ZERO perimeter walls!) */}
      <mesh geometry={roofTopGeo} castShadow receiveShadow frustumCulled={false} renderOrder={2}>
        <meshStandardMaterial
          map={teak?.map ?? null}
          bumpMap={teak?.bumpMap ?? null}
          bumpScale={0.03}
          color="#3a312b"
          roughness={0.82}
          metalness={0.08}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={roofSoffitGeo} receiveShadow frustumCulled={false} renderOrder={2}>
        <meshStandardMaterial
          map={teakRich?.map ?? null}
          roughnessMap={teakRich?.roughnessMap ?? null}
          color="#b58355"
          roughness={0.62}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Raised Clerestory Ridge Monitor Cap */}
      <mesh position={[0, ROOF_RIDGE_Y + 0.72, 0]} castShadow frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[52, 0.24, 5.4]} />
        <meshStandardMaterial color="#322a24" roughness={0.8} metalness={0.1} />
      </mesh>
      <mesh position={[0, ROOF_RIDGE_Y + 0.56, 0]} frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[50, 0.08, 4.8]} />
        <meshStandardMaterial map={teakRich?.map ?? null} color="#a9784c" roughness={0.62} />
      </mesh>

      {/* Exposed Timber Ceiling Rafters & Indirect Cove Lighting */}
      <instancedMesh
        ref={raftersRef}
        args={[undefined, undefined, instances.rafterMats.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial map={teakRich?.map ?? null} color="#6f4626" roughness={0.56} />
      </instancedMesh>
      <mesh position={[0, ROOF_RIDGE_Y - 0.14, 0]} frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[56, 0.06, 0.22]} />
        <meshStandardMaterial
          ref={coveMatRef}
          color="#fff4de"
          emissive="#ffae52"
          emissiveIntensity={0}
          toneMapped={false}
        />
      </mesh>

      {/* Perimeter Planters, Corner Palms, Bushes & Bollards */}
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

      {/* Vertical Timber Slats (Reception Screen + East-Wing Stage Open Backdrop) */}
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

      {/* ==================== ZONE A: 5-STAR OFFICIAL & RECEPTIONIST LOBBY (Z: +12 -> +19) ==================== */}
      <group name="ZoneA_ReceptionLobby">
        {/* Grand 8.4m Sculpted Travertine & Fluted-Teak Reception Counter */}
        <group position={[0, DECK_Y, 14.4]}>
          <mesh position={[0, 0.54, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[8.4, 1.06, 1.15]} />
            <meshStandardMaterial
              map={teakRich?.map ?? null}
              bumpMap={teakRich?.bumpMap ?? null}
              bumpScale={0.024}
              roughness={0.46}
            />
          </mesh>
          <mesh position={[0, 1.11, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[8.65, 0.1, 1.32]} />
            <meshPhysicalMaterial
              map={travertine?.map ?? null}
              bumpMap={travertine?.bumpMap ?? null}
              bumpScale={0.018}
              roughness={0.32}
              clearcoat={0.18}
            />
          </mesh>

          {/* Dual Sleek Reception PMS Workstations (Beveled Monitors + Glowing PMS Dashboard + Organized Desk Props) */}
          {[-2.15, 1.75].map((mx, wIdx) => (
            <group
              key={mx}
              position={[mx, 1.16, 0.04]}
              rotation={[0, wIdx === 0 ? -0.18 : 0.22, 0]}
            >
              {/* Dark Charcoal Leather Desk Mat */}
              <mesh position={[0, 0.004, 0.12]} receiveShadow renderOrder={2}>
                <boxGeometry args={[0.88, 0.008, 0.44]} />
                <meshStandardMaterial color="#1f2023" roughness={0.78} />
              </mesh>
              {/* Brushed-Aluminum L-Stand Base & Stem */}
              <mesh position={[0, 0.016, -0.14]} renderOrder={2}>
                <boxGeometry args={[0.22, 0.016, 0.16]} />
                <meshStandardMaterial color="#c4cbd2" roughness={0.28} metalness={0.86} />
              </mesh>
              <mesh position={[0, 0.16, -0.19]} renderOrder={2}>
                <boxGeometry args={[0.055, 0.28, 0.022]} />
                <meshStandardMaterial color="#c4cbd2" roughness={0.28} metalness={0.86} />
              </mesh>
              {/* Ultra-Slim Matte-Black Beveled Display Housing (0.62m x 0.36m) */}
              <mesh position={[0, 0.3, -0.15]} castShadow renderOrder={2}>
                <boxGeometry args={[0.62, 0.36, 0.024]} />
                <meshStandardMaterial color="#15181d" roughness={0.28} metalness={0.72} />
              </mesh>
              {/* Glowing Dark-Mode PMS Dashboard Screen (visible from Reception POV & staff side) */}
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
              {/* Low-Profile Wireless Keyboard & Mouse */}
              <mesh position={[-0.06, 0.016, 0.12]} castShadow renderOrder={2}>
                <boxGeometry args={[0.36, 0.014, 0.12]} />
                <meshStandardMaterial color="#272b30" roughness={0.45} metalness={0.55} />
              </mesh>
              <mesh position={[0.22, 0.018, 0.13]} castShadow renderOrder={2}>
                <boxGeometry args={[0.06, 0.022, 0.095]} />
                <meshStandardMaterial color="#272b30" roughness={0.4} metalness={0.5} />
              </mesh>
              {/* Brushed-Brass Pen Holder + Pens */}
              <mesh position={[-0.36, 0.055, -0.02]} castShadow renderOrder={2}>
                <cylinderGeometry args={[0.036, 0.038, 0.095, 14]} />
                <meshStandardMaterial color="#c8a258" roughness={0.26} metalness={0.88} />
              </mesh>
              <mesh position={[-0.35, 0.11, -0.02]} rotation={[0.14, 0, 0.18]} renderOrder={2}>
                <cylinderGeometry args={[0.005, 0.005, 0.13, 6]} />
                <meshStandardMaterial color="#1a1d22" roughness={0.3} metalness={0.7} />
              </mesh>
              {/* Stacked Guest Welcome Leather Folio Binders */}
              <mesh position={[0.42, 0.022, -0.04]} rotation={[0, 0.12, 0]} castShadow renderOrder={2}>
                <boxGeometry args={[0.24, 0.036, 0.31]} />
                <meshStandardMaterial color="#6e4427" roughness={0.68} />
              </mesh>
              <mesh position={[0.42, 0.046, -0.04]} rotation={[0, -0.08, 0]} castShadow renderOrder={2}>
                <boxGeometry args={[0.23, 0.014, 0.3]} />
                <meshStandardMaterial color="#e6dfd2" roughness={0.86} />
              </mesh>
              {/* Compact Matte-Black Resort Desk Telephone (on Station 1) */}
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

          {/* Countertop Sculpted Matte-Ceramic Ribbed Vase + Delicate Tropical Orchid & Frangipani Arrangement */}
          <group position={[-3.48, 1.16, -0.12]}>
            <mesh geometry={furn.ribbedVase} castShadow receiveShadow renderOrder={2}>
              <meshStandardMaterial color="#ece6db" roughness={0.82} metalness={0.02} />
            </mesh>
            {/* Graceful Arching Orchid Stems + Matte Velvety Cream-White Petals & Palm Frond Accents */}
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
                {/* Multi-Petal Matte-Velvety White Tropical Orchid Blooms */}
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
                    {/* Warm Golden Center Labellum */}
                    <mesh renderOrder={2}>
                      <sphereGeometry args={[0.012, 8, 6]} />
                      <meshStandardMaterial color="#f2c445" roughness={0.75} />
                    </mesh>
                  </group>
                ))}
              </group>
            ))}
            {/* Sculpted Arching Tropical Leaf Sprays */}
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

          {/* Two Symmetrical Sculpted Stone/Terracotta Floor Planters Flanking Reception Desk + Warm Uplights */}
          {[-5.15, 5.15].map((px, pIdx) => (
            <group key={px} position={[px, 0, 0]}>
              <mesh geometry={furn.floorPlanter} castShadow receiveShadow renderOrder={2}>
                <meshPhysicalMaterial
                  map={travertine?.map ?? null}
                  bumpMap={travertine?.bumpMap ?? null}
                  bumpScale={0.02}
                  color="#c9b59d"
                  roughness={0.78}
                />
              </mesh>
              {/* Recessed Warm Dusk/Night Uplight Ring Inside Planter Rim */}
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
        <group position={[0, DECK_Y + 1.55, 16.68]}>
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

        {/* Secondary Concierge Desk + Bellboy Brass Luggage Trolley */}
        <group position={[9.2, DECK_Y, 15.0]}>
          <mesh position={[0, 0.48, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[3.1, 0.96, 0.92]} />
            <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.48} />
          </mesh>
          <mesh position={[0, 1.0, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[3.26, 0.08, 1.04]} />
            <meshPhysicalMaterial map={travertine?.map ?? null} roughness={0.34} clearcoat={0.16} />
          </mesh>
          <mesh position={[-0.65, 1.24, 0.1]} castShadow renderOrder={2}>
            <boxGeometry args={[0.52, 0.32, 0.035]} />
            <meshStandardMaterial color="#181c22" roughness={0.22} metalness={0.75} />
          </mesh>
          <mesh position={[0.92, 1.22, 0]} castShadow renderOrder={2}>
            <cylinderGeometry args={[0.14, 0.18, 0.34, 14]} />
            <meshStandardMaterial color="#cfa95e" roughness={0.28} metalness={0.86} />
          </mesh>
          <group position={[2.65, 0, 0.55]}>
            <mesh position={[0, 0.12, 0]} castShadow renderOrder={2}>
              <boxGeometry args={[1.15, 0.12, 0.72]} />
              <meshStandardMaterial color="#5c2824" roughness={0.85} />
            </mesh>
            {[-0.5, 0.5].map((tx) => (
              <mesh key={tx} position={[tx, 0.96, 0]} castShadow renderOrder={2}>
                <cylinderGeometry args={[0.025, 0.025, 1.62, 8]} />
                <meshStandardMaterial color="#cfa95e" roughness={0.24} metalness={0.9} />
              </mesh>
            ))}
            <mesh position={[0, 1.76, 0]} castShadow renderOrder={2}>
              <boxGeometry args={[1.05, 0.045, 0.045]} />
              <meshStandardMaterial color="#cfa95e" roughness={0.24} metalness={0.9} />
            </mesh>
            <mesh position={[-0.18, 0.42, 0]} castShadow renderOrder={2}>
              <boxGeometry args={[0.52, 0.48, 0.28]} />
              <meshStandardMaterial color="#7a4c2d" roughness={0.64} />
            </mesh>
            <mesh position={[0.28, 0.34, 0.05]} castShadow renderOrder={2}>
              <boxGeometry args={[0.38, 0.34, 0.24]} />
              <meshStandardMaterial color="#a67c52" roughness={0.62} />
            </mesh>
          </group>
        </group>

        {/* Two Symmetrical Sculpted Welcome Lounges */}
        <WelcomeLoungeGrouping
          position={[-16.5, DECK_Y, 15.2]}
          boucle={boucle}
          rattan={rattan}
          teakRich={teakRich}
          travertine={travertine}
          ikat={ikat}
        />
        <WelcomeLoungeGrouping
          position={[19.2, DECK_Y, 15.2]}
          boucle={boucle}
          rattan={rattan}
          teakRich={teakRich}
          travertine={travertine}
          ikat={ikat}
        />
      </group>

      {/* ==================== ZONE B: SIGNATURE OVERWATER BAR & OPEN LIVE KITCHEN ==================== */}
      <group name="ZoneB_BarAndLiveKitchen">
        <group position={[-16.4, DECK_Y, 2.2]}>
          <mesh position={[0, 0.54, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[1.05, 1.08, 11.4]} />
            <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.46} />
          </mesh>
          <mesh position={[0.08, 1.12, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[1.38, 0.09, 11.65]} />
            <meshPhysicalMaterial
              map={travertine?.map ?? null}
              bumpMap={travertine?.bumpMap ?? null}
              bumpScale={0.018}
              roughness={0.32}
              clearcoat={0.18}
            />
          </mesh>
          <mesh position={[-2.65, 0.54, 5.25]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[5.4, 1.08, 1.02]} />
            <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.46} />
          </mesh>
          <mesh position={[-2.65, 1.12, 5.32]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[5.65, 0.09, 1.32]} />
            <meshPhysicalMaterial map={travertine?.map ?? null} roughness={0.32} clearcoat={0.18} />
          </mesh>
        </group>

        {/* Tiered Backlit Bottle & Glassware Display Island */}
        <group position={[-21.2, DECK_Y, 1.6]}>
          <mesh position={[0, 0.56, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[0.82, 1.12, 7.6]} />
            <meshStandardMaterial map={teakRich?.map ?? null} roughness={0.48} />
          </mesh>
          {[1.18, 1.72, 2.26].map((sy) => (
            <mesh key={sy} position={[0, sy, 0]} castShadow renderOrder={2}>
              <boxGeometry args={[0.52, 0.05, 7.3]} />
              <meshStandardMaterial color="#cfa95e" roughness={0.3} metalness={0.82} />
            </mesh>
          ))}
        </group>

        {/* 12 Sculpted Splayed-Leg Bar Stools (2 InstancedMesh draw calls) */}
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

        {/* 36 Instanced Tinted Liquor Bottles & Glassware (transmission ONLY on 'high') */}
        <instancedMesh
          ref={bottlesRef}
          args={[undefined, undefined, instances.bottleMats.length]}
          castShadow={isHighTier}
          renderOrder={3}
        >
          <cylinderGeometry args={[0.35, 0.5, 1, 10]} />
          {isHighTier ? (
            <meshPhysicalMaterial
              roughness={0.12}
              metalness={0.08}
              transmission={0.55}
              transparent
              opacity={0.9}
            />
          ) : (
            <meshStandardMaterial
              roughness={0.1}
              metalness={0.2}
              transparent
              opacity={0.62}
              envMapIntensity={1.6}
            />
          )}
        </instancedMesh>

        {/* 6 Warm Hanging Brushed-Brass Bar Pendant Lights */}
        {[-2.4, -0.5, 1.4, 3.3, 5.2, 7.1].map((pz, pIdx) => (
          <group key={pz} position={[-16.2, DECK_Y + 2.75, pz]}>
            <mesh position={[0, 1.1, 0]} renderOrder={2}>
              <cylinderGeometry args={[0.012, 0.012, 2.2, 6]} />
              <meshStandardMaterial color="#1f1d1b" roughness={0.5} metalness={0.7} />
            </mesh>
            <mesh position={[0, 0, 0]} castShadow renderOrder={2}>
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

        {/* Open Live Kitchen */}
        <group name="OpenLiveKitchen" position={[-21.2, DECK_Y, -8.8]}>
          <mesh position={[3.6, 0.5, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[1.15, 1.0, 7.6]} />
            <meshStandardMaterial color="#cfd6dc" roughness={0.25} metalness={0.85} />
          </mesh>
          <mesh position={[0, 0.48, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[2.1, 0.96, 6.8]} />
            <meshStandardMaterial color="#c6ced5" roughness={0.24} metalness={0.86} />
          </mesh>
          <mesh position={[0, 0.99, -0.8]} renderOrder={2}>
            <boxGeometry args={[1.15, 0.06, 2.4]} />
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
            <boxGeometry args={[2.35, 0.78, 6.6]} />
            <meshStandardMaterial color="#1a1d21" roughness={0.42} metalness={0.78} />
          </mesh>
          <mesh position={[0, 4.1, 0]} castShadow renderOrder={2}>
            <boxGeometry args={[0.95, 1.85, 1.4]} />
            <meshStandardMaterial color="#1d2126" roughness={0.42} metalness={0.78} />
          </mesh>
          {[-2.8, 2.8].map((rz) =>
            [-0.95, 0.95].map((rx) => (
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
        {/* Beveled Rounded-Corner Teak Tabletops (4-Seater & 6-Seater) */}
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

        {/* Sculpted Turned Teak Architectural Table Pedestals */}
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

        {/* 96 Ergonomic Sculpted Non-Boxy Dining Chairs (3 InstancedMesh draw calls) */}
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

        {/* Cordless Brushed-Brass Table Lanterns */}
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

        {/* Ceramic Dinner Plates & Stemmed Crystal Wine Glasses */}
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
          {isHighTier ? (
            <meshPhysicalMaterial
              color="#eefaff"
              transmission={0.88}
              transparent
              opacity={0.95}
              ior={1.5}
              roughness={0.06}
              metalness={0.05}
            />
          ) : (
            <meshStandardMaterial
              color="#eefaff"
              transparent
              opacity={0.34}
              roughness={0.08}
              metalness={0.22}
              envMapIntensity={1.6}
              depthWrite={false}
            />
          )}
        </instancedMesh>
      </group>

      {/* ==================== ZONE D: RELOCATED EAST-WING LIVE MUSIC STAGE (FACING DINERS, OCEAN BEHIND) ==================== */}
      <group
        name="ZoneD_LiveMusicStage"
        position={[24.0, DECK_Y, -3.0]}
        rotation={[0, -Math.PI * 0.5, 0]}
      >
        {/* Elevated Dark-Teak Stage Platform (12.2m wide x 5.6m deep, +0.65m height) */}
        <mesh position={[0, 0.325, 0]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[12.2, 0.65, 5.6]} />
          <meshStandardMaterial map={teakRich?.map ?? null} color="#4a2e19" roughness={0.5} />
        </mesh>
        {/* Wide Front Access Steps facing West toward Restaurant Diners (+Z in stage-local space) */}
        <mesh position={[0, 0.11, 3.25]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[4.4, 0.22, 0.42]} />
          <meshStandardMaterial map={teakRich?.map ?? null} color="#58371f" roughness={0.54} />
        </mesh>
        <mesh position={[0, 0.32, 2.92]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[4.4, 0.22, 0.42]} />
          <meshStandardMaterial map={teakRich?.map ?? null} color="#58371f" roughness={0.54} />
        </mesh>

        {/* Full Procedural Band Gear on Stage Top (y = 0.65 local) */}
        <group position={[0, 0.65, 0]}>
          {/* Drum Kit (Center-Rear, facing diners at +Z) */}
          <group position={[0, 0, -1.1]}>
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

          {/* Stage Electric Piano / Keyboard on X-Stand */}
          <group position={[-3.45, 0, 0.1]} rotation={[0, 0.28, 0]}>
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

          {/* Sculpted Acoustic Guitar on Stand */}
          <group position={[3.45, 0, 0.2]} rotation={[0, -0.35, 0]}>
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

          {/* 3 Vocal Mic Stands & Angled Floor Monitor Wedges */}
          {[-1.7, 0, 1.7].map((mx) => (
            <group key={mx}>
              <group position={[mx, 0, 1.85]}>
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
              <mesh position={[mx, 0.16, 2.45]} rotation={[0.42, 0, 0]} castShadow renderOrder={2}>
                <boxGeometry args={[0.56, 0.28, 0.36]} />
                <meshStandardMaterial color="#17191d" roughness={0.75} metalness={0.2} />
              </mesh>
            </group>
          ))}

          {/* Flanking Stage PA Speaker Stacks */}
          {[-5.35, 5.35].map((px) => (
            <mesh key={px} position={[px, 0.78, 2.05]} castShadow renderOrder={2}>
              <boxGeometry args={[0.68, 1.56, 0.62]} />
              <meshStandardMaterial color="#181b20" roughness={0.72} metalness={0.25} />
            </mesh>
          ))}
        </group>

        {/* Overhead Matte-Black Box-Truss Rig (InstancedMesh) */}
        <instancedMesh
          ref={trussRef}
          args={[undefined, undefined, instances.trussMats.length]}
          castShadow
          renderOrder={2}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#16191e" roughness={0.42} metalness={0.82} />
        </instancedMesh>

        {/* 8 Stage Spotlights + Silky-Smooth Custom GLSL Volumetric Light Beams (ZERO hard cone edges!) */}
        {STAGE_SPOTLIGHTS.map((spot, idx) => (
          <group key={spot.offset} position={[spot.offset, 4.08, 2.48]}>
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
            {/* Custom GLSL Fresnel + Vertical Attenuation Volumetric Cone */}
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
        position={[0, DECK_Y + 4.4, 12]}
        color="#ffbe73"
        intensity={0}
        distance={36}
        decay={2}
      />
      <pointLight
        ref={hubWarmLight2Ref}
        position={[8, DECK_Y + 4.4, -2]}
        color="#ffbe73"
        intensity={0}
        distance={36}
        decay={2}
      />
      <pointLight
        ref={barLightRef}
        position={[-17, DECK_Y + 3.8, 1]}
        color="#ffae52"
        intensity={0}
        distance={28}
        decay={2}
      />
      <pointLight
        ref={stageLightLeftRef}
        position={[22.5, DECK_Y + 3.6, -6.2]}
        color="#ffb347"
        intensity={0}
        distance={18}
        decay={2}
      />
      <pointLight
        ref={stageLightRightRef}
        position={[22.5, DECK_Y + 3.6, 0.2]}
        color="#48dbfb"
        intensity={0}
        distance={18}
        decay={2}
      />
    </group>
  );
}
