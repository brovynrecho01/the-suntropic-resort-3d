"use client";

import { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { CLUSTER_CLONES, OVERVIEW_CAMERA } from "@/config/villas.config";
import { useResortStore } from "@/store/useResortStore";
import { SceneManager } from "./SceneManager";
import { AtmosphereController } from "./environment/AtmosphereController";
import { TropicalClouds } from "./environment/TropicalClouds";
import { SeabedSand } from "./environment/SeabedSand";
import { CoralReef } from "./environment/CoralReef";
import { OceanWater } from "./environment/OceanWater";
import { LabuanBajoBackdrop } from "./environment/LabuanBajoBackdrop";
import { GrandPavilionHub } from "./architecture/GrandPavilionHub";
import { JettyDock } from "./architecture/JettyDock";
import { JetSkiDock } from "./architecture/JetSkiDock";
import { LagoonDeckVilla } from "./architecture/villas/LagoonDeckVilla";
import { HorizonPoolVilla } from "./architecture/villas/HorizonPoolVilla";
import { CoralPavilionVilla } from "./architecture/villas/CoralPavilionVilla";
import { PostEffects } from "./effects/PostEffects";
import { VillaMarkerProjector } from "@/components/hud/VillaMarker3D";

const VILLA_DECK_Y = 1.15;

export function ResortCanvas() {
  const isMobile = useResortStore((s) => s.isMobile);
  const setIsMobile = useResortStore((s) => s.setIsMobile);
  const qualityTier = useResortStore((s) => s.qualityTier);
  const setQualityTier = useResortStore((s) => s.setQualityTier);
  const downgradeQualityTier = useResortStore((s) => s.downgradeQualityTier);
  const upgradeQualityTier = useResortStore((s) => s.upgradeQualityTier);

  // 4-second startup grace period prevents initial shader compilation hitches from downgrading capable PCs
  const mountTimeRef = useRef<number>(
    typeof performance !== "undefined" ? performance.now() : 0
  );

  useEffect(() => {
    mountTimeRef.current = performance.now();
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => {
      setIsMobile(mq.matches);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [setIsMobile]);

  const canvasDpr: number | [number, number] =
    qualityTier === "low" ? 1 : qualityTier === "medium" ? [1, 1.25] : [1, 2];

  return (
    <div className="fixed inset-0 h-dvh w-screen overflow-hidden select-none">
      <Canvas
        shadows={qualityTier === "low" ? false : "percentage"}
        dpr={canvasDpr}
        camera={{
          fov: isMobile ? 58 : 42,
          near: 0.25,
          far: 1200,
          position: isMobile
            ? OVERVIEW_CAMERA.mobile.position
            : OVERVIEW_CAMERA.desktop.position,
        }}
        gl={{
          antialias: qualityTier !== "low",
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
        }}
        onPointerMissed={() => {
          const store = useResortStore.getState();
          if (store.viewMode === "exterior" && !store.isBookingOpen) {
            store.resetToAerial();
          }
        }}
      >
        {/* Live FPS Safety Net with 4s startup grace period & hysteresis recovery */}
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => {
            if (performance.now() - mountTimeRef.current > 4000) {
              downgradeQualityTier();
            }
          }}
          onIncline={() => {
            upgradeQualityTier();
          }}
          onFallback={() => {
            if (performance.now() - mountTimeRef.current > 4000) {
              setQualityTier("low");
            }
          }}
        />

        <Suspense fallback={null}>
          <AtmosphereController />
          <TropicalClouds />
          <SeabedSand />
          <CoralReef />
          <OceanWater />
          <LabuanBajoBackdrop />

          {/* Monumental Grand Central Overwater Pavilion Hub */}
          <GrandPavilionHub />

          {/* Master Branching Overwater Jetty Network & Batched Palm/Bush Flora */}
          <JettyDock />

          {/* Water Sports Floating Pontoon Pier & 4 Docked Procedural Jet Skis */}
          <JetSkiDock />

          {/* 3 Hero Interactive Overwater Suites (Full Interiors + 360° POV + WhatsApp Booking) */}
          <LagoonDeckVilla position={[-18, VILLA_DECK_Y, -4]} rotationY={0} />
          <HorizonPoolVilla position={[0, VILLA_DECK_Y, -14]} rotationY={0} />
          <CoralPavilionVilla position={[20, VILLA_DECK_Y, -6]} rotationY={0} />

          {/* 7 Cloned Cluster Villas across West Lagoon, Center Horizon & East Reef wings */}
          {CLUSTER_CLONES.map((clone) => {
            const pos: [number, number, number] = [
              clone.position[0],
              VILLA_DECK_Y,
              clone.position[2],
            ];
            if (clone.tier === "lagoon-deck") {
              return (
                <LagoonDeckVilla
                  key={clone.key}
                  position={pos}
                  rotationY={clone.rotationY}
                  villaId="lagoon-deck"
                  isClusterClone
                />
              );
            }
            if (clone.tier === "horizon-pool") {
              return (
                <HorizonPoolVilla
                  key={clone.key}
                  position={pos}
                  rotationY={clone.rotationY}
                  villaId="horizon-pool"
                  isClusterClone
                />
              );
            }
            return (
              <CoralPavilionVilla
                key={clone.key}
                position={pos}
                rotationY={clone.rotationY}
                villaId="coral-pavilion"
                isClusterClone
              />
            );
          })}

          <VillaMarkerProjector />
          <SceneManager />
          <PostEffects qualityTier={qualityTier} />
        </Suspense>
      </Canvas>
    </div>
  );
}
