"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Cloud, Clouds } from "@react-three/drei";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import { getProceduralCloudDataUrl } from "@/lib/proceduralTextures";
import { useResortStore } from "@/store/useResortStore";

interface CloudBankSpec {
  seed: number;
  position: [number, number, number];
  bounds: [number, number, number];
  volume: number;
  segments: number;
}

/**
 * 7 asymmetric tropical cumulus cloud banks high across the Labuan Bajo horizon
 * (Y: 22m -> 35m, distance: 62m -> 132m), framed cleanly above the Komodo ridges.
 */
const CLOUD_BANKS: CloudBankSpec[] = [
  { seed: 11, position: [-82, 27, -126], bounds: [24, 4.2, 12], volume: 18, segments: 18 },
  { seed: 23, position: [-14, 32, -148], bounds: [28, 4.6, 13], volume: 20, segments: 18 },
  { seed: 37, position: [56, 28, -132], bounds: [24, 4.2, 12], volume: 18, segments: 18 },
  { seed: 51, position: [118, 30, -104], bounds: [22, 3.8, 11], volume: 16, segments: 16 },
  { seed: 67, position: [-124, 26, -84], bounds: [21, 3.8, 11], volume: 16, segments: 16 },
  { seed: 83, position: [18, 36, -98], bounds: [20, 3.6, 10], volume: 15, segments: 16 },
  { seed: 97, position: [-48, 34, -162], bounds: [26, 4.4, 12], volume: 18, segments: 16 },
];

/**
 * 100% Procedural Tropical Cumulus Clouds:
 * - Passes an in-memory Offscreen <canvas> cumulus sprite to drei <Clouds> (ZERO external .png)
 * - Transiently updates cloud color, sunlit emissive lift, opacity, and slow trade-wind drift in useFrame
 */
export function TropicalClouds() {
  const driftGroupRef = useRef<THREE.Group | null>(null);
  const cloudsRootRef = useRef<THREE.Group | null>(null);
  const cloudMatRef = useRef<THREE.MeshLambertMaterial | null>(null);
  const atmoRef = useRef(createAtmosphereState());
  const qualityTier = useResortStore((s) => s.qualityTier);

  const cloudDataUrl = useMemo(() => getProceduralCloudDataUrl(), []);

  // Tiered cloud formations & segment counts to eliminate mobile alpha overdraw
  const activeBanks = useMemo(() => {
    if (qualityTier === "low") return CLOUD_BANKS.slice(0, 3);
    if (qualityTier === "medium") return CLOUD_BANKS.slice(0, 5);
    return CLOUD_BANKS;
  }, [qualityTier]);

  const cloudSegments =
    qualityTier === "low" ? 6 : qualityTier === "medium" ? 10 : 18;
  const cloudLimit =
    qualityTier === "low" ? 48 : qualityTier === "medium" ? 80 : 160;

  useEffect(() => {
    cloudMatRef.current = null;
  }, [qualityTier]);

  // Transient 60 FPS time-of-day cloud tinting & gentle trade-wind drift — ZERO React re-renders
  useFrame((state) => {
    // Slow natural tropical trade-wind drift wrapping gently across the bay
    if (driftGroupRef.current) {
      driftGroupRef.current.position.x =
        Math.sin(state.clock.elapsedTime * 0.012) * 14.0;
    }

    // Locate the InstancedMesh material owned by <Clouds> once
    if (!cloudMatRef.current && cloudsRootRef.current) {
      cloudsRootRef.current.traverse((child) => {
        if (
          !cloudMatRef.current &&
          child instanceof THREE.InstancedMesh &&
          child.material instanceof THREE.MeshLambertMaterial
        ) {
          child.material.fog = false;
          cloudMatRef.current = child.material;
        }
      });
    }

    const mat = cloudMatRef.current;
    if (!mat) return;

    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);

    mat.color.copy(atmo.cloudColor);
    // Sunlit cumulus scatter keeps Noon clouds crisp bright white against deep blue sky
    mat.emissive.copy(atmo.cloudColor).multiplyScalar(0.64 * atmo.daySkyBlend + 0.08);
    mat.opacity = atmo.cloudOpacity;
  });

  if (!cloudDataUrl) return null;

  return (
    <group ref={driftGroupRef} name="TropicalClouds">
      <Clouds
        key={qualityTier}
        ref={cloudsRootRef}
        material={THREE.MeshLambertMaterial}
        texture={cloudDataUrl}
        limit={cloudLimit}
        frustumCulled={false}
      >
        {activeBanks.map((bank) => (
          <Cloud
            key={bank.seed}
            seed={bank.seed}
            position={bank.position}
            bounds={bank.bounds}
            volume={bank.volume}
            segments={Math.min(bank.segments, cloudSegments)}
            concentrate="inside"
            growth={3.5}
            speed={0.08}
            opacity={0.82}
            fade={18}
            color="#ffffff"
          />
        ))}
      </Clouds>
    </group>
  );
}
