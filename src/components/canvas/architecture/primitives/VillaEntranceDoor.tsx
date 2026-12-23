"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import { getNaturalTeakRichTextures } from "@/lib/proceduralTextures";
import { useResortStore } from "@/store/useResortStore";

export interface VillaEntranceDoorProps {
  /** Center bottom position of the doorway opening on the villa deck */
  position: [number, number, number];
  /** Rotation around Y so +Z points cleanly outward toward the jetty */
  rotationY?: number;
  width?: number;
  height?: number;
  /** Offset side for exterior entry sconce (+1 right, -1 left) */
  sconceSide?: 1 | -1;
}

/**
 * Reusable 100% Procedural Tropical Luxury Main Privacy Entrance Door:
 * - Thick solid Indonesian teak door jamb & header flush with exterior wall (zero light gaps)
 * - Closed heavy solid teak pivot leaf with refined vertical fluted shadow-line reveal grooves
 * - Tall vertical brushed-brass architectural pull handles on BOTH exterior & interior sides
 * - Compact matte-black RFID smart lock panel with subtle emerald status indicator
 * - Warm minimalist entry wall sconce whose emissive glow updates transiently via useFrame (ZERO extra lights)
 */
export function VillaEntranceDoor({
  position,
  rotationY = 0,
  width = 1.16,
  height = 2.42,
  sconceSide = 1,
}: VillaEntranceDoorProps) {
  const sconceGlowMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const atmoRef = useRef(createAtmosphereState());

  const richTeak = useMemo(
    () => (typeof document !== "undefined" ? getNaturalTeakRichTextures() : null),
    []
  );

  // Transient 60 FPS warm Dusk/Night entry sconce glow (ZERO React re-renders, ZERO extra lights)
  useFrame(() => {
    if (!sconceGlowMatRef.current) return;
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    const glow = Math.max(atmo.bollardIntensity, atmo.interiorWarmth);
    sconceGlowMatRef.current.emissiveIntensity = glow * 3.2;
  });

  const frameThickness = 0.09;
  const frameDepth = 0.24;
  const leafW = width - frameThickness * 1.6;
  const leafH = height - frameThickness;
  const slatCount = 7;

  return (
    <group
      name="VillaEntranceDoor"
      position={position}
      rotation={[0, rotationY, 0]}
    >
      {/* 1. Solid Teak Recessed Architectural Door Jamb & Header */}
      {/* Left Jamb */}
      <mesh
        position={[-width * 0.5 + frameThickness * 0.5, height * 0.5, 0]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <boxGeometry args={[frameThickness, height, frameDepth]} />
        <meshStandardMaterial
          map={richTeak?.map ?? null}
          bumpMap={richTeak?.bumpMap ?? null}
          bumpScale={0.02}
          color="#5c3a1f"
          roughness={0.44}
          metalness={0.04}
        />
      </mesh>
      {/* Right Jamb */}
      <mesh
        position={[width * 0.5 - frameThickness * 0.5, height * 0.5, 0]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <boxGeometry args={[frameThickness, height, frameDepth]} />
        <meshStandardMaterial
          map={richTeak?.map ?? null}
          bumpMap={richTeak?.bumpMap ?? null}
          bumpScale={0.02}
          color="#5c3a1f"
          roughness={0.44}
          metalness={0.04}
        />
      </mesh>
      {/* Top Header Transom */}
      <mesh
        position={[0, height - frameThickness * 0.5, 0]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <boxGeometry args={[width + 0.04, frameThickness, frameDepth]} />
        <meshStandardMaterial
          map={richTeak?.map ?? null}
          bumpMap={richTeak?.bumpMap ?? null}
          bumpScale={0.02}
          color="#5c3a1f"
          roughness={0.44}
          metalness={0.04}
        />
      </mesh>

      {/* 2. Closed Heavy Solid Indonesian Teak Pivot Door Leaf (Full Privacy) */}
      <mesh
        position={[0, leafH * 0.5, 0]}
        castShadow
        receiveShadow
        frustumCulled={false}
        renderOrder={2}
      >
        <boxGeometry args={[leafW, leafH, 0.082]} />
        <meshStandardMaterial
          map={richTeak?.map ?? null}
          roughnessMap={richTeak?.roughnessMap ?? null}
          bumpMap={richTeak?.bumpMap ?? null}
          bumpScale={0.024}
          color="#7d502b"
          roughness={0.42}
          metalness={0.04}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Vertical Dark Shadow-Line Reveal Grooves across Exterior & Interior Faces */}
      {Array.from({ length: slatCount - 1 }).map((_, idx) => {
        const gx = -leafW * 0.5 + ((idx + 1) / slatCount) * leafW;
        return (
          <mesh key={idx} position={[gx, leafH * 0.5, 0]} renderOrder={2}>
            <boxGeometry args={[0.012, leafH - 0.14, 0.088]} />
            <meshStandardMaterial color="#2a1a0e" roughness={0.85} />
          </mesh>
        );
      })}

      {/* 3. Tall Vertical Brushed-Brass Architectural Pull Handles (Exterior +Z & Interior -Z) */}
      {[1, -1].map((side) => (
        <group key={side} position={[leafW * 0.34, 1.18, side * 0.085]}>
          <mesh castShadow renderOrder={2}>
            <cylinderGeometry args={[0.014, 0.014, 0.96, 12]} />
            <meshStandardMaterial
              color="#c8a258"
              roughness={0.25}
              metalness={0.88}
            />
          </mesh>
          {[-0.36, 0.36].map((sy) => (
            <mesh
              key={sy}
              position={[0, sy, -side * 0.028]}
              rotation={[Math.PI * 0.5, 0, 0]}
              renderOrder={2}
            >
              <cylinderGeometry args={[0.01, 0.01, 0.056, 8]} />
              <meshStandardMaterial
                color="#c8a258"
                roughness={0.25}
                metalness={0.88}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* 4. Compact Matte-Black RFID Smart Lock Panel + Subtle Emerald Status Dot (Exterior +Z) */}
      <group position={[leafW * 0.34, 1.06, 0.046]}>
        <mesh renderOrder={2}>
          <boxGeometry args={[0.068, 0.16, 0.018]} />
          <meshStandardMaterial
            color="#15181d"
            roughness={0.32}
            metalness={0.75}
          />
        </mesh>
        <mesh position={[0, 0.045, 0.01]} renderOrder={2}>
          <circleGeometry args={[0.008, 10]} />
          <meshStandardMaterial
            color="#34d399"
            emissive="#34d399"
            emissiveIntensity={1.4}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* 5. Warm Minimalist Exterior Entry Wall Sconce (Transient Dusk/Night Emissive Glow) */}
      <group
        position={[
          sconceSide * (width * 0.5 + 0.14),
          1.82,
          frameDepth * 0.5 + 0.03,
        ]}
      >
        <mesh castShadow renderOrder={2}>
          <boxGeometry args={[0.08, 0.24, 0.06]} />
          <meshStandardMaterial
            color="#1d2126"
            roughness={0.42}
            metalness={0.78}
          />
        </mesh>
        <mesh position={[0, 0, 0.026]} renderOrder={2}>
          <boxGeometry args={[0.056, 0.19, 0.018]} />
          <meshStandardMaterial
            ref={sconceGlowMatRef}
            color="#fff3d6"
            emissive="#ffae4a"
            emissiveIntensity={0}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}
