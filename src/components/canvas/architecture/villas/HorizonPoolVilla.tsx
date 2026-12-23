"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Addition, Base, Geometry, Subtraction } from "@react-three/csg";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import {
  getConcreteTextures,
  getTeakTextures,
} from "@/lib/proceduralTextures";
import { useResortStore } from "@/store/useResortStore";
import { SunLoungerGroup, type SunLoungerPlacement } from "../primitives/SunLounger";
import { VillaInterior } from "../primitives/VillaInterior";
import { VillaEntranceDoor } from "../primitives/VillaEntranceDoor";
import { useVillaInteraction } from "./useVillaInteraction";
import type { VillaPlacementProps } from "./LagoonDeckVilla";

const DECK_Y = 1.15;

const POOL_LOUNGERS: SunLoungerPlacement[] = [
  { position: [-2.8, 0.0, 2.25], rotationY: Math.PI * 0.5 },
  { position: [-2.8, 0.0, 1.15], rotationY: Math.PI * 0.5 },
];

/**
 * Unit 02 — Residensi Cakrawala / Horizon Pool Residence (145 m², 2–3 Dewasa)
 * Self-contained & cluster-ready (parameterized by position & rotationY).
 */
export function HorizonPoolVilla({
  position = [0.0, DECK_Y, -14.0],
  rotationY = 0,
  villaId = "horizon-pool",
  isClusterClone = false,
}: VillaPlacementProps = {}) {
  const interaction = useVillaInteraction(villaId);
  const qualityTier = useResortStore((s) => s.qualityTier);
  const isHighTier = qualityTier === "high";
  const renderInterior = !isClusterClone || isHighTier;
  const renderPointLight = !isClusterClone || isHighTier;

  const pergolaLouversRef = useRef<THREE.InstancedMesh | null>(null);
  const mullionsRef = useRef<THREE.InstancedMesh | null>(null);

  const poolWaterMeshRef = useRef<THREE.Mesh | null>(null);
  const poolWaterMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const poolLedMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const poolLightRef = useRef<THREE.PointLight | null>(null);

  const interiorWallMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const coveLightMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const interiorLightRef = useRef<THREE.PointLight | null>(null);

  const atmoRef = useRef(createAtmosphereState());

  const concrete = useMemo(
    () => (typeof document !== "undefined" ? getConcreteTextures() : null),
    []
  );
  const teak = useMemo(
    () => (typeof document !== "undefined" ? getTeakTextures() : null),
    []
  );

  // 1. Slatted Matte-Black Steel Pergola (columns, beams & 15 parallel louvers in 1 InstancedMesh)
  const pergolaMatrices = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const pX = -2.35;
    const pZ = 1.85;
    const pW = 3.5;
    const pD = 2.6;
    const topY = 2.95;

    // 2 front matte-black steel support columns
    for (const sx of [-1, 1]) {
      dummy.position.set(pX + sx * (pW * 0.5 - 0.08), topY * 0.5, pZ + pD * 0.5 - 0.08);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.11, topY, 0.11);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    // Perimeter steel pergola frame beams
    for (const sz of [-1, 1]) {
      dummy.position.set(pX, topY, pZ + sz * (pD * 0.5 - 0.06));
      dummy.scale.set(pW, 0.14, 0.12);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    for (const sx of [-1, 1]) {
      dummy.position.set(pX + sx * (pW * 0.5 - 0.06), topY, pZ);
      dummy.scale.set(0.12, 0.14, pD);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }

    // 15 crisp parallel shadow-casting steel louver slats
    const slats = 15;
    for (let i = 0; i < slats; i++) {
      const t = i / (slats - 1) - 0.5;
      dummy.position.set(pX + t * (pW - 0.34), topY + 0.01, pZ);
      dummy.scale.set(0.055, 0.12, pD - 0.16);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }

    return mats;
  }, []);

  // 2. Bronze glazing mullions for L-plan panoramic windows (1 InstancedMesh)
  const mullionMatrices = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    // West wing East-facing glass wall overlooking the infinity pool (x = -0.45, z: -0.6 -> +0.9)
    for (const z of [-0.55, 0.18, 0.92]) {
      dummy.position.set(-0.45, 1.45, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.06, 2.8, 0.06);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    // North wing South-facing glass wall overlooking the infinity pool (z = -0.65, x: -0.45 -> +4.05)
    for (const x of [0.65, 1.8, 2.95, 4.02]) {
      dummy.position.set(x, 1.45, -0.65);
      dummy.scale.set(0.06, 2.8, 0.06);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    // West wing South terrace glass sliders (z = 0.92, x: -3.95 -> -0.45)
    for (const x of [-3.92, -2.75, -1.6]) {
      dummy.position.set(x, 1.45, 0.92);
      dummy.scale.set(0.06, 2.8, 0.06);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }

    return mats;
  }, []);

  useEffect(() => {
    if (pergolaLouversRef.current) {
      pergolaMatrices.forEach((m, i) => pergolaLouversRef.current!.setMatrixAt(i, m));
      pergolaLouversRef.current.instanceMatrix.needsUpdate = true;
    }
    if (mullionsRef.current) {
      mullionMatrices.forEach((m, i) => mullionsRef.current!.setMatrixAt(i, m));
      mullionsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [pergolaMatrices, mullionMatrices]);

  // Transient Dusk/Night lighting (poolGlow + interiorWarmth) & gentle pool shimmer — ZERO React re-renders
  useFrame((state) => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);

    const warmth = atmo.interiorWarmth;
    const poolGlow = atmo.poolGlow;

    if (interiorWallMatRef.current) {
      interiorWallMatRef.current.emissiveIntensity = warmth * 1.15;
    }
    if (coveLightMatRef.current) {
      coveLightMatRef.current.emissiveIntensity = warmth * 3.4;
    }
    if (interiorLightRef.current) {
      interiorLightRef.current.intensity = warmth * 18.0;
    }

    if (poolLedMatRef.current) {
      poolLedMatRef.current.emissiveIntensity = 0.25 + poolGlow * 3.8;
    }
    if (poolWaterMatRef.current) {
      poolWaterMatRef.current.emissiveIntensity = 0.06 + poolGlow * 1.15;
    }
    if (poolLightRef.current) {
      poolLightRef.current.intensity = poolGlow * 16.5;
    }
    if (poolWaterMeshRef.current) {
      poolWaterMeshRef.current.position.y =
        0.58 + Math.sin(state.clock.elapsedTime * 1.8) * 0.008;
    }
  });

  return (
    <group
      name="HorizonPoolVilla"
      position={position}
      rotation={[0, rotationY, 0]}
      {...interaction}
    >
      {/* CSG L-Plan Tropical Brutalist Concrete Pavilion Shell (DoubleSide for 360 POV) */}
      <mesh
        position={[0, 1.5, 0]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <Geometry>
          {/* Main West Wing */}
          <Base position={[-2.25, 0, -1.25]}>
            <boxGeometry args={[3.9, 3.0, 4.5]} />
          </Base>
          {/* Connected North-East Master Wing forming L-Plan */}
          <Addition position={[1.9, 0, -2.05]}>
            <boxGeometry args={[4.6, 3.0, 2.9]} />
          </Addition>
          {/* Hollow West Wing Interior */}
          <Subtraction position={[-2.25, -0.02, -1.25]}>
            <boxGeometry args={[3.42, 2.82, 4.02]} />
          </Subtraction>
          {/* Hollow North-East Master Wing Interior */}
          <Subtraction position={[1.75, -0.02, -2.05]}>
            <boxGeometry args={[4.45, 2.82, 2.42]} />
          </Subtraction>
          {/* WIDE INTERIOR CONNECTING PORTAL between Living Lounge & Master Bedroom (1.65m wide x 2.38m high) */}
          <Subtraction position={[-0.5, -0.24, -1.78]}>
            <boxGeometry args={[0.85, 2.38, 1.65]} />
          </Subtraction>
          {/* Panoramic South Window Opening under Pergola */}
          <Subtraction position={[-2.2, -0.04, 0.92]}>
            <boxGeometry args={[3.35, 2.76, 0.55]} />
          </Subtraction>
          {/* Panoramic East Opening onto Infinity Pool */}
          <Subtraction position={[-0.38, -0.04, 0.18]}>
            <boxGeometry args={[0.55, 2.76, 1.85]} />
          </Subtraction>
          {/* Panoramic South Opening from North-East Wing onto Infinity Pool */}
          <Subtraction position={[1.85, -0.04, -0.65]}>
            <boxGeometry args={[4.25, 2.76, 0.55]} />
          </Subtraction>
        </Geometry>
        <meshStandardMaterial
          map={concrete?.map ?? null}
          roughnessMap={concrete?.roughnessMap ?? null}
          bumpMap={concrete?.bumpMap ?? null}
          bumpScale={0.022}
          color="#e4ded4"
          roughness={0.86}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Cantilevered L-Plan Concrete Roof Overhang */}
      <mesh
        position={[0, 3.12, 0]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <Geometry>
          <Base position={[-2.25, 0, -1.15]}>
            <boxGeometry args={[4.8, 0.28, 5.4]} />
          </Base>
          <Addition position={[2.0, 0, -1.95]}>
            <boxGeometry args={[5.2, 0.28, 3.8]} />
          </Addition>
        </Geometry>
        <meshStandardMaterial
          map={concrete?.map ?? null}
          roughnessMap={concrete?.roughnessMap ?? null}
          bumpMap={concrete?.bumpMap ?? null}
          bumpScale={0.02}
          color="#ece6dc"
          roughness={0.84}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Warm Teak Roof Soffit & Cove Light Strip */}
      <mesh position={[-2.25, 2.95, -1.15]} receiveShadow frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[4.4, 0.05, 5.0]} />
        <meshStandardMaterial map={teak?.map ?? null} color="#c89b6e" roughness={0.78} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[2.0, 2.95, -1.95]} receiveShadow frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[4.8, 0.05, 3.4]} />
        <meshStandardMaterial map={teak?.map ?? null} color="#c89b6e" roughness={0.78} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0.45, 2.9, -1.95]} frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[6.8, 0.04, 0.14]} />
        <meshStandardMaterial
          ref={coveLightMatRef}
          color="#fff4de"
          emissive="#ffae52"
          emissiveIntensity={0}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* Warm Backlit Interior Feature Wall */}
      <mesh position={[0.2, 1.45, -3.22]} receiveShadow frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[7.8, 2.7, 0.08]} />
        <meshStandardMaterial
          ref={interiorWallMatRef}
          map={teak?.map ?? null}
          color="#c49468"
          emissive="#ff9f43"
          emissiveIntensity={0}
          roughness={0.74}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Solid Teak Architectural Portal Trim & Open Sliding Screen between Living Lounge and Master Bedroom */}
      <group name="LoungeToBedroomPortal" position={[-0.5, 0, -1.78]}>
        {/* North & South Teak Portal Jambs */}
        <mesh position={[0, 1.2, -0.82]} castShadow renderOrder={2}>
          <boxGeometry args={[0.26, 2.4, 0.08]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#7c5230" roughness={0.52} />
        </mesh>
        <mesh position={[0, 1.2, 0.82]} castShadow renderOrder={2}>
          <boxGeometry args={[0.26, 2.4, 0.08]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#7c5230" roughness={0.52} />
        </mesh>
        {/* Top Teak Portal Header Lintel */}
        <mesh position={[0, 2.42, 0]} castShadow renderOrder={2}>
          <boxGeometry args={[0.28, 0.09, 1.72]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#7c5230" roughness={0.52} />
        </mesh>
        {/* Open Sliding Teak-Slat Screen pushed cleanly against North cheek (leaving full 1.5m walkway clear!) */}
        <group position={[0.16, 1.18, -1.06]}>
          {[-0.24, -0.12, 0, 0.12, 0.24].map((sz) => (
            <mesh key={sz} position={[0, 0, sz]} castShadow renderOrder={2}>
              <boxGeometry args={[0.04, 2.34, 0.065]} />
              <meshStandardMaterial map={teak?.map ?? null} color="#8c5f38" roughness={0.56} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Privacy Solid Teak Main Entrance Door framed into the South Pergola Arrival Wall */}
      <VillaEntranceDoor
        position={[-1.06, 0, 0.92]}
        rotationY={0}
        width={1.14}
        height={2.42}
        sconceSide={-1}
      />

      {/* Complete Modular Suite Interior (Hero always full; clones full on 'high', smart LOD culled on 'low'/'medium') */}
      {renderInterior && (
        <VillaInterior tier="horizon" isClusterClone={isClusterClone} />
      )}

      {/* Bronze Glazing Mullions + Panoramic Glass */}
      <instancedMesh
        ref={mullionsRef}
        args={[undefined, undefined, mullionMatrices.length]}
        castShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#262320" roughness={0.38} metalness={0.68} />
      </instancedMesh>
      <mesh position={[1.8, 1.45, -0.65]} renderOrder={3}>
        <boxGeometry args={[4.45, 2.74, 0.03]} />
        <meshPhysicalMaterial
          color="#d8f2f7"
          transparent
          opacity={0.28}
          roughness={0.08}
          metalness={0.1}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[-2.2, 1.45, 0.92]} renderOrder={3}>
        <boxGeometry args={[3.48, 2.74, 0.03]} />
        <meshPhysicalMaterial
          color="#d8f2f7"
          transparent
          opacity={0.28}
          roughness={0.08}
          metalness={0.1}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[-0.45, 1.45, 0.18]} renderOrder={3}>
        <boxGeometry args={[0.03, 2.74, 1.55]} />
        <meshPhysicalMaterial
          color="#d8f2f7"
          transparent
          opacity={0.28}
          roughness={0.08}
          metalness={0.1}
          depthWrite={false}
        />
      </mesh>

      {/* SIGNATURE FEATURE #1: CSG-Carved Glass-Edge Infinity Pool */}
      <group name="CSGInfinityPool" position={[2.1, 0, 1.25]}>
        {/* CSG Concrete Pool Basin (carved interior water cavity + front viewing edge cutout) */}
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow renderOrder={2}>
          <Geometry>
            <Base>
              <boxGeometry args={[4.1, 0.72, 3.0]} />
            </Base>
            {/* Carve interior pool cavity */}
            <Subtraction position={[0.05, 0.14, 0.05]}>
              <boxGeometry args={[3.66, 0.68, 2.56]} />
            </Subtraction>
            {/* Carve dramatic South ocean-facing infinity glass wall opening */}
            <Subtraction position={[0.05, 0.16, 1.42]}>
              <boxGeometry args={[3.52, 0.56, 0.38]} />
            </Subtraction>
            {/* Carve East corner infinity glass wall opening */}
            <Subtraction position={[1.98, 0.16, 0.05]}>
              <boxGeometry args={[0.38, 0.56, 2.42]} />
            </Subtraction>
          </Geometry>
          <meshStandardMaterial
            map={concrete?.map ?? null}
            roughnessMap={concrete?.roughnessMap ?? null}
            bumpMap={concrete?.bumpMap ?? null}
            bumpScale={0.02}
            color="#dfd9ce"
            roughness={0.82}
            metalness={0.04}
          />
        </mesh>

        {/* Pool Interior Ceramic Aqua Liner Floor */}
        <mesh position={[0.04, 0.16, 0.04]} receiveShadow renderOrder={2}>
          <boxGeometry args={[3.64, 0.04, 2.54]} />
          <meshStandardMaterial color="#19a8b8" roughness={0.35} metalness={0.08} />
        </mesh>

        {/* Recessed Underwater Cyan-Aqua LED Perimeter Strip (transient Dusk/Night poolGlow) */}
        <mesh position={[0.04, 0.44, -1.21]} renderOrder={2}>
          <boxGeometry args={[3.55, 0.07, 0.05]} />
          <meshStandardMaterial
            ref={poolLedMatRef}
            color="#a6fffb"
            emissive="#12f2e8"
            emissiveIntensity={0.25}
            toneMapped={false}
          />
        </mesh>

        {/* Luminous Turquoise Infinity Pool Water Surface (tiered: Physical on 'high', lightweight Standard on 'low'/'medium') */}
        <mesh ref={poolWaterMeshRef} position={[0.04, 0.58, 0.04]} renderOrder={3}>
          <boxGeometry args={[3.62, 0.42, 2.52]} />
          {isHighTier ? (
            <meshPhysicalMaterial
              ref={poolWaterMatRef as React.RefObject<THREE.MeshPhysicalMaterial | null>}
              color="#20e5dc"
              emissive="#0fd9d9"
              emissiveIntensity={0.08}
              transparent
              opacity={0.78}
              roughness={0.08}
              metalness={0.05}
              ior={1.33}
              reflectivity={0.9}
            />
          ) : (
            <meshStandardMaterial
              ref={poolWaterMatRef}
              color="#1abc9c"
              emissive="#0fd9d9"
              emissiveIntensity={0.08}
              transparent
              opacity={0.72}
              roughness={0.1}
              metalness={0.08}
            />
          )}
        </mesh>

        {/* Structural Infinity Pool Edges (transmission ONLY on 'high'; zero extra render passes on 'low'/'medium') */}
        <mesh position={[0.05, 0.43, 1.44]} renderOrder={4}>
          <boxGeometry args={[3.64, 0.58, 0.08]} />
          {isHighTier ? (
            <meshPhysicalMaterial
              color="#c7f9ff"
              transmission={0.92}
              transparent
              opacity={1}
              ior={1.49}
              thickness={0.35}
              roughness={0.05}
              metalness={0.02}
            />
          ) : (
            <meshStandardMaterial
              color="#c7f9ff"
              transparent
              opacity={0.32}
              roughness={0.08}
              metalness={0.18}
              envMapIntensity={1.6}
              depthWrite={false}
            />
          )}
        </mesh>
        <mesh position={[1.99, 0.43, 0.05]} renderOrder={4}>
          <boxGeometry args={[0.08, 0.58, 2.56]} />
          {isHighTier ? (
            <meshPhysicalMaterial
              color="#c7f9ff"
              transmission={0.92}
              transparent
              opacity={1}
              ior={1.49}
              thickness={0.35}
              roughness={0.05}
              metalness={0.02}
            />
          ) : (
            <meshStandardMaterial
              color="#c7f9ff"
              transparent
              opacity={0.32}
              roughness={0.08}
              metalness={0.18}
              envMapIntensity={1.6}
              depthWrite={false}
            />
          )}
        </mesh>

        {/* Localized Dusk/Night Underwater Turquoise Pool Glow */}
        {renderPointLight && (
          <pointLight
            ref={poolLightRef}
            position={[0.1, 0.85, 0.2]}
            color="#24f0e8"
            intensity={0}
            distance={12}
            decay={2}
          />
        )}
      </group>

      {/* SIGNATURE FEATURE #2: Slatted Matte-Black Steel Pergola (InstancedMesh) */}
      <instancedMesh
        ref={pergolaLouversRef}
        name="SlattedSteelPergola"
        args={[undefined, undefined, pergolaMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1d2126" roughness={0.42} metalness={0.78} />
      </instancedMesh>

      {/* Poolside Sun Loungers beneath the Slatted Pergola */}
      <SunLoungerGroup placements={POOL_LOUNGERS} />

      {/* Warm Dusk/Night Interior Illumination */}
      {renderPointLight && (
        <pointLight
          ref={interiorLightRef}
          position={[0.2, 2.35, -1.7]}
          color="#ffba6b"
          intensity={0}
          distance={15}
          decay={2}
        />
      )}
    </group>
  );
}
