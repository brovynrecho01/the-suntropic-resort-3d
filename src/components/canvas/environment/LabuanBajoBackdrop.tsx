"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { PhinisiSchooner } from "./PhinisiSchooner";

interface IslandSpec {
  position: [number, number, number];
  rotationY: number;
  width: number;
  depth: number;
  maxHeight: number;
  seed: number;
}

const KOMODO_ISLANDS: IslandSpec[] = [
  // Padar-inspired twin-ridge savanna island (North-West hero backdrop, 185m out)
  {
    position: [-112, -0.45, -158],
    rotationY: 0.3,
    width: 128,
    depth: 62,
    maxHeight: 32.0,
    seed: 11,
  },
  // Distant Komodo volcanic saddle ridge (North-Center behind villa clusters, 198m out)
  {
    position: [14, -0.45, -196],
    rotationY: -0.14,
    width: 156,
    depth: 68,
    maxHeight: 28.5,
    seed: 29,
  },
  // Rinca-inspired eastern savanna promontory (North-East behind East Reef cluster, 182m out)
  {
    position: [134, -0.45, -138],
    rotationY: -0.5,
    width: 118,
    depth: 58,
    maxHeight: 33.5,
    seed: 47,
  },
  // Outer Flores western headland (180m out)
  {
    position: [-168, -0.45, -62],
    rotationY: 1.02,
    width: 102,
    depth: 48,
    maxHeight: 23.0,
    seed: 63,
  },
];

/**
 * Generates a sculpted volcanic savanna island geometry with ridged topography
 * and height-based vertex colors (coastal limestone -> olive scrub -> Flores savanna gold).
 */
function buildVolcanicIslandGeometry(spec: IslandSpec): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(spec.width, spec.depth, 46, 24);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const limestone = new THREE.Color("#cfc4a8");
  const scrub = new THREE.Color("#4e6137");
  const savannaOlive = new THREE.Color("#6b783f");
  const savannaGold = new THREE.Color("#9b8b50");
  const tmpCol = new THREE.Color();

  const halfW = spec.width * 0.5;
  const halfD = spec.depth * 0.5;
  const s = spec.seed;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);

    const nx = x / halfW;
    const nz = z / halfD;
    const radial = Math.hypot(nx, nz);

    const mask = Math.max(0, 1.0 - radial * radial);
    const islandEnvelope = Math.pow(mask, 1.45);

    const ridge1 = 1.0 - Math.abs(Math.sin(nx * 2.3 + s * 0.7 + nz * 0.65));
    const ridge2 = 1.0 - Math.abs(Math.cos(nx * 4.4 - nz * 2.1 + s));
    const undulation =
      Math.sin(nx * 3.1 + s) * 0.25 +
      Math.cos(nz * 2.8 - nx * 1.9 + s * 1.4) * 0.2;

    const twinPeak =
      Math.exp(-Math.pow((nx + 0.26) * 2.2, 2)) * 0.92 +
      Math.exp(-Math.pow((nx - 0.3) * 2.4, 2)) * 0.78 +
      0.34;

    const h =
      islandEnvelope *
      spec.maxHeight *
      (0.32 + ridge1 * 0.36 + ridge2 * 0.16 + undulation * 0.14) *
      twinPeak;

    const finalY = h - (1.0 - islandEnvelope) * 2.2;
    pos.setY(i, finalY);

    const hNorm = Math.max(
      0,
      Math.min(1, finalY / Math.max(1, spec.maxHeight * 0.78))
    );
    if (hNorm < 0.08) {
      tmpCol.copy(limestone).lerp(scrub, hNorm / 0.08);
    } else if (hNorm < 0.45) {
      tmpCol.copy(scrub).lerp(savannaOlive, (hNorm - 0.08) / 0.37);
    } else {
      tmpCol.copy(savannaOlive).lerp(savannaGold, (hNorm - 0.45) / 0.55);
    }

    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  pos.needsUpdate = true;
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * 100% Procedural Labuan Bajo & Komodo National Park Horizon Backdrop:
 * - 4 distant volcanic savanna ridge islands wrapped cleanly in reduced atmospheric fog
 * - 2 architecturally accurate Indonesian Phinisi Schooners anchored in the Flores bay
 */
export function LabuanBajoBackdrop() {
  const islandGeometries = useMemo(
    () => KOMODO_ISLANDS.map((spec) => buildVolcanicIslandGeometry(spec)),
    []
  );

  useEffect(() => {
    return () => {
      islandGeometries.forEach((g) => g.dispose());
    };
  }, [islandGeometries]);

  return (
    <group name="LabuanBajoBackdrop">
      {/* Distant Volcanic Savanna Islands (Padar / Komodo / Rinca Ridge Silhouettes) */}
      {KOMODO_ISLANDS.map((spec, idx) => (
        <mesh
          key={spec.seed}
          geometry={islandGeometries[idx]}
          position={spec.position}
          rotation={[0, spec.rotationY, 0]}
          receiveShadow
          renderOrder={1}
        >
          <meshStandardMaterial
            vertexColors
            roughness={0.95}
            metalness={0.0}
          />
        </mesh>
      ))}

      {/* Hero Indonesian Phinisi Schooner anchored cleanly in the North-West bay channel */}
      <PhinisiSchooner
        position={[-58, -0.08, -94]}
        rotationY={0.44}
        scale={0.95}
        phase={0.4}
      />

      {/* Distant Sister Phinisi Schooner sailing near the Eastern Reef headland */}
      <PhinisiSchooner
        position={[76, -0.08, -110]}
        rotationY={-2.42}
        scale={0.86}
        phase={2.2}
      />
    </group>
  );
}
