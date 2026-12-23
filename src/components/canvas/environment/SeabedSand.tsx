"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { sampleSeabedHeight } from "@/lib/bathymetry";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import { getSandTextures } from "@/lib/proceduralTextures";
import { useResortStore } from "@/store/useResortStore";

export function SeabedSand() {
  const matRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const atmoRef = useRef(createAtmosphereState());
  const qualityTier = useResortStore((s) => s.qualityTier);

  const segments =
    qualityTier === "low" ? 24 : qualityTier === "medium" ? 48 : 64;

  const { geometry, sandTexture } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(440, 440, segments, segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, sampleSeabedHeight(x, z));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    const tex = typeof document !== "undefined" ? getSandTextures() : null;
    return { geometry: geo, sandTexture: tex };
  }, [segments]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame(() => {
    if (!matRef.current) return;
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    matRef.current.color.copy(atmo.sandTintColor);
  });

  return (
    <mesh
      name="SeabedSand"
      geometry={geometry}
      receiveShadow
      renderOrder={0}
    >
      <meshStandardMaterial
        ref={matRef}
        map={sandTexture}
        color="#f8eedc"
        roughness={0.95}
        metalness={0.0}
      />
    </mesh>
  );
}
