"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  getVillaById,
  GRAND_PAVILION,
  OVERVIEW_CAMERA,
  type PavilionRoomId,
  type RoomId,
} from "@/config/villas.config";
import { wrapTimeProgress } from "@/lib/atmosphere";
import { useResortStore } from "@/store/useResortStore";

export function SceneManager() {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const selectedDestination = useResortStore((s) => s.selectedDestination);
  const viewMode = useResortStore((s) => s.viewMode);
  const activeRoom = useResortStore((s) => s.activeRoom);
  const isMobile = useResortStore((s) => s.isMobile);

  // Reusable vectors for zero-allocation camera & POV room transitions
  const desiredPosRef = useRef(
    new THREE.Vector3(...OVERVIEW_CAMERA.desktop.position)
  );
  const desiredTargetRef = useRef(
    new THREE.Vector3(...OVERVIEW_CAMERA.desktop.target)
  );
  const lookDirScratchRef = useRef(new THREE.Vector3());
  const isTransitioningRef = useRef(false);

  const isPov = viewMode === "pov";

  // Responsive FOV & near-plane synchronization (camera.near = 0.05 in POV to prevent interior clipping)
  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = isPov ? (isMobile ? 68 : 60) : isMobile ? 58 : 42;
      const targetNear = isPov ? 0.05 : 0.25;
      if (camera.fov !== targetFov || camera.near !== targetNear) {
        camera.fov = targetFov;
        camera.near = targetNear;
        camera.updateProjectionMatrix();
      }
    }
  }, [camera, isMobile, isPov]);

  // Trigger smooth fly-to whenever destination (Grand Pavilion or Villa), viewMode, activeRoom, or viewport changes
  useEffect(() => {
    if (selectedDestination === "grand-pavilion") {
      if (viewMode === "pov") {
        const room =
          GRAND_PAVILION.povRooms[activeRoom as PavilionRoomId] ??
          GRAND_PAVILION.povRooms.reception;
        desiredPosRef.current.set(...room.position);

        lookDirScratchRef.current
          .set(...room.lookAt)
          .sub(desiredPosRef.current)
          .normalize();
        desiredTargetRef.current
          .copy(desiredPosRef.current)
          .addScaledVector(lookDirScratchRef.current, 0.15);

        isTransitioningRef.current = true;
        return;
      }

      const preset = isMobile
        ? GRAND_PAVILION.cameraMobile
        : GRAND_PAVILION.cameraDesktop;
      desiredPosRef.current.set(...preset.position);
      desiredTargetRef.current.set(...preset.target);
      isTransitioningRef.current = true;
      return;
    }

    const villa = getVillaById(selectedDestination);

    if (viewMode === "pov" && villa) {
      const room =
        villa.povRooms[activeRoom as RoomId] ?? villa.povRooms.bedroom;
      desiredPosRef.current.set(...room.position);

      // Place OrbitControls target 0.15m in front of eye-level camera for natural 360 deg head-turn
      lookDirScratchRef.current
        .set(...room.lookAt)
        .sub(desiredPosRef.current)
        .normalize();
      desiredTargetRef.current
        .copy(desiredPosRef.current)
        .addScaledVector(lookDirScratchRef.current, 0.15);

      isTransitioningRef.current = true;
      return;
    }

    const preset =
      villa && viewMode === "exterior"
        ? isMobile
          ? villa.cameraMobile
          : villa.cameraDesktop
        : isMobile
          ? OVERVIEW_CAMERA.mobile
          : OVERVIEW_CAMERA.desktop;

    desiredPosRef.current.set(...preset.position);
    desiredTargetRef.current.set(...preset.target);
    isTransitioningRef.current = true;
  }, [selectedDestination, viewMode, activeRoom, isMobile]);

  // 60 FPS smooth camera fly-to, room-to-room POV glide & cyclic time-of-day snap animation
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // 1. Smooth time-of-day snap glide
    const store = useResortStore.getState();
    if (store.targetTimeProgress !== null) {
      const curr = wrapTimeProgress(store.timeProgress);
      const target = wrapTimeProgress(store.targetTimeProgress);

      let diff = target - curr;
      if (diff > 0.5) diff -= 1.0;
      if (diff < -0.5) diff += 1.0;

      if (Math.abs(diff) < 0.0025) {
        store.setTimeProgress(target, false);
        store.clearTargetTime();
      } else {
        const expStep = diff * (1 - Math.exp(-8.5 * dt));
        const minStep = Math.sign(diff) * Math.min(Math.abs(diff), 0.16 * dt);
        const step = Math.abs(expStep) > Math.abs(minStep) ? expStep : minStep;
        store.setTimeProgress(wrapTimeProgress(curr + step), false);
      }
    }

    // 2. Smooth camera fly-to / room-to-room POV glide
    if (isTransitioningRef.current && controlsRef.current) {
      const speed = store.viewMode === "pov" ? 5.6 : 4.2;
      const alpha = 1 - Math.exp(-speed * dt);

      camera.position.lerp(desiredPosRef.current, alpha);
      controlsRef.current.target.lerp(desiredTargetRef.current, alpha);
      controlsRef.current.update();

      const posDist = camera.position.distanceTo(desiredPosRef.current);
      const tgtDist = controlsRef.current.target.distanceTo(
        desiredTargetRef.current
      );
      if (posDist < 0.015 && tgtDist < 0.015) {
        camera.position.copy(desiredPosRef.current);
        controlsRef.current.target.copy(desiredTargetRef.current);
        controlsRef.current.update();
        isTransitioningRef.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={isPov ? 0.08 : 0.055}
      enablePan={false}
      enableZoom={!isPov}
      minDistance={isPov ? 0.12 : 8.5}
      maxDistance={isPov ? 0.18 : 138}
      minPolarAngle={isPov ? Math.PI * 0.14 : Math.PI * 0.12}
      maxPolarAngle={isPov ? Math.PI * 0.86 : Math.PI * 0.472}
      // Negative rotateSpeed in POV gives intuitive drag/swipe first-person 360 deg head-turn
      rotateSpeed={isPov ? -0.45 : 0.62}
      zoomSpeed={0.85}
      onStart={() => {
        isTransitioningRef.current = false;
      }}
    />
  );
}
