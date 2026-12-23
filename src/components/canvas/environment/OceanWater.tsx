"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { OCEAN_VERTEX_SHADER } from "@/shaders/ocean.vert";
import { OCEAN_FRAGMENT_SHADER } from "@/shaders/ocean.frag";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import { useResortStore } from "@/store/useResortStore";

export function OceanWater() {
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const atmoRef = useRef(createAtmosphereState());
  const qualityTier = useResortStore((s) => s.qualityTier);

  const segments =
    qualityTier === "low" ? 48 : qualityTier === "medium" ? 80 : 128;

  // Non-linearly stretched grid: tiered resolution (48 / 80 / 128) extending seamlessly to ±540m horizon
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(2, 2, segments, segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const nx = pos.getX(i); // [-1, 1]
      const nz = pos.getZ(i); // [-1, 1]
      const sx = Math.sign(nx) * (Math.abs(nx) * 140 + Math.pow(Math.abs(nx), 3) * 400);
      const sz = Math.sign(nz) * (Math.abs(nz) * 140 + Math.pow(Math.abs(nz), 3) * 400);
      pos.setX(i, sx);
      pos.setZ(i, sz);
    }
    pos.needsUpdate = true;
    geo.computeBoundingSphere();
    return geo;
  }, [segments]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunDirection: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color("#fffaf0") },
      uSunIntensity: { value: 2.9 },
      uMoonDirection: { value: new THREE.Vector3(0, -1, 0) },
      uMoonColor: { value: new THREE.Color("#9cc5ff") },
      uMoonIntensity: { value: 0.0 },
      uSkyZenithColor: { value: new THREE.Color("#1065c7") },
      uSkyHorizonColor: { value: new THREE.Color("#bfeaf7") },
      uSunGlowColor: { value: new THREE.Color("#ffffff") },
      uWaterShallowColor: { value: new THREE.Color("#26ede0") },
      uWaterDeepColor: { value: new THREE.Color("#074b8c") },
      uSandTintColor: { value: new THREE.Color("#fbf2df") },
      uCausticsIntensity: { value: 1.0 },
      uFogColor: { value: new THREE.Color("#bee8f5") },
      uFogDensity: { value: 0.0035 },
    }),
    []
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  // Transient 60 FPS uniform updates — ZERO React re-renders
  useFrame((state) => {
    const mat = materialRef.current;
    if (!mat) return;

    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    const u = mat.uniforms;

    u.uTime.value = state.clock.elapsedTime;
    u.uSunDirection.value.copy(atmo.sunDirection);
    u.uSunColor.value.copy(atmo.sunColor);
    u.uSunIntensity.value = atmo.sunIntensity;

    u.uMoonDirection.value.copy(atmo.moonDirection);
    u.uMoonColor.value.copy(atmo.moonColor);
    u.uMoonIntensity.value = atmo.moonIntensity;

    u.uSkyZenithColor.value.copy(atmo.skyZenithColor);
    u.uSkyHorizonColor.value.copy(atmo.skyHorizonColor);
    u.uSunGlowColor.value.copy(atmo.sunGlowColor);

    u.uWaterShallowColor.value.copy(atmo.waterShallowColor);
    u.uWaterDeepColor.value.copy(atmo.waterDeepColor);
    u.uSandTintColor.value.copy(atmo.sandTintColor);
    u.uCausticsIntensity.value = atmo.causticsIntensity;

    u.uFogColor.value.copy(atmo.fogColor);
    u.uFogDensity.value = atmo.fogDensity;
  });

  return (
    <mesh
      name="OceanWater"
      geometry={geometry}
      renderOrder={1}
      frustumCulled={false}
    >
      <shaderMaterial
        ref={materialRef}
        vertexShader={OCEAN_VERTEX_SHADER}
        fragmentShader={OCEAN_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite
      />
    </mesh>
  );
}
