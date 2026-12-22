"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import { useResortStore } from "@/store/useResortStore";

export interface BollardLightGroupProps {
  positions: Array<[number, number, number]>;
}

/**
 * Architectural anodized charcoal deck bollards with warm 2700K glowing lantern cores.
 * Renders all bollards across the resort in 2 InstancedMesh draw calls total,
 * with transient Dusk/Night emissive updates inside useFrame (zero React re-renders).
 */
export function BollardLightGroup({ positions }: BollardLightGroupProps) {
  const bodiesRef = useRef<THREE.InstancedMesh | null>(null);
  const capsRef = useRef<THREE.InstancedMesh | null>(null);
  const lensesRef = useRef<THREE.InstancedMesh | null>(null);
  const lensMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const atmoRef = useRef(createAtmosphereState());

  const { bodyMatrices, capMatrices, lensMatrices } = useMemo(() => {
    const bMats: THREE.Matrix4[] = [];
    const cMats: THREE.Matrix4[] = [];
    const lMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (const [x, y, z] of positions) {
      // Lower brushed-charcoal architectural post (height 0.44m)
      dummy.position.set(x, y + 0.22, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.11, 0.44, 0.11);
      dummy.updateMatrix();
      bMats.push(dummy.matrix.clone());

      // Warm frosted architectural diffuser lantern band (height 0.12m)
      dummy.position.set(x, y + 0.49, z);
      dummy.scale.set(0.095, 0.12, 0.095);
      dummy.updateMatrix();
      lMats.push(dummy.matrix.clone());

      // Flat Swiss overhang cap hood (shields glare upward, directs light down)
      dummy.position.set(x, y + 0.575, z);
      dummy.scale.set(0.13, 0.045, 0.13);
      dummy.updateMatrix();
      cMats.push(dummy.matrix.clone());
    }

    return { bodyMatrices: bMats, capMatrices: cMats, lensMatrices: lMats };
  }, [positions]);

  useEffect(() => {
    if (bodiesRef.current) {
      bodyMatrices.forEach((m, i) => bodiesRef.current!.setMatrixAt(i, m));
      bodiesRef.current.instanceMatrix.needsUpdate = true;
    }
    if (capsRef.current) {
      capMatrices.forEach((m, i) => capsRef.current!.setMatrixAt(i, m));
      capsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (lensesRef.current) {
      lensMatrices.forEach((m, i) => lensesRef.current!.setMatrixAt(i, m));
      lensesRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [bodyMatrices, capMatrices, lensMatrices]);

  // Transient Dusk/Night emissive intensity sync — ZERO React re-renders
  useFrame(() => {
    const mat = lensMatRef.current;
    if (!mat) return;
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    mat.emissiveIntensity = atmo.bollardIntensity * 3.8;
  });

  return (
    <group name="BollardLightGroup">
      {/* Dark anodized architectural bollard posts */}
      <instancedMesh
        ref={bodiesRef}
        args={[undefined, undefined, bodyMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#232930" roughness={0.55} metalness={0.45} />
      </instancedMesh>

      {/* Overhang caps */}
      <instancedMesh
        ref={capsRef}
        args={[undefined, undefined, capMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1b2026" roughness={0.48} metalness={0.52} />
      </instancedMesh>

      {/* Warm 2700K frosted emissive diffuser lenses */}
      <instancedMesh
        ref={lensesRef}
        args={[undefined, undefined, lensMatrices.length]}
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          ref={lensMatRef}
          color="#fff1d6"
          emissive="#ffac4d"
          emissiveIntensity={0}
          roughness={0.3}
          metalness={0.05}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}

export function BollardLight({
  position,
}: {
  position: [number, number, number];
}) {
  const list = useMemo(
    () => [position],
    [position[0], position[1], position[2]]
  );
  return <BollardLightGroup positions={list} />;
}
