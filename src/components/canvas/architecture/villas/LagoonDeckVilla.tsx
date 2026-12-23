"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Base, Geometry, Subtraction } from "@react-three/csg";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import {
  getConcreteTextures,
  getTeakTextures,
} from "@/lib/proceduralTextures";
import type { VillaId } from "@/config/villas.config";
import { useResortStore } from "@/store/useResortStore";
import { SunLounger } from "../primitives/SunLounger";
import { VillaInterior } from "../primitives/VillaInterior";
import { VillaEntranceDoor } from "../primitives/VillaEntranceDoor";
import { useVillaInteraction } from "./useVillaInteraction";

const DECK_Y = 1.15;

export interface VillaPlacementProps {
  position?: [number, number, number];
  rotationY?: number;
  villaId?: VillaId;
  /** When true, skips unseen interior micro-props & extra pointLights for 60 FPS cluster scaling */
  isClusterClone?: boolean;
}

/**
 * Unit 01 — Vila Dermaga Laguna / Lagoon Deck Villa (85 m², 2 Dewasa)
 * Self-contained & cluster-ready (parameterized by position, rotationY & isClusterClone).
 */
export function LagoonDeckVilla({
  position = [-18.0, DECK_Y, -4.0],
  rotationY = 0,
  villaId = "lagoon-deck",
  isClusterClone = false,
}: VillaPlacementProps = {}) {
  const interaction = useVillaInteraction(villaId);
  const qualityTier = useResortStore((s) => s.qualityTier);
  const renderInterior = !isClusterClone || qualityTier === "high";
  const renderPointLight = !isClusterClone || qualityTier === "high";

  const netMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const ladderRungsRef = useRef<THREE.InstancedMesh | null>(null);
  const mullionsRef = useRef<THREE.InstancedMesh | null>(null);

  const interiorWallMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const coveLightMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const interiorPointLightRef = useRef<THREE.PointLight | null>(null);
  const atmoRef = useRef(createAtmosphereState());

  const concrete = useMemo(
    () => (typeof document !== "undefined" ? getConcreteTextures() : null),
    []
  );
  const teak = useMemo(
    () => (typeof document !== "undefined" ? getTeakTextures() : null),
    []
  );

  // 1. Overwater catamaran hammock net (woven InstancedMesh rope grid with subtle catenary sag)
  const netMatrices = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const netW = 2.45;
    const netD = 1.85;
    const centerX = 0.55;
    const centerZ = 3.85;
    const baseY = -0.02;

    // Longitudinal ropes (13 strands along Z)
    const countX = 13;
    for (let i = 0; i < countX; i++) {
      const u = i / (countX - 1) - 0.5; // -0.5 -> +0.5
      const sag = (1 - 4 * u * u) * 0.085;
      dummy.position.set(centerX + u * netW, baseY - sag, centerZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.018, 0.018, netD);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }

    // Transverse ropes (11 strands along X)
    const countZ = 11;
    for (let j = 0; j < countZ; j++) {
      const v = j / (countZ - 1) - 0.5;
      const sag = (1 - 4 * v * v) * 0.085;
      dummy.position.set(centerX, baseY - sag, centerZ + v * netD);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(netW, 0.018, 0.018);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }

    return mats;
  }, []);

  // 2. Brushed stainless-steel sea ladder (twin TubeGeometry curved rails + 5 horizontal rungs)
  const { leftRailGeo, rightRailGeo, rungMatrices } = useMemo(() => {
    const makeRail = (xOffset: number) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(xOffset, 0.0, 2.45),
        new THREE.Vector3(xOffset, 0.72, 2.52),
        new THREE.Vector3(xOffset, 0.78, 2.86),
        new THREE.Vector3(xOffset, 0.22, 3.04),
        new THREE.Vector3(xOffset, -0.72, 3.06),
        new THREE.Vector3(xOffset, -1.55, 3.06),
      ]);
      return new THREE.TubeGeometry(curve, 24, 0.028, 10, false);
    };

    const ladderCenterX = -1.55;
    const halfW = 0.26;

    const rMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 5; i++) {
      const ry = -0.14 - i * 0.31;
      dummy.position.set(ladderCenterX, ry, 3.05);
      dummy.rotation.set(0, 0, Math.PI * 0.5);
      dummy.scale.set(1, halfW * 2, 1);
      dummy.updateMatrix();
      rMats.push(dummy.matrix.clone());
    }

    return {
      leftRailGeo: makeRail(ladderCenterX - halfW),
      rightRailGeo: makeRail(ladderCenterX + halfW),
      rungMatrices: rMats,
    };
  }, []);

  // 3. Architectural bronze glazing mullions (batched in 1 InstancedMesh)
  const mullionMatrices = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    // South oceanfront glass wall mullions (at z = 0.88, spanning x: -2.46 -> +2.42)
    for (const x of [-2.46, -0.88, 0.22, 1.32, 2.42]) {
      dummy.position.set(x, 1.42, 0.88);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.06, 2.74, 0.08);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    // Horizontal top & bottom south rails
    for (const y of [0.06, 2.78]) {
      dummy.position.set(-0.02, y, 0.88);
      dummy.scale.set(4.94, 0.07, 0.09);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    // South-West scenic bathroom window mullions (at x = -2.56, spanning z: -0.35 -> +0.88)
    for (const z of [-0.32, 0.28, 0.84]) {
      dummy.position.set(-2.56, 1.42, z);
      dummy.scale.set(0.08, 2.74, 0.06);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }

    return mats;
  }, []);

  useEffect(() => {
    if (netMeshRef.current) {
      netMatrices.forEach((m, i) => netMeshRef.current!.setMatrixAt(i, m));
      netMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (ladderRungsRef.current) {
      rungMatrices.forEach((m, i) => ladderRungsRef.current!.setMatrixAt(i, m));
      ladderRungsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (mullionsRef.current) {
      mullionMatrices.forEach((m, i) => mullionsRef.current!.setMatrixAt(i, m));
      mullionsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [netMatrices, rungMatrices, mullionMatrices]);

  useEffect(() => {
    return () => {
      leftRailGeo.dispose();
      rightRailGeo.dispose();
    };
  }, [leftRailGeo, rightRailGeo]);

  // Transient Dusk/Night interior warmth sync — ZERO React re-renders
  useFrame(() => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    const warmth = atmo.interiorWarmth;

    if (interiorWallMatRef.current) {
      interiorWallMatRef.current.emissiveIntensity = warmth * 1.15;
    }
    if (coveLightMatRef.current) {
      coveLightMatRef.current.emissiveIntensity = warmth * 3.4;
    }
    if (interiorPointLightRef.current) {
      interiorPointLightRef.current.intensity = warmth * 16.0;
    }
  });

  return (
    <group
      name="LagoonDeckVilla"
      position={position}
      rotation={[0, rotationY, 0]}
      {...interaction}
    >
      {/* CSG Board-Formed Concrete Pavilion Shell (5.5m wide: West Private Bath + Center Bedroom + East Clear Foyer) */}
      <mesh
        position={[0.1, 1.46, -0.78]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <Geometry>
          <Base>
            <boxGeometry args={[5.5, 2.92, 3.55]} />
          </Base>
          {/* Hollow interior volume (X: -2.40 -> +2.60, Z: -2.32 -> +0.76) */}
          <Subtraction position={[0, -0.02, 0]}>
            <boxGeometry args={[5.0, 2.74, 3.08]} />
          </Subtraction>
          {/* Panoramic South oceanfront sliding glass opening */}
          <Subtraction position={[-0.08, -0.02, 1.65]}>
            <boxGeometry args={[4.85, 2.72, 0.55]} />
          </Subtraction>
          {/* South-West scenic bathroom bay window (keeps West rear solid behind toilet/vanity) */}
          <Subtraction position={[-2.62, -0.02, 1.02]}>
            <boxGeometry args={[0.55, 2.72, 1.28]} />
          </Subtraction>
          {/* East pier entry doorway (opens into dedicated clear Entry Foyer, far from bathroom) */}
          <Subtraction position={[2.62, -0.2, 0.65]}>
            <boxGeometry args={[0.55, 2.38, 1.18]} />
          </Subtraction>
        </Geometry>
        <meshStandardMaterial
          map={concrete?.map ?? null}
          roughnessMap={concrete?.roughnessMap ?? null}
          bumpMap={concrete?.bumpMap ?? null}
          bumpScale={0.022}
          color="#e5dfd5"
          roughness={0.86}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Solid Interior Partition Wall separating West Private En-Suite Bathroom from Center Bedroom (with 1.0m pocket doorway) */}
      <group name="LagoonBathroomPartition">
        {/* Rear Solid Wall Segment (Z: -2.32 -> -0.28) */}
        <mesh position={[-0.88, 1.42, -1.3]} castShadow receiveShadow frustumCulled={false} renderOrder={2}>
          <boxGeometry args={[0.14, 2.74, 2.04]} />
          <meshStandardMaterial
            map={concrete?.map ?? null}
            color="#e3ddd3"
            roughness={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Upper Doorway Header Lintel above 1.0m Bathroom Doorway (Z: -0.28 -> +0.76, Y: 2.36 -> 2.78) */}
        <mesh position={[-0.88, 2.57, 0.24]} castShadow receiveShadow frustumCulled={false} renderOrder={2}>
          <boxGeometry args={[0.14, 0.42, 1.04]} />
          <meshStandardMaterial
            map={concrete?.map ?? null}
            color="#e3ddd3"
            roughness={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Solid Teak Pocket Door Jamb Trim & Open Sliding Slatted Door Panel */}
        <mesh position={[-0.88, 1.18, -0.26]} renderOrder={2}>
          <boxGeometry args={[0.17, 2.36, 0.06]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#7c5230" roughness={0.55} />
        </mesh>
        <mesh position={[-0.88, 2.36, 0.24]} renderOrder={2}>
          <boxGeometry args={[0.17, 0.06, 1.04]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#7c5230" roughness={0.55} />
        </mesh>
        <mesh position={[-0.78, 1.18, -0.78]} castShadow renderOrder={2}>
          <boxGeometry args={[0.045, 2.32, 0.92]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#8c5f38" roughness={0.58} />
        </mesh>
      </group>

      {/* Cantilevered Brutalist Concrete Roof Slab */}
      <RoundedBox
        args={[6.85, 0.28, 4.65]}
        radius={0.03}
        smoothness={2}
        position={[0.02, 3.04, -0.58]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <meshStandardMaterial
          map={concrete?.map ?? null}
          roughnessMap={concrete?.roughnessMap ?? null}
          bumpMap={concrete?.bumpMap ?? null}
          bumpScale={0.02}
          color="#eae4da"
          roughness={0.84}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </RoundedBox>

      {/* Warm Teak Underside Ceiling Soffit */}
      <mesh position={[0.02, 2.88, -0.58]} receiveShadow frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[6.45, 0.05, 4.25]} />
        <meshStandardMaterial
          map={teak?.map ?? null}
          roughnessMap={teak?.roughnessMap ?? null}
          color="#c89b6e"
          roughness={0.78}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Recessed Linear Architectural Cove Light Strip */}
      <mesh position={[0.1, 2.83, -0.78]} frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[4.6, 0.04, 2.65]} />
        <meshStandardMaterial
          ref={coveLightMatRef}
          color="#fff4de"
          emissive="#ffae52"
          emissiveIntensity={0}
          roughness={0.35}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* Warm Interior Back Feature Wall */}
      <mesh position={[0.1, 1.4, -2.28]} receiveShadow frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[4.92, 2.65, 0.08]} />
        <meshStandardMaterial
          ref={interiorWallMatRef}
          map={teak?.map ?? null}
          color="#c49468"
          emissive="#ff9f43"
          emissiveIntensity={0}
          roughness={0.72}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Privacy Solid Teak Main Entrance Door sealing the East Jetty Entry Cutout (clear Entry Foyer inside) */}
      <VillaEntranceDoor
        position={[2.725, 0, -0.13]}
        rotationY={Math.PI * 0.5}
        width={1.18}
        height={2.42}
        sconceSide={1}
      />

      {/* Welcoming Entry Foyer Teak Console Bench & Decorative Wall Mirror along East Wall North of Main Door */}
      <group
        name="EntryFoyerConsole"
        position={[2.38, 0, -1.16]}
        rotation={[0, -Math.PI * 0.5, 0]}
      >
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[0.78, 0.07, 0.34]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#8a5b34" roughness={0.54} />
        </mesh>
        {[-0.31, 0.31].map((lx) => (
          <mesh key={lx} position={[lx, 0.21, 0]} castShadow renderOrder={2}>
            <boxGeometry args={[0.045, 0.42, 0.28]} />
            <meshStandardMaterial color="#25282d" roughness={0.45} metalness={0.7} />
          </mesh>
        ))}
        {/* Sculpted Ceramic Welcome Vessel on Console */}
        <mesh position={[-0.18, 0.57, 0]} castShadow renderOrder={2}>
          <cylinderGeometry args={[0.055, 0.085, 0.24, 14]} />
          <meshStandardMaterial color="#e6dfd2" roughness={0.68} />
        </mesh>
        {/* Framed Brushed-Brass Circular Foyer Wall Mirror */}
        <mesh position={[0, 1.48, -0.17]} renderOrder={2}>
          <torusGeometry args={[0.3, 0.018, 10, 28]} />
          <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
        </mesh>
        <mesh position={[0, 1.48, -0.175]} renderOrder={2}>
          <circleGeometry args={[0.29, 28]} />
          <meshStandardMaterial color="#d8e3e8" metalness={0.94} roughness={0.06} />
        </mesh>
      </group>

      {/* Complete Modular Suite Interior (Hero & Clones full Phase 9 quality) */}
      {renderInterior && (
        <VillaInterior tier="lagoon" isClusterClone={isClusterClone} />
      )}

      {/* Floor-to-Ceiling Panoramic Glass Panels & Bronze Mullions */}
      <instancedMesh
        ref={mullionsRef}
        args={[undefined, undefined, mullionMatrices.length]}
        castShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#2a2623" roughness={0.38} metalness={0.68} />
      </instancedMesh>

      {/* South & South-West Clear Architectural Glazing */}
      <mesh position={[-0.02, 1.42, 0.88]} renderOrder={3}>
        <boxGeometry args={[4.86, 2.68, 0.03]} />
        <meshPhysicalMaterial
          color="#d8f2f7"
          transparent
          opacity={0.28}
          roughness={0.08}
          metalness={0.1}
          reflectivity={0.9}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[-2.56, 1.42, 0.25]} renderOrder={3}>
        <boxGeometry args={[0.03, 2.68, 1.22]} />
        <meshPhysicalMaterial
          color="#d8f2f7"
          transparent
          opacity={0.28}
          roughness={0.08}
          metalness={0.1}
          reflectivity={0.9}
          depthWrite={false}
        />
      </mesh>

      {/* SIGNATURE FEATURE #1: Overwater Catamaran Hammock Net Frame + Woven Grid */}
      <group name="OverwaterHammockNet">
        {/* Cantilevered Teak Perimeter Frame projecting over the turquoise lagoon */}
        <mesh position={[-0.72, -0.04, 3.85]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[0.14, 0.12, 2.02]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#d6b086" roughness={0.8} />
        </mesh>
        <mesh position={[1.82, -0.04, 3.85]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[0.14, 0.12, 2.02]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#d6b086" roughness={0.8} />
        </mesh>
        <mesh position={[0.55, -0.04, 4.82]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[2.68, 0.12, 0.14]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#d6b086" roughness={0.8} />
        </mesh>
        {/* Woven Grid Rope Strands (InstancedMesh) */}
        <instancedMesh
          ref={netMeshRef}
          args={[undefined, undefined, netMatrices.length]}
          castShadow
          renderOrder={2}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#ebe4d6" roughness={0.92} metalness={0.0} />
        </instancedMesh>
      </group>

      {/* SIGNATURE FEATURE #2: Brushed Steel Sea Ladder (TubeGeometry) */}
      <group name="BrushedSteelSeaLadder">
        <mesh geometry={leftRailGeo} castShadow renderOrder={2}>
          <meshStandardMaterial color="#d8dee3" roughness={0.22} metalness={0.92} />
        </mesh>
        <mesh geometry={rightRailGeo} castShadow renderOrder={2}>
          <meshStandardMaterial color="#d8dee3" roughness={0.22} metalness={0.92} />
        </mesh>
        <instancedMesh
          ref={ladderRungsRef}
          args={[undefined, undefined, rungMatrices.length]}
          castShadow
          renderOrder={2}
        >
          <cylinderGeometry args={[0.022, 0.022, 1, 8]} />
          <meshStandardMaterial color="#d8dee3" roughness={0.24} metalness={0.9} />
        </instancedMesh>
      </group>

      {/* Private Sun Deck Lounger */}
      <SunLounger position={[1.95, 0.0, 1.9]} rotationY={Math.PI * 0.12} />

      {/* Warm Dusk/Night Interior Illumination (Hero always; clones on 'high', emissive glow on 'low'/'medium') */}
      {renderPointLight && (
        <pointLight
          ref={interiorPointLightRef}
          position={[0.45, 2.35, -0.6]}
          color="#ffbb6e"
          intensity={0}
          distance={13}
          decay={2}
        />
      )}
    </group>
  );
}
