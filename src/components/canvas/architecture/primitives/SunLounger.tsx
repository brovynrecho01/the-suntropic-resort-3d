"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { getLinenTextures, getTeakTextures } from "@/lib/proceduralTextures";

export interface SunLoungerPlacement {
  position: [number, number, number];
  rotationY?: number;
}

/**
 * Low-slung Tropical Brutalist teak & alabaster linen resort sun loungers.
 * Batches any number of loungers into 2 InstancedMesh draw calls total (teak frame + linen cushions).
 */
export function SunLoungerGroup({
  placements,
}: {
  placements: SunLoungerPlacement[];
}) {
  const woodRef = useRef<THREE.InstancedMesh | null>(null);
  const cushionRef = useRef<THREE.InstancedMesh | null>(null);

  const teak = useMemo(
    () => (typeof document !== "undefined" ? getTeakTextures() : null),
    []
  );
  const linen = useMemo(
    () => (typeof document !== "undefined" ? getLinenTextures() : null),
    []
  );

  const { woodMatrices, cushionMatrices } = useMemo(() => {
    const wMats: THREE.Matrix4[] = [];
    const cMats: THREE.Matrix4[] = [];

    const parent = new THREE.Object3D();
    const child = new THREE.Object3D();
    const combined = new THREE.Matrix4();

    for (const p of placements) {
      parent.position.set(...p.position);
      parent.rotation.set(0, p.rotationY ?? 0, 0);
      parent.scale.set(1, 1, 1);
      parent.updateMatrix();

      // Helper to push a child box in lounger local space (length along Z: -1.0 to +1.0, width along X: 0.78m)
      const pushBox = (
        target: THREE.Matrix4[],
        pos: [number, number, number],
        scale: [number, number, number],
        rotX = 0
      ) => {
        child.position.set(...pos);
        child.rotation.set(rotX, 0, 0);
        child.scale.set(...scale);
        child.updateMatrix();
        combined.multiplyMatrices(parent.matrix, child.matrix);
        target.push(combined.clone());
      };

      // Teak frame deck base + 4 recessed architectural legs + angled teak backrest rail
      pushBox(wMats, [0, 0.24, 0], [0.78, 0.06, 2.02]);
      pushBox(wMats, [-0.32, 0.11, -0.82], [0.06, 0.22, 0.06]);
      pushBox(wMats, [0.32, 0.11, -0.82], [0.06, 0.22, 0.06]);
      pushBox(wMats, [-0.32, 0.11, 0.82], [0.06, 0.22, 0.06]);
      pushBox(wMats, [0.32, 0.11, 0.82], [0.06, 0.22, 0.06]);

      // Linen seat mattress (flat front 1.24m)
      pushBox(cMats, [0, 0.315, 0.32], [0.72, 0.09, 1.24]);
      // Linen reclined backrest cushion (tilted ~32 deg)
      pushBox(cMats, [0, 0.49, -0.58], [0.72, 0.09, 0.74], 0.56);
      // Cylindrical-like headrest bolster pillow
      pushBox(cMats, [0, 0.66, -0.78], [0.58, 0.11, 0.16], 0.56);
    }

    return { woodMatrices: wMats, cushionMatrices: cMats };
  }, [placements]);

  useEffect(() => {
    if (woodRef.current) {
      woodMatrices.forEach((m, i) => woodRef.current!.setMatrixAt(i, m));
      woodRef.current.instanceMatrix.needsUpdate = true;
    }
    if (cushionRef.current) {
      cushionMatrices.forEach((m, i) => cushionRef.current!.setMatrixAt(i, m));
      cushionRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [woodMatrices, cushionMatrices]);

  return (
    <group name="SunLoungerGroup">
      <instancedMesh
        ref={woodRef}
        args={[undefined, undefined, woodMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={teak?.map ?? null}
          roughnessMap={teak?.roughnessMap ?? null}
          bumpMap={teak?.bumpMap ?? null}
          bumpScale={0.015}
          color="#f2e5d5"
          roughness={0.78}
          metalness={0.02}
        />
      </instancedMesh>

      <instancedMesh
        ref={cushionRef}
        args={[undefined, undefined, cushionMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={linen?.map ?? null}
          roughnessMap={linen?.roughnessMap ?? null}
          bumpMap={linen?.bumpMap ?? null}
          bumpScale={0.012}
          color="#f2ede3"
          roughness={0.92}
          metalness={0.0}
        />
      </instancedMesh>
    </group>
  );
}

export function SunLounger(props: SunLoungerPlacement) {
  const list = useMemo(
    () => [props],
    [props.position[0], props.position[1], props.position[2], props.rotationY]
  );
  return <SunLoungerGroup placements={list} />;
}
