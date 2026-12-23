"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Base, Geometry, Subtraction } from "@react-three/csg";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import {
  getConcreteTextures,
  getLinenTextures,
  getNaturalTeakRichTextures,
  getTeakTextures,
} from "@/lib/proceduralTextures";
import { useResortStore } from "@/store/useResortStore";
import { VillaInterior } from "../primitives/VillaInterior";
import { VillaEntranceDoor } from "../primitives/VillaEntranceDoor";
import { useVillaInteraction } from "./useVillaInteraction";
import type { VillaPlacementProps } from "./LagoonDeckVilla";

const DECK_Y = 1.15;

const FLAME_SEEDS = [
  { x: 0.0, z: 0.0, h: 0.52, r: 0.14, speed: 6.2, phase: 0.0 },
  { x: 0.14, z: 0.09, h: 0.42, r: 0.11, speed: 7.4, phase: 1.3 },
  { x: -0.15, z: 0.08, h: 0.44, r: 0.12, speed: 6.8, phase: 2.5 },
  { x: 0.08, z: -0.14, h: 0.39, r: 0.10, speed: 7.9, phase: 3.7 },
  { x: -0.1, z: -0.12, h: 0.41, r: 0.11, speed: 6.5, phase: 4.8 },
  { x: 0.04, z: 0.16, h: 0.34, r: 0.09, speed: 8.3, phase: 5.5 },
  { x: -0.04, z: 0.02, h: 0.58, r: 0.11, speed: 7.1, phase: 0.9 },
];

const SPARK_COUNT = 16;

/**
 * Unit 03 — Paviliun Karang / Coral Pavilion Suite (240 m², 4–6 Dewasa)
 * Self-contained & cluster-ready (parameterized by position & rotationY).
 */
export function CoralPavilionVilla({
  position = [20.0, DECK_Y, -6.0],
  rotationY = 0,
  villaId = "coral-pavilion",
  isClusterClone = false,
}: VillaPlacementProps = {}) {
  const interaction = useVillaInteraction(villaId);
  const qualityTier = useResortStore((s) => s.qualityTier);
  const renderInterior = !isClusterClone || qualityTier === "high";
  const renderPointLight = !isClusterClone || qualityTier === "high";

  const stairTreadsRef = useRef<THREE.InstancedMesh | null>(null);
  const interiorTreadsRef = useRef<THREE.InstancedMesh | null>(null);
  const interiorStepLedsRef = useRef<THREE.InstancedMesh | null>(null);
  const interiorStepLedMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const mullionsRef = useRef<THREE.InstancedMesh | null>(null);
  const flamesRef = useRef<THREE.InstancedMesh | null>(null);
  const sparksRef = useRef<THREE.InstancedMesh | null>(null);

  const groundWallMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const upperWallMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const coveLightMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const emberBedMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const groundLightRef = useRef<THREE.PointLight | null>(null);
  const upperLightRef = useRef<THREE.PointLight | null>(null);
  const fireLightRef = useRef<THREE.PointLight | null>(null);

  const atmoRef = useRef(createAtmosphereState());
  const scratchObjRef = useRef(new THREE.Object3D());

  const concrete = useMemo(
    () => (typeof document !== "undefined" ? getConcreteTextures() : null),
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
  const linen = useMemo(
    () => (typeof document !== "undefined" ? getLinenTextures() : null),
    []
  );

  // 1a. Exterior Floating Cantilever Staircase (12 weathered-teak treads ascending from y=0.22 to y=3.08)
  const stairMatrices = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const steps = 12;

    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / steps;
      const y = t * 3.06;
      const z = 2.65 - t * 3.15;
      dummy.position.set(-2.95, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.12, 0.085, 0.3);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    return mats;
  }, []);

  // 1b. Interior Architectural Floating Staircase (Floor 1 <-> Floor 2 along North backlit wall at z = -2.15, ascending West -> East)
  const { interiorTreadMats, interiorStepLedMats } = useMemo(() => {
    const tMats: THREE.Matrix4[] = [];
    const lMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const steps = 13;

    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / (steps + 1);
      const x = -0.5 + t * 2.92;
      const y = t * 3.25;
      dummy.position.set(x, y, -2.15);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.26, 0.075, 0.92);
      dummy.updateMatrix();
      tMats.push(dummy.matrix.clone());

      // Warm under-tread step cove LED strip on every step
      dummy.position.set(x - 0.09, y - 0.044, -2.15);
      dummy.scale.set(0.024, 0.016, 0.82);
      dummy.updateMatrix();
      lMats.push(dummy.matrix.clone());
    }
    return { interiorTreadMats: tMats, interiorStepLedMats: lMats };
  }, []);

  // 2. Bronze glazing mullions for Ground + Upper split-level suites (1 InstancedMesh)
  const mullionMatrices = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    // Ground floor South panoramic mullions (z = 1.48, x: -2.0 -> +3.1)
    for (const x of [-1.95, -0.68, 0.58, 1.85, 3.08]) {
      dummy.position.set(x, 1.48, 1.48);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.065, 2.86, 0.07);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    // Ground floor West mullions (x = -2.05, z: -2.9 -> +1.45)
    for (const z of [-2.8, -1.35, 0.08]) {
      dummy.position.set(-2.05, 1.48, z);
      dummy.scale.set(0.07, 2.86, 0.065);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    // Upper Master Suite West & South panoramic mullions (y: 3.16 -> 5.88)
    for (const z of [-2.35, -0.82, 0.72]) {
      dummy.position.set(-0.22, 4.52, z);
      dummy.scale.set(0.065, 2.68, 0.065);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    for (const x of [0.95, 2.15, 3.28]) {
      dummy.position.set(x, 4.52, 0.85);
      dummy.scale.set(0.065, 2.68, 0.065);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }

    return mats;
  }, []);

  useEffect(() => {
    if (stairTreadsRef.current) {
      stairMatrices.forEach((m, i) => stairTreadsRef.current!.setMatrixAt(i, m));
      stairTreadsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (interiorTreadsRef.current) {
      interiorTreadMats.forEach((m, i) =>
        interiorTreadsRef.current!.setMatrixAt(i, m)
      );
      interiorTreadsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (interiorStepLedsRef.current) {
      interiorStepLedMats.forEach((m, i) =>
        interiorStepLedsRef.current!.setMatrixAt(i, m)
      );
      interiorStepLedsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (mullionsRef.current) {
      mullionMatrices.forEach((m, i) => mullionsRef.current!.setMatrixAt(i, m));
      mullionsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [stairMatrices, interiorTreadMats, interiorStepLedMats, mullionMatrices]);

  // Transient 60 FPS Dusk/Night interior glow + animated rooftop firepit flames & embers
  useFrame((state) => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    const t = state.clock.elapsedTime;

    // 1. Two-story warm interior illumination
    const warmth = atmo.interiorWarmth;
    if (groundWallMatRef.current) {
      groundWallMatRef.current.emissiveIntensity = warmth * 1.15;
    }
    if (upperWallMatRef.current) {
      upperWallMatRef.current.emissiveIntensity = warmth * 1.18;
    }
    if (coveLightMatRef.current) {
      coveLightMatRef.current.emissiveIntensity = warmth * 3.3;
    }
    if (interiorStepLedMatRef.current) {
      interiorStepLedMatRef.current.emissiveIntensity = warmth * 2.8;
    }
    if (groundLightRef.current) {
      groundLightRef.current.intensity = warmth * 18.0;
    }
    if (upperLightRef.current) {
      upperLightRef.current.intensity = warmth * 15.0;
    }

    // 2. Rooftop Sunken Firepit (active ONLY in Dusk & Night)
    const fire = atmo.firepitActive;
    const flicker =
      0.85 +
      Math.sin(t * 11.3) * 0.09 +
      Math.sin(t * 19.7 + 1.2) * 0.06;

    if (emberBedMatRef.current) {
      emberBedMatRef.current.emissiveIntensity = fire * 3.6 * flicker;
    }
    if (fireLightRef.current) {
      fireLightRef.current.intensity = fire * 20.0 * flicker;
    }

    const dummy = scratchObjRef.current;

    if (flamesRef.current) {
      flamesRef.current.visible = fire > 0.01;
      if (fire > 0.01) {
        for (let i = 0; i < FLAME_SEEDS.length; i++) {
          const f = FLAME_SEEDS[i];
          const pulse = 0.78 + 0.34 * Math.sin(t * f.speed + f.phase);
          const swayX = Math.sin(t * (f.speed * 0.7) + f.phase) * 0.035;
          const swayZ = Math.cos(t * (f.speed * 0.65) + f.phase * 1.3) * 0.035;
          const curH = f.h * pulse * fire;
          const curR = f.r * (0.85 + 0.2 * pulse) * Math.sqrt(fire);

          dummy.position.set(f.x + swayX, curH * 0.48, f.z + swayZ);
          dummy.rotation.set(swayZ * 2.4, t * 0.8 + f.phase, -swayX * 2.4);
          dummy.scale.set(curR, curH, curR);
          dummy.updateMatrix();
          flamesRef.current.setMatrixAt(i, dummy.matrix);
        }
        flamesRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    if (sparksRef.current) {
      sparksRef.current.visible = fire > 0.05;
      if (fire > 0.05) {
        for (let i = 0; i < SPARK_COUNT; i++) {
          const life = (t * (0.38 + (i % 5) * 0.07) + i * 0.21) % 1.0;
          const angle = i * 2.39996 + t * 1.1;
          const spread = 0.08 + life * 0.34;
          const y = 0.12 + life * 1.45;
          const s = Math.sin(life * Math.PI) * 0.024 * fire;

          dummy.position.set(
            Math.cos(angle) * spread,
            y,
            Math.sin(angle) * spread
          );
          dummy.rotation.set(t * 2 + i, t * 1.5, 0);
          dummy.scale.set(s, s * 1.4, s);
          dummy.updateMatrix();
          sparksRef.current.setMatrixAt(i, dummy.matrix);
        }
        sparksRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group
      name="CoralPavilionVilla"
      position={position}
      rotation={[0, rotationY, 0]}
      {...interaction}
    >
      {/* ==================== LEVEL 1: GROUND LIVING PAVILION ==================== */}
      <mesh
        position={[0.65, 1.52, -0.78]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <Geometry>
          <Base>
            <boxGeometry args={[5.8, 3.04, 4.7]} />
          </Base>
          {/* Hollow living/dining interior */}
          <Subtraction position={[0, -0.02, 0]}>
            <boxGeometry args={[5.3, 2.86, 4.2]} />
          </Subtraction>
          {/* Panoramic South lagoon glass opening */}
          <Subtraction position={[0, -0.02, 2.25]}>
            <boxGeometry args={[5.15, 2.82, 0.55]} />
          </Subtraction>
          {/* Panoramic West arrival glass opening */}
          <Subtraction position={[-2.78, -0.02, 0.15]}>
            <boxGeometry args={[0.55, 2.82, 4.05]} />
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

      {/* Level 1 Interior Back Feature Wall */}
      <mesh position={[0.65, 1.48, -2.84]} receiveShadow frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[5.2, 2.75, 0.08]} />
        <meshStandardMaterial
          ref={groundWallMatRef}
          map={teak?.map ?? null}
          color="#c49468"
          emissive="#ff9e42"
          emissiveIntensity={0}
          roughness={0.74}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Level 2 Floor Slab / Level 1 Cantilevered Overhang WITH TRUE OPEN CSG STAIRWELL VOID */}
      <mesh
        position={[0.22, 3.12, -0.68]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <Geometry>
          <Base>
            <boxGeometry args={[7.4, 0.26, 5.65]} />
          </Base>
          {/* Open interior stairwell cutout along North wall (villa-local X: -0.04 -> +2.42, Z: -2.64 -> -1.66) */}
          <Subtraction position={[0.97, 0, -1.47]}>
            <boxGeometry args={[2.46, 0.45, 0.98]} />
          </Subtraction>
        </Geometry>
        <meshStandardMaterial
          map={concrete?.map ?? null}
          roughnessMap={concrete?.roughnessMap ?? null}
          bumpMap={concrete?.bumpMap ?? null}
          bumpScale={0.02}
          color="#eae4da"
          roughness={0.85}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Level 1 Warm Teak Underside Ceiling Soffit WITH MATCHING OPEN STAIRWELL VOID */}
      <mesh position={[0.22, 2.97, -0.68]} receiveShadow frustumCulled={false} renderOrder={2}>
        <Geometry>
          <Base>
            <boxGeometry args={[7.0, 0.05, 5.25]} />
          </Base>
          <Subtraction position={[0.97, 0, -1.47]}>
            <boxGeometry args={[2.46, 0.2, 0.98]} />
          </Subtraction>
        </Geometry>
        <meshStandardMaterial map={teak?.map ?? null} color="#c89b6e" roughness={0.78} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[1.95, 2.92, -0.78]} frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[2.1, 0.04, 0.14]} />
        <meshStandardMaterial
          ref={coveLightMatRef}
          color="#fff4de"
          emissive="#ffae52"
          emissiveIntensity={0}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* ==================== INTERIOR FLOATING STAIRCASE (FLOOR 1 <-> FLOOR 2) ==================== */}
      <group name="InteriorStaircase">
        {/* Dual Structural Matte-Black Steel Stringers (ascending West -> East along North wall z = -2.15) */}
        {[-2.44, -1.86].map((sz) => (
          <mesh
            key={sz}
            position={[0.96, 1.56, sz]}
            rotation={[0, 0, 0.84]}
            castShadow
            renderOrder={2}
          >
            <boxGeometry args={[4.38, 0.15, 0.075]} />
            <meshStandardMaterial color="#1c1f24" roughness={0.35} metalness={0.7} />
          </mesh>
        ))}

        {/* 13 Thick Solid Indonesian Teak Floating Treads (InstancedMesh) */}
        <instancedMesh
          ref={interiorTreadsRef}
          args={[undefined, undefined, interiorTreadMats.length]}
          castShadow
          receiveShadow
          frustumCulled={false}
          renderOrder={2}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshPhysicalMaterial
            map={richTeak?.map ?? null}
            roughnessMap={richTeak?.roughnessMap ?? null}
            bumpMap={richTeak?.bumpMap ?? null}
            bumpScale={0.02}
            roughness={0.44}
            clearcoat={0.12}
          />
        </instancedMesh>

        {/* Warm Under-Tread Step Cove LED Accents (Transient Dusk/Night glow) */}
        <instancedMesh
          ref={interiorStepLedsRef}
          args={[undefined, undefined, interiorStepLedMats.length]}
          frustumCulled={false}
          renderOrder={2}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            ref={interiorStepLedMatRef}
            color="#fff4de"
            emissive="#ffae52"
            emissiveIntensity={0}
            toneMapped={false}
          />
        </instancedMesh>

        {/* Ascending Warm Teak Handrail & Slim Matte-Black Steel Balusters on Open South Side (z = -1.68) */}
        <mesh
          position={[0.96, 2.46, -1.68]}
          rotation={[0, 0, 0.84]}
          castShadow
          renderOrder={2}
        >
          <boxGeometry args={[4.42, 0.055, 0.055]} />
          <meshPhysicalMaterial map={richTeak?.map ?? null} roughness={0.44} clearcoat={0.1} />
        </mesh>
        {[0.14, 0.34, 0.54, 0.74, 0.92].map((t) => {
          const bx = -0.5 + t * 2.92;
          const by = t * 3.25 + 0.45;
          return (
            <mesh key={t} position={[bx, by, -1.68]} castShadow renderOrder={2}>
              <cylinderGeometry args={[0.012, 0.012, 0.92, 8]} />
              <meshStandardMaterial color="#1c1f24" roughness={0.35} metalness={0.78} />
            </mesh>
          );
        })}

        {/* Level 2 Open Stairwell Safety Guardrail (wraps South & West edges of the Floor 2 void) */}
        {/* South Void Guardrail Top Teak Cap & Balusters (z = -1.64, x: -0.04 -> +2.44) */}
        <mesh position={[1.2, 4.22, -1.64]} castShadow renderOrder={2}>
          <boxGeometry args={[2.52, 0.055, 0.055]} />
          <meshPhysicalMaterial map={richTeak?.map ?? null} roughness={0.44} clearcoat={0.1} />
        </mesh>
        {[-0.02, 0.58, 1.18, 1.8, 2.42].map((gx) => (
          <mesh key={gx} position={[gx, 3.74, -1.64]} castShadow renderOrder={2}>
            <cylinderGeometry args={[0.013, 0.013, 0.96, 8]} />
            <meshStandardMaterial color="#1c1f24" roughness={0.35} metalness={0.78} />
          </mesh>
        ))}
        {/* West Void Safety Return Cap & Balusters (x = -0.04, z: -2.62 -> -1.64) */}
        <mesh position={[-0.04, 4.22, -2.13]} castShadow renderOrder={2}>
          <boxGeometry args={[0.055, 0.055, 1.02]} />
          <meshPhysicalMaterial map={richTeak?.map ?? null} roughness={0.44} clearcoat={0.1} />
        </mesh>
        {[-2.58, -2.12].map((gz) => (
          <mesh key={gz} position={[-0.04, 3.74, gz]} castShadow renderOrder={2}>
            <cylinderGeometry args={[0.013, 0.013, 0.96, 8]} />
            <meshStandardMaterial color="#1c1f24" roughness={0.35} metalness={0.78} />
          </mesh>
        ))}
      </group>

      {/* ==================== LEVEL 2: SPLIT-LEVEL MASTER SUITE ==================== */}
      <mesh
        position={[1.75, 4.56, -0.82]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <Geometry>
          <Base>
            <boxGeometry args={[4.1, 2.74, 4.15]} />
          </Base>
          <Subtraction position={[0, -0.02, 0]}>
            <boxGeometry args={[3.62, 2.56, 3.68]} />
          </Subtraction>
          {/* Panoramic West glass opening onto Rooftop Stargazing Deck */}
          <Subtraction position={[-1.96, -0.02, 0.12]}>
            <boxGeometry args={[0.55, 2.52, 3.35]} />
          </Subtraction>
          {/* Panoramic South ocean-horizon window */}
          <Subtraction position={[0, -0.02, 1.98]}>
            <boxGeometry args={[3.45, 2.52, 0.55]} />
          </Subtraction>
        </Geometry>
        <meshStandardMaterial
          map={concrete?.map ?? null}
          roughnessMap={concrete?.roughnessMap ?? null}
          bumpMap={concrete?.bumpMap ?? null}
          bumpScale={0.022}
          color="#e8e2d8"
          roughness={0.85}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Upper Suite Cantilevered Flat Roof Slab */}
      <RoundedBox
        args={[5.15, 0.26, 5.05]}
        radius={0.03}
        smoothness={2}
        position={[1.78, 6.02, -0.78]}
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
          color="#eee8de"
          roughness={0.84}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </RoundedBox>

      {/* Upper Suite Teak Soffit & Warm Backlit Wall */}
      <mesh position={[1.78, 5.87, -0.78]} receiveShadow frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[4.75, 0.05, 4.65]} />
        <meshStandardMaterial map={teak?.map ?? null} color="#c89b6e" roughness={0.78} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[1.75, 4.54, -2.62]} receiveShadow frustumCulled={false} renderOrder={2}>
        <boxGeometry args={[3.5, 2.48, 0.08]} />
        <meshStandardMaterial
          ref={upperWallMatRef}
          map={teak?.map ?? null}
          color="#c49468"
          emissive="#ff9f43"
          emissiveIntensity={0}
          roughness={0.74}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Privacy Solid Teak Main Entrance Door framed into the West Jetty Arrival Wall */}
      <VillaEntranceDoor
        position={[-2.05, 0, 0.72]}
        rotationY={-Math.PI * 0.5}
        width={1.16}
        height={2.44}
        sconceSide={-1}
      />

      {/* Complete Two-Story Suite Interior (Hero always full; clones full on 'high', smart LOD culled on 'low'/'medium') */}
      {renderInterior && (
        <VillaInterior tier="coral" isClusterClone={isClusterClone} />
      )}

      {/* Bronze Mullions + Full-Height Glazing (Ground & Upper) */}
      <instancedMesh
        ref={mullionsRef}
        args={[undefined, undefined, mullionMatrices.length]}
        castShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#25221f" roughness={0.38} metalness={0.68} />
      </instancedMesh>
      {/* Level 1 Glass */}
      <mesh position={[0.58, 1.48, 1.48]} renderOrder={3}>
        <boxGeometry args={[5.05, 2.8, 0.03]} />
        <meshPhysicalMaterial
          color="#d8f2f7"
          transparent
          opacity={0.28}
          roughness={0.08}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[-2.05, 1.48, -0.68]} renderOrder={3}>
        <boxGeometry args={[0.03, 2.8, 4.1]} />
        <meshPhysicalMaterial
          color="#d8f2f7"
          transparent
          opacity={0.28}
          roughness={0.08}
          depthWrite={false}
        />
      </mesh>
      {/* Level 2 Glass */}
      <mesh position={[-0.22, 4.52, -0.8]} renderOrder={3}>
        <boxGeometry args={[0.03, 2.58, 3.35]} />
        <meshPhysicalMaterial
          color="#d8f2f7"
          transparent
          opacity={0.28}
          roughness={0.08}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[1.75, 4.52, 0.85]} renderOrder={3}>
        <boxGeometry args={[3.45, 2.58, 0.03]} />
        <meshPhysicalMaterial
          color="#d8f2f7"
          transparent
          opacity={0.28}
          roughness={0.08}
          depthWrite={false}
        />
      </mesh>

      {/* ==================== SIGNATURE #1: FLOATING STAIRCASE + GLASS RAILING ==================== */}
      <group name="FloatingCantileverStaircase">
        {/* Matte-Black Diagonal Steel Box Spine Stringer */}
        <mesh
          position={[-2.95, 1.46, 1.12]}
          rotation={[0.76, 0, 0]}
          castShadow
          renderOrder={2}
        >
          <boxGeometry args={[0.18, 0.22, 4.32]} />
          <meshStandardMaterial color="#1d2126" roughness={0.42} metalness={0.78} />
        </mesh>

        {/* 12 Cantilevered Weathered-Teak Floating Treads (InstancedMesh) */}
        <instancedMesh
          ref={stairTreadsRef}
          args={[undefined, undefined, stairMatrices.length]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            map={teak?.map ?? null}
            roughnessMap={teak?.roughnessMap ?? null}
            color="#e2c29b"
            roughness={0.78}
          />
        </instancedMesh>

        {/* Sleek Diagonal Frameless Stair Glass Balustrade + Slim Steel Handrail */}
        <mesh
          position={[-3.52, 2.08, 1.12]}
          rotation={[0.76, 0, 0]}
          renderOrder={3}
        >
          <boxGeometry args={[0.03, 0.92, 4.25]} />
          <meshPhysicalMaterial
            color="#d8f4fa"
            transparent
            opacity={0.34}
            roughness={0.06}
            metalness={0.08}
            depthWrite={false}
          />
        </mesh>
        <mesh
          position={[-3.52, 2.54, 1.12]}
          rotation={[0.76, 0, 0]}
          castShadow
          renderOrder={2}
        >
          <boxGeometry args={[0.05, 0.05, 4.35]} />
          <meshStandardMaterial color="#1d2126" roughness={0.38} metalness={0.82} />
        </mesh>
      </group>

      {/* ==================== SIGNATURE #2: ROOFTOP STARGAZING DECK & SUNKEN FIREPIT ==================== */}
      <group name="RooftopStargazingDeck">
        {/* Teak Rooftop Stargazing Terrace Overlay (trimmed flush to West Level 2 glass line at x = -0.24) */}
        <mesh position={[-1.83, 3.26, -0.68]} receiveShadow renderOrder={2}>
          <boxGeometry args={[3.18, 0.04, 5.1]} />
          <meshStandardMaterial map={teak?.map ?? null} color="#d6b289" roughness={0.82} />
        </mesh>

        {/* Frameless Rooftop Perimeter Glass Wind-Balustrades */}
        <mesh position={[-1.75, 3.76, 2.06]} renderOrder={3}>
          <boxGeometry args={[3.35, 1.0, 0.03]} />
          <meshPhysicalMaterial
            color="#d8f4fa"
            transparent
            opacity={0.32}
            roughness={0.06}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[-3.42, 3.76, -1.72]} renderOrder={3}>
          <boxGeometry args={[0.03, 1.0, 2.9]} />
          <meshPhysicalMaterial
            color="#d8f4fa"
            transparent
            opacity={0.32}
            roughness={0.06}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[-1.75, 3.76, -3.42]} renderOrder={3}>
          <boxGeometry args={[3.35, 1.0, 0.03]} />
          <meshPhysicalMaterial
            color="#d8f4fa"
            transparent
            opacity={0.32}
            roughness={0.06}
            depthWrite={false}
          />
        </mesh>

        {/* Built-In Stargazing Lounge Seating (North & South concrete + alabaster linen cushions) */}
        <group position={[-1.7, 3.28, -2.55]}>
          <mesh position={[0, 0.2, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[2.35, 0.4, 0.72]} />
            <meshStandardMaterial map={concrete?.map ?? null} color="#dfd9ce" roughness={0.88} />
          </mesh>
          <RoundedBox
            args={[2.22, 0.14, 0.64]}
            radius={0.03}
            smoothness={2}
            position={[0, 0.46, 0]}
            castShadow
            renderOrder={2}
          >
            <meshStandardMaterial map={linen?.map ?? null} color="#f2ece1" roughness={0.94} />
          </RoundedBox>
        </group>

        <group position={[-1.7, 3.28, 1.08]}>
          <mesh position={[0, 0.2, 0]} castShadow receiveShadow renderOrder={2}>
            <boxGeometry args={[2.35, 0.4, 0.72]} />
            <meshStandardMaterial map={concrete?.map ?? null} color="#dfd9ce" roughness={0.88} />
          </mesh>
          <RoundedBox
            args={[2.22, 0.14, 0.64]}
            radius={0.03}
            smoothness={2}
            position={[0, 0.46, 0]}
            castShadow
            renderOrder={2}
          >
            <meshStandardMaterial map={linen?.map ?? null} color="#f2ece1" roughness={0.94} />
          </RoundedBox>
        </group>

        {/* CSG-Carved Circular Sunken Firepit Bowl + Animated Flames & Rising Sparks */}
        <group name="SunkenFirepit" position={[-1.65, 3.28, -0.72]}>
          <mesh position={[0, 0.22, 0]} castShadow receiveShadow renderOrder={2}>
            <Geometry>
              <Base>
                <cylinderGeometry args={[0.78, 0.84, 0.44, 24]} />
              </Base>
              <Subtraction position={[0, 0.12, 0]}>
                <cylinderGeometry args={[0.56, 0.52, 0.36, 20]} />
              </Subtraction>
            </Geometry>
            <meshStandardMaterial
              map={concrete?.map ?? null}
              roughnessMap={concrete?.roughnessMap ?? null}
              color="#cac4ba"
              roughness={0.9}
              metalness={0.02}
            />
          </mesh>

          {/* Volcanic Basalt & Glowing Ember Core Disc */}
          <mesh position={[0, 0.26, 0]} renderOrder={2}>
            <cylinderGeometry args={[0.53, 0.53, 0.06, 18]} />
            <meshStandardMaterial
              ref={emberBedMatRef}
              color="#261f1d"
              emissive="#ff4c08"
              emissiveIntensity={0}
              roughness={0.95}
              toneMapped={false}
            />
          </mesh>

          {/* Animated Sculpted Fire Tongues (InstancedMesh, Dusk/Night active) */}
          <instancedMesh
            ref={flamesRef}
            position={[0, 0.28, 0]}
            args={[undefined, undefined, FLAME_SEEDS.length]}
            visible={false}
            renderOrder={3}
          >
            <coneGeometry args={[1, 1, 6]} />
            <meshBasicMaterial
              color="#ff9a2e"
              transparent
              opacity={0.92}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </instancedMesh>

          {/* Drifting Rising Embers / Sparks (InstancedMesh, Dusk/Night active) */}
          <instancedMesh
            ref={sparksRef}
            position={[0, 0.32, 0]}
            args={[undefined, undefined, SPARK_COUNT]}
            visible={false}
            renderOrder={3}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial
              color="#ffd27d"
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </instancedMesh>

          {/* Flickering Warm Firelight PointLight (clones keep animated flames/embers on all tiers) */}
          {renderPointLight && (
            <pointLight
              ref={fireLightRef}
              position={[0, 0.85, 0]}
              color="#ff8a2b"
              intensity={0}
              distance={14}
              decay={2}
            />
          )}
        </group>
      </group>

      {/* Two-Story Warm Interior Illumination */}
      {renderPointLight && (
        <pointLight
          ref={groundLightRef}
          position={[0.65, 2.35, -0.78]}
          color="#ffba6b"
          intensity={0}
          distance={14}
          decay={2}
        />
      )}
      {!isClusterClone && (
        <pointLight
          ref={upperLightRef}
          position={[1.75, 5.25, -0.82]}
          color="#ffbc70"
          intensity={0}
          distance={12}
          decay={2}
        />
      )}
    </group>
  );
}
