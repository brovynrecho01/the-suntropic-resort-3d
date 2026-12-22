"use client";

import { Suspense, useEffect, useState } from "react";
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
import { PostEffects, type QualityTier } from "./effects/PostEffects";
import { VillaMarkerProjector } from "@/components/hud/VillaMarker3D";

const VILLA_DECK_Y = 1.15;

export function ResortCanvas() {
  const isMobile = useResortStore((s) => s.isMobile);
  const setIsMobile = useResortStore((s) => s.setIsMobile);

  // Adaptive DPR & post-processing tier driven by PerformanceMonitor
  const [dpr, setDpr] = useState<number>(1.5);
  const [qualityTier, setQualityTier] = useState<QualityTier>("high");

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => {
      const mobile = mq.matches;
      setIsMobile(mobile);
      setDpr(mobile ? 1.25 : Math.min(window.devicePixelRatio || 1.5, 2));
      setQualityTier(mobile ? "low" : "high");
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [setIsMobile]);

  const maxDpr = isMobile ? 1.5 : 2;

  return (
    <div className="fixed inset-0 h-dvh w-screen overflow-hidden select-none">
      <Canvas
        shadows="percentage"
        dpr={dpr}
        camera={{
          fov: isMobile ? 58 : 42,
          near: 0.25,
          far: 1200,
          position: isMobile
            ? OVERVIEW_CAMERA.mobile.position
            : OVERVIEW_CAMERA.desktop.position,
        }}
        gl={{
          antialias: true,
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
        <PerformanceMonitor
          onIncline={() => {
            setDpr((prev) => Math.min(maxDpr, +(prev + 0.25).toFixed(2)));
            if (!isMobile) {
              setQualityTier((tier) => (tier === "low" ? "medium" : "high"));
            }
          }}
          onDecline={() => {
            setDpr((prev) => Math.max(1, +(prev - 0.25).toFixed(2)));
            setQualityTier((tier) => (tier === "high" ? "medium" : "low"));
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
          <PostEffects isMobile={isMobile} qualityTier={qualityTier} />
        </Suspense>
      </Canvas>
    </div>
  );
}
