"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { getTeakTextures } from "@/lib/proceduralTextures";

export interface DeckSegmentSpec {
  /** Center position of the deck surface (y = top surface height) */
  center: [number, number, number];
  /** Total span along local X (meters) */
  width: number;
  /** Total span along local Z (meters) */
  depth: number;
  /** Optional Y-axis rotation in radians (supports angled walkways & rotated villa platforms) */
  rotationY?: number;
  /** Direction planks run along ('x' = planks run left-right across width, 'z' = planks run front-back across depth) */
  plankAxis?: "x" | "z";
  plankWidth?: number;
  plankGap?: number;
  plankThickness?: number;
}

export interface PlankInstanceData {
  matrices: THREE.Matrix4[];
  colors: THREE.Color[];
}

const TEAK_VARIATIONS = [
  new THREE.Color("#ffffff"),
  new THREE.Color("#f5eadc"),
  new THREE.Color("#ecdcc8"),
  new THREE.Color("#fff7ec"),
  new THREE.Color("#e5d3bc"),
];

/**
 * Populates individual weathered teak board transform matrices & subtle per-plank color shifts
 * into a shared batch so an entire branching boardwalk network + all 10 villa platforms
 * render in 1 InstancedMesh draw call.
 */
export function appendDeckPlankInstances(
  segment: DeckSegmentSpec,
  out: PlankInstanceData
): void {
  const [cx, topY, cz] = segment.center;
  const rotY = segment.rotationY ?? 0;
  const axis = segment.plankAxis ?? "x";
  const plankW = segment.plankWidth ?? 0.21;
  const gap = segment.plankGap ?? 0.022;
  const thickness = segment.plankThickness ?? 0.055;
  const pitch = plankW + gap;

  const segObj = new THREE.Object3D();
  segObj.position.set(cx, topY, cz);
  segObj.rotation.set(0, rotY, 0);
  segObj.updateMatrix();
  const segMat = segObj.matrix;

  const localObj = new THREE.Object3D();
  const localY = -thickness * 0.5;

  if (axis === "x") {
    const count = Math.max(1, Math.floor(segment.depth / pitch));
    const actualSpan = count * pitch - gap;
    const startZ = -actualSpan * 0.5 + plankW * 0.5;

    for (let i = 0; i < count; i++) {
      localObj.position.set(0, localY, startZ + i * pitch);
      localObj.rotation.set(0, 0, 0);
      localObj.scale.set(segment.width, thickness, plankW);
      localObj.updateMatrix();
      out.matrices.push(segMat.clone().multiply(localObj.matrix));
      out.colors.push(
        TEAK_VARIATIONS[
          (out.matrices.length * 7 + i * 3) % TEAK_VARIATIONS.length
        ]
      );
    }
  } else {
    const count = Math.max(1, Math.floor(segment.width / pitch));
    const actualSpan = count * pitch - gap;
    const startX = -actualSpan * 0.5 + plankW * 0.5;

    for (let i = 0; i < count; i++) {
      localObj.position.set(startX + i * pitch, localY, 0);
      localObj.rotation.set(0, Math.PI * 0.5, 0);
      localObj.scale.set(segment.depth, thickness, plankW);
      localObj.updateMatrix();
      out.matrices.push(segMat.clone().multiply(localObj.matrix));
      out.colors.push(
        TEAK_VARIATIONS[
          (out.matrices.length * 5 + i * 11) % TEAK_VARIATIONS.length
        ]
      );
    }
  }
}

/**
 * Reusable standalone instanced TeakDeck component.
 */
export function TeakDeck(props: DeckSegmentSpec) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const teak = useMemo(
    () => (typeof document !== "undefined" ? getTeakTextures() : null),
    []
  );

  const data = useMemo(() => {
    const batch: PlankInstanceData = { matrices: [], colors: [] };
    appendDeckPlankInstances(props, batch);
    return batch;
  }, [
    props.center[0],
    props.center[1],
    props.center[2],
    props.width,
    props.depth,
    props.rotationY,
    props.plankAxis,
    props.plankWidth,
    props.plankGap,
    props.plankThickness,
  ]);

  useEffect(() => {
    if (!meshRef.current) return;
    data.matrices.forEach((m, i) => {
      meshRef.current!.setMatrixAt(i, m);
      meshRef.current!.setColorAt(i, data.colors[i]);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [data]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, data.matrices.length]}
      castShadow
      receiveShadow
      renderOrder={2}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        map={teak?.map ?? null}
        roughnessMap={teak?.roughnessMap ?? null}
        bumpMap={teak?.bumpMap ?? null}
        bumpScale={0.018}
        roughness={0.82}
        metalness={0.02}
      />
    </instancedMesh>
  );
}
