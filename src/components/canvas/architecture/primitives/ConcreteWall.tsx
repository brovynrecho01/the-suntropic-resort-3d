"use client";

import { useMemo } from "react";
import { getConcreteTextures } from "@/lib/proceduralTextures";

export interface ConcreteWallProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  size: [number, number, number];
  tint?: string;
}

/**
 * Tropical Brutalist board-formed limestone concrete architectural primitive.
 */
export function ConcreteWall({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  size,
  tint = "#e4dfd6",
}: ConcreteWallProps) {
  const concrete = useMemo(
    () => (typeof document !== "undefined" ? getConcreteTextures() : null),
    []
  );

  return (
    <mesh
      position={position}
      rotation={rotation}
      castShadow
      receiveShadow
      renderOrder={2}
    >
      <boxGeometry args={size} />
      <meshStandardMaterial
        map={concrete?.map ?? null}
        roughnessMap={concrete?.roughnessMap ?? null}
        bumpMap={concrete?.bumpMap ?? null}
        bumpScale={0.02}
        color={tint}
        roughness={0.88}
        metalness={0.02}
      />
    </mesh>
  );
}
