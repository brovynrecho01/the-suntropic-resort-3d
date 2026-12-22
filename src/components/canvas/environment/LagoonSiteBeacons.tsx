"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { VILLAS } from "@/config/villas.config";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import { useResortStore } from "@/store/useResortStore";

/**
 * Minimal Phase 1 architectural lagoon survey pilings & warm dusk/night bollard beacons
 * anchored at the exact 3 villa coordinates.
 * Uses InstancedMesh (2 draw calls total) to provide immediate spatial scale, water-depth
 * parallax, shadow-casting validation, and emissive night sync prior to Phase 2–3 villas.
 */
export function LagoonSiteBeacons() {
  const pilingsRef = useRef<THREE.InstancedMesh | null>(null);
  const beaconsRef = useRef<THREE.InstancedMesh | null>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const atmoRef = useRef(createAtmosphereState());

  // 4 concrete corner pilings + 1 central lantern bollard per villa site (3 sites)
  const { pilingMatrices, beaconMatrices } = useMemo(() => {
    const pMats: THREE.Matrix4[] = [];
    const bMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const offsets: Array<[number, number]> = [
      [-2.2, -1.8],
      [2.2, -1.8],
      [-2.2, 1.8],
      [2.2, 1.8],
    ];

    for (const villa of VILLAS) {
      const [vx, , vz] = villa.position;
      for (const [ox, oz] of offsets) {
        dummy.position.set(vx + ox, -0.35, vz + oz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pMats.push(dummy.matrix.clone());
      }

      // Warm architectural beacon cap on the front-right piling
      dummy.position.set(vx + 2.2, 1.32, vz + 1.8);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bMats.push(dummy.matrix.clone());
    }

    return { pilingMatrices: pMats, beaconMatrices: bMats };
  }, []);

  useEffect(() => {
    if (pilingsRef.current) {
      pilingMatrices.forEach((m, i) => pilingsRef.current!.setMatrixAt(i, m));
      pilingsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (beaconsRef.current) {
      beaconMatrices.forEach((m, i) => beaconsRef.current!.setMatrixAt(i, m));
      beaconsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [pilingMatrices, beaconMatrices]);

  // Transient dusk/night emissive sync inside useFrame
  useFrame(() => {
    const mat = beaconMatRef.current;
    if (!mat) return;
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    mat.emissiveIntensity = atmo.emissiveIntensity * 3.2;
  });

  return (
    <group name="LagoonSiteBeacons">
      <instancedMesh
        ref={pilingsRef}
        args={[undefined, undefined, pilingMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <cylinderGeometry args={[0.16, 0.2, 3.1, 12]} />
        <meshStandardMaterial
          color="#cbc6bc"
          roughness={0.86}
          metalness={0.05}
        />
      </instancedMesh>

      <instancedMesh
        ref={beaconsRef}
        args={[undefined, undefined, beaconMatrices.length]}
        renderOrder={2}
      >
        <cylinderGeometry args={[0.17, 0.17, 0.22, 12]} />
        <meshStandardMaterial
          ref={beaconMatRef}
          color="#ffe6bd"
          emissive="#ffae52"
          emissiveIntensity={0}
          roughness={0.35}
          metalness={0.1}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
