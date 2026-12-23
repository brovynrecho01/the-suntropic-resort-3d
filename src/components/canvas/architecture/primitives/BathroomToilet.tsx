"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { getTravertineStoneTextures } from "@/lib/proceduralTextures";
import { useResortStore } from "@/store/useResortStore";

export interface BathroomToiletProps {
  position?: [number, number, number];
  rotationY?: number;
}

interface SharedToiletGeos {
  bowlGeo: THREE.LatheGeometry;
  seatGeo: THREE.LatheGeometry;
  lidGeo: THREE.LatheGeometry;
  hoseGeo: THREE.TubeGeometry;
}

let cachedToiletGeos: SharedToiletGeos | null = null;

/**
 * Module-level singleton procedural geometries shared across ALL villas (zero per-villa VRAM duplication):
 * - 24-radial-segment sculpted elliptical skirted porcelain toilet bowl (LatheGeometry)
 * - Contoured ceramic seat + soft-close lid with crisp shadow-line reveal
 * - Sagging flexible jet-shower / hand-bidet hose (TubeGeometry)
 */
function getSharedToiletGeos(): SharedToiletGeos {
  if (cachedToiletGeos) return cachedToiletGeos;

  // 1. Sculpted one-piece skirted ceramic bowl profile (height 0.41m)
  const bowlPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.145, 0.0),
    new THREE.Vector2(0.155, 0.05),
    new THREE.Vector2(0.168, 0.14),
    new THREE.Vector2(0.184, 0.26),
    new THREE.Vector2(0.194, 0.36),
    new THREE.Vector2(0.198, 0.405),
    new THREE.Vector2(0.176, 0.412),
    new THREE.Vector2(0.158, 0.385),
    new THREE.Vector2(0.132, 0.25),
    new THREE.Vector2(0.085, 0.16),
    new THREE.Vector2(0.0, 0.145),
  ];
  const bowlGeo = new THREE.LatheGeometry(bowlPts, 24);
  bowlGeo.computeVertexNormals();

  // 2. Contoured ceramic seat ring (sits cleanly above bowl with recessed shadow line)
  const seatPts = [
    new THREE.Vector2(0.145, 0.0),
    new THREE.Vector2(0.196, 0.0),
    new THREE.Vector2(0.2, 0.012),
    new THREE.Vector2(0.192, 0.022),
    new THREE.Vector2(0.142, 0.022),
    new THREE.Vector2(0.138, 0.01),
  ];
  const seatGeo = new THREE.LatheGeometry(seatPts, 24);
  seatGeo.computeVertexNormals();

  // 3. Soft-close closed ceramic lid cap
  const lidPts = [
    new THREE.Vector2(0.0, 0.026),
    new THREE.Vector2(0.11, 0.024),
    new THREE.Vector2(0.175, 0.018),
    new THREE.Vector2(0.196, 0.008),
    new THREE.Vector2(0.194, 0.0),
    new THREE.Vector2(0.0, 0.004),
  ];
  const lidGeo = new THREE.LatheGeometry(lidPts, 24);
  lidGeo.computeVertexNormals();

  // 4. Thin sagging flexible jet-shower / hand-bidet hose (TubeGeometry)
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.48, 0.02),
    new THREE.Vector3(0.03, 0.28, 0.08),
    new THREE.Vector3(0.02, 0.14, 0.14),
    new THREE.Vector3(-0.01, 0.26, 0.19),
    new THREE.Vector3(-0.02, 0.44, 0.12),
  ]);
  const hoseGeo = new THREE.TubeGeometry(hoseCurve, 18, 0.0075, 8, false);

  cachedToiletGeos = { bowlGeo, seatGeo, lidGeo, hoseGeo };
  return cachedToiletGeos;
}

/**
 * Reusable 100% Procedural Luxury Resort En-Suite Toilet:
 * - Sculpted elliptical glazed porcelain bowl & closed soft-close lid (LatheGeometry, zero boxy shapes)
 * - Concealed travertine cistern backing ledge + brushed-brass dual-flush wall plate
 * - Wall-mounted brushed-brass toilet paper holder + white roll
 * - Authentic Indonesian 5-star resort jet shower / hand bidet wand & flexible hose
 */
export function BathroomToilet({
  position = [0, 0, 0],
  rotationY = 0,
}: BathroomToiletProps) {
  const qualityTier = useResortStore((s) => s.qualityTier);
  const useClearcoat = qualityTier !== "low";

  const geos = useMemo(() => getSharedToiletGeos(), []);
  const travertine = useMemo(
    () => (typeof document !== "undefined" ? getTravertineStoneTextures() : null),
    []
  );

  return (
    <group name="BathroomToilet" position={position} rotation={[0, rotationY, 0]}>
      {/* 1. Concealed Cistern Backing Ledge clad in Honed Travertine */}
      <mesh position={[0, 0.56, 0.06]} castShadow receiveShadow renderOrder={2}>
        <boxGeometry args={[0.58, 1.12, 0.13]} />
        <meshStandardMaterial
          map={travertine?.map ?? null}
          roughnessMap={travertine?.roughnessMap ?? null}
          bumpMap={travertine?.bumpMap ?? null}
          bumpScale={0.018}
          color="#ebe3d5"
          roughness={0.38}
          metalness={0.02}
        />
      </mesh>

      {/* 2. Brushed-Brass Dual-Flush Wall Plate centered above toilet */}
      <group position={[0, 0.9, 0.128]}>
        <mesh renderOrder={2}>
          <boxGeometry args={[0.19, 0.12, 0.012]} />
          <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.85} />
        </mesh>
        {/* Dual Recessed Flush Buttons (Small & Full Flush) */}
        <mesh position={[-0.038, 0, 0.007]} renderOrder={2}>
          <boxGeometry args={[0.044, 0.068, 0.006]} />
          <meshStandardMaterial color="#b38d46" roughness={0.28} metalness={0.86} />
        </mesh>
        <mesh position={[0.032, 0, 0.007]} renderOrder={2}>
          <boxGeometry args={[0.062, 0.068, 0.006]} />
          <meshStandardMaterial color="#b38d46" roughness={0.28} metalness={0.86} />
        </mesh>
      </group>

      {/* 3. Sculpted Glazed Porcelain Skirted Bowl (Elliptically scaled LatheGeometry) */}
      <group position={[0, 0.01, 0.36]}>
        {/* Rear ceramic cistern skirt bridge */}
        <mesh position={[0, 0.21, -0.17]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[0.31, 0.4, 0.16]} />
          {useClearcoat ? (
            <meshPhysicalMaterial
              color="#f7f6f2"
              roughness={0.14}
              metalness={0.02}
              clearcoat={0.85}
              clearcoatRoughness={0.1}
            />
          ) : (
            <meshStandardMaterial color="#f7f6f2" roughness={0.16} metalness={0.02} />
          )}
        </mesh>

        {/* Smooth Elliptical Porcelain Bowl */}
        <mesh
          geometry={geos.bowlGeo}
          scale={[0.92, 1.0, 1.28]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          {useClearcoat ? (
            <meshPhysicalMaterial
              color="#f7f6f2"
              roughness={0.14}
              metalness={0.02}
              clearcoat={0.85}
              clearcoatRoughness={0.1}
              side={THREE.DoubleSide}
            />
          ) : (
            <meshStandardMaterial
              color="#f7f6f2"
              roughness={0.16}
              metalness={0.02}
              side={THREE.DoubleSide}
            />
          )}
        </mesh>

        {/* Subtle Dark Shadow-Line Gasket Gap between Bowl & Seat */}
        <mesh position={[0, 0.415, 0]} scale={[0.9, 1.0, 1.24]} renderOrder={2}>
          <cylinderGeometry args={[0.184, 0.184, 0.008, 20]} />
          <meshStandardMaterial color="#2b2d30" roughness={0.8} />
        </mesh>

        {/* Contoured Ceramic Seat + Soft-Close Closed Lid */}
        <mesh
          geometry={geos.seatGeo}
          position={[0, 0.42, 0]}
          scale={[0.92, 1.0, 1.28]}
          castShadow
          renderOrder={2}
        >
          {useClearcoat ? (
            <meshPhysicalMaterial
              color="#faf9f6"
              roughness={0.14}
              metalness={0.02}
              clearcoat={0.85}
            />
          ) : (
            <meshStandardMaterial color="#faf9f6" roughness={0.16} metalness={0.02} />
          )}
        </mesh>
        <mesh
          geometry={geos.lidGeo}
          position={[0, 0.442, -0.005]}
          scale={[0.91, 1.0, 1.26]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          {useClearcoat ? (
            <meshPhysicalMaterial
              color="#f7f6f2"
              roughness={0.14}
              metalness={0.02}
              clearcoat={0.85}
            />
          ) : (
            <meshStandardMaterial color="#f7f6f2" roughness={0.16} metalness={0.02} />
          )}
        </mesh>
      </group>

      {/* 4. Wall-Mounted Brushed-Brass Toilet Paper Holder + Matte White Roll (Left Side) */}
      <group position={[-0.25, 0.62, 0.14]}>
        <mesh renderOrder={2}>
          <cylinderGeometry args={[0.02, 0.02, 0.015, 12]} />
          <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
        </mesh>
        <mesh position={[0, 0, 0.045]} rotation={[Math.PI * 0.5, 0, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.008, 0.008, 0.08, 8]} />
          <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
        </mesh>
        <mesh position={[-0.055, 0, 0.082]} rotation={[0, 0, Math.PI * 0.5]} renderOrder={2}>
          <cylinderGeometry args={[0.007, 0.007, 0.12, 8]} />
          <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
        </mesh>
        {/* Matte White Tissue Roll */}
        <mesh
          position={[-0.06, 0, 0.082]}
          rotation={[0, 0, Math.PI * 0.5]}
          castShadow
          renderOrder={2}
        >
          <cylinderGeometry args={[0.05, 0.05, 0.102, 16]} />
          <meshStandardMaterial color="#f2f0eb" roughness={0.92} metalness={0.0} />
        </mesh>
      </group>

      {/* 5. Indonesian 5-Star Resort Detail: Jet Shower / Hand Bidet Wand & Flexible Hose (Right Side) */}
      <group position={[0.24, 0, 0.12]}>
        {/* Brass Wall Valve & Holster Bracket */}
        <mesh position={[0, 0.48, 0.012]} rotation={[Math.PI * 0.5, 0, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.022, 0.022, 0.024, 12]} />
          <meshStandardMaterial color="#c8a258" roughness={0.25} metalness={0.88} />
        </mesh>
        {/* Slim Curved Brass Spray Wand tucked in bracket */}
        <mesh position={[-0.02, 0.5, 0.1]} rotation={[0.32, 0, 0]} castShadow renderOrder={2}>
          <cylinderGeometry args={[0.012, 0.01, 0.13, 10]} />
          <meshStandardMaterial color="#c8a258" roughness={0.24} metalness={0.88} />
        </mesh>
        <mesh position={[-0.02, 0.56, 0.13]} rotation={[1.2, 0, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.016, 0.011, 0.04, 10]} />
          <meshStandardMaterial color="#c8a258" roughness={0.24} metalness={0.88} />
        </mesh>
        {/* Sagging Flexible Hose (TubeGeometry) */}
        <mesh geometry={geos.hoseGeo} renderOrder={2}>
          <meshStandardMaterial color="#a69068" roughness={0.35} metalness={0.72} />
        </mesh>
      </group>
    </group>
  );
}
