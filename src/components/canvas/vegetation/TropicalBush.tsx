"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import {
  getLeafTextures,
  getPetalBumpTexture,
} from "@/lib/proceduralTextures";
import {
  createFoliageSSSMaterial,
  updateFoliageSSSUniforms,
} from "@/shaders/foliageSSS";
import { useResortStore } from "@/store/useResortStore";

export interface BushClusterConfig {
  position: [number, number, number];
  radius?: number;
  leafCount?: number;
  scale?: number;
  seed?: number;
  flowerType?: "kamboja" | "bougainvillea" | "mixed";
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sculpted broad tropical leaf with arched blade, cupped V-midrib crease, and 0->1 uv.y venation.
 */
function buildBroadTropicalLeafGeometry(): THREE.BufferGeometry {
  const segs = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = Math.sin(t * Math.PI * 0.72) * 0.72;
    const z = Math.pow(t, 1.15) * 0.78;
    const bladeFactor =
      t < 0.18 ? 0.08 : Math.sin(((t - 0.15) / 0.85) * Math.PI);
    const halfW = 0.015 + Math.max(0, bladeFactor) * 0.21;
    const cupY = halfW * 0.28;

    positions.push(-halfW, y + cupY, z);
    uvs.push(0.0, t);

    positions.push(0.0, y, z);
    uvs.push(0.5, t);

    positions.push(halfW, y + cupY, z);
    uvs.push(1.0, t);
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    indices.push(r0, r1, r0 + 1);
    indices.push(r0 + 1, r1, r1 + 1);
    indices.push(r0 + 1, r1 + 1, r0 + 2);
    indices.push(r0 + 2, r1 + 1, r1 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedural 5-petal spiraled Kamboja / Frangipani flower geometry with vertex-color gradient
 * from warm golden-yellow center (#f6c945) fading into creamy-white edges (#fbf8ef).
 */
function buildKambojaFlowerGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const innerCol = new THREE.Color("#f6c945");
  const midCol = new THREE.Color("#fbe5a6");
  const outerCol = new THREE.Color("#fbf8ef");
  const tmpCol = new THREE.Color();

  const petals = 5;
  const segs = 4;
  let vertBase = 0;

  for (let p = 0; p < petals; p++) {
    const az = (p / petals) * Math.PI * 2;
    const cosA = Math.cos(az);
    const sinA = Math.sin(az);

    for (let i = 0; i <= segs; i++) {
      const t = i / segs; // 0 center -> 1 rounded tip
      const r = 0.012 + t * 0.088;
      // Cupped upward bowl fading into gentle recurved petal lip
      const liftY = Math.sin(t * Math.PI * 0.78) * 0.032;
      const halfW = Math.sin(Math.pow(t, 0.75) * Math.PI) * 0.034 + (1 - t) * 0.008;
      // Characteristic pinwheel overlap twist of Frangipani petals
      const twist = 0.28;

      if (t < 0.42) {
        tmpCol.copy(innerCol).lerp(midCol, t / 0.42);
      } else {
        tmpCol.copy(midCol).lerp(outerCol, (t - 0.42) / 0.58);
      }

      const offsets: Array<[number, number, number]> = [
        [-halfW, liftY + halfW * twist, 0.0],
        [0, liftY - 0.004, 0.5],
        [halfW, liftY - halfW * twist, 1.0],
      ];

      for (const [lx, ly, u] of offsets) {
        const wx = cosA * r - sinA * lx;
        const wz = sinA * r + cosA * lx;
        positions.push(wx, ly, wz);
        uvs.push(u, t);
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    for (let i = 0; i < segs; i++) {
      const r0 = vertBase + i * 3;
      const r1 = vertBase + (i + 1) * 3;
      indices.push(r0, r1, r0 + 1);
      indices.push(r0 + 1, r1, r1 + 1);
      indices.push(r0 + 1, r1 + 1, r0 + 2);
      indices.push(r0 + 2, r1 + 1, r1 + 2);
    }
    vertBase += (segs + 1) * 3;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedural papery crinkled Bougainvillea / Kembang Sepatu bloom cluster
 * in deep magenta-terracotta (#b83256) with tiny protruding golden stamen filaments.
 */
function buildBougainvilleaGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const deepCol = new THREE.Color("#942243");
  const petalCol = new THREE.Color("#b83256");
  const edgeCol = new THREE.Color("#d45072");
  const stamenCol = new THREE.Color("#f6c945");
  const tmpCol = new THREE.Color();

  const petals = 5;
  const segs = 4;
  let vertBase = 0;

  for (let p = 0; p < petals; p++) {
    const az = (p / petals) * Math.PI * 2 + 0.3;
    const cosA = Math.cos(az);
    const sinA = Math.sin(az);

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const r = 0.01 + t * 0.082;
      const crinkle = Math.sin(t * Math.PI * 3 + p * 1.7) * 0.006;
      const liftY = Math.sin(t * Math.PI * 0.85) * 0.036 + crinkle;
      const halfW = Math.sin(Math.pow(t, 0.65) * Math.PI) * 0.038 + 0.005;

      tmpCol
        .copy(deepCol)
        .lerp(t < 0.6 ? petalCol : edgeCol, Math.min(1, t * 1.25));

      const offsets: Array<[number, number, number]> = [
        [-halfW, liftY + 0.006, 0.0],
        [0, liftY - 0.005, 0.5],
        [halfW, liftY + 0.004, 1.0],
      ];

      for (const [lx, ly, u] of offsets) {
        const wx = cosA * r - sinA * lx;
        const wz = sinA * r + cosA * lx;
        positions.push(wx, ly, wz);
        uvs.push(u, t);
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    for (let i = 0; i < segs; i++) {
      const r0 = vertBase + i * 3;
      const r1 = vertBase + (i + 1) * 3;
      indices.push(r0, r1, r0 + 1);
      indices.push(r0 + 1, r1, r1 + 1);
      indices.push(r0 + 1, r1 + 1, r0 + 2);
      indices.push(r0 + 2, r1 + 1, r1 + 2);
    }
    vertBase += (segs + 1) * 3;
  }

  // Protruding central golden stamen column (3 tiny angled filaments)
  for (let s = 0; s < 3; s++) {
    const ang = (s / 3) * Math.PI * 2;
    const dx = Math.cos(ang) * 0.016;
    const dz = Math.sin(ang) * 0.016;
    positions.push(0, 0.005, 0, dx, 0.068, dz, dx * 0.4 + 0.006, 0.064, dz * 0.4);
    uvs.push(0.5, 0, 0.5, 1, 0.6, 1);
    colors.push(
      stamenCol.r,
      stamenCol.g,
      stamenCol.b,
      stamenCol.r,
      stamenCol.g,
      stamenCol.b,
      stamenCol.r,
      stamenCol.g,
      stamenCol.b
    );
    indices.push(vertBase, vertBase + 1, vertBase + 2);
    vertBase += 3;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Batched broad-leaf tropical planter greenery + multi-petal Kamboja & Bougainvillea blooms
 * rendered in 3 InstancedMesh draw calls total across the entire resort.
 */
export function TropicalBushCluster({
  clusters,
}: {
  clusters: BushClusterConfig[];
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const kambojaRef = useRef<THREE.InstancedMesh | null>(null);
  const bougRef = useRef<THREE.InstancedMesh | null>(null);
  const atmoRef = useRef(createAtmosphereState());

  const leafTextures = useMemo(
    () => (typeof document !== "undefined" ? getLeafTextures() : null),
    []
  );
  const petalBump = useMemo(
    () => (typeof document !== "undefined" ? getPetalBumpTexture() : null),
    []
  );

  const leafGeometry = useMemo(() => buildBroadTropicalLeafGeometry(), []);
  const kambojaGeo = useMemo(() => buildKambojaFlowerGeometry(), []);
  const bougGeo = useMemo(() => buildBougainvilleaGeometry(), []);

  const leafMaterial = useMemo(
    () =>
      createFoliageSSSMaterial({
        baseColor: "#ffffff",
        sssColor: "#9fc438",
        sssStrength: 0.46,
        windStrength: 0.48,
        roughness: 0.72,
        textures: leafTextures,
        bumpScale: 0.025,
      }),
    [leafTextures]
  );

  const { leafMatrices, leafColors, kambojaMatrices, bougMatrices } =
    useMemo(() => {
      const mats: THREE.Matrix4[] = [];
      const cols: THREE.Color[] = [];
      const kMats: THREE.Matrix4[] = [];
      const bMats: THREE.Matrix4[] = [];
      const dummy = new THREE.Object3D();

      // Subtle botanical tints multiplied cleanly over the 512x512 leaf venation texture
      const leafTints = [
        new THREE.Color("#f0f5e4"),
        new THREE.Color("#ffffff"),
        new THREE.Color("#dce8ce"),
        new THREE.Color("#e8f0d8"),
      ];

      clusters.forEach((cluster, cIdx) => {
        const [cx, cy, cz] = cluster.position;
        const count = cluster.leafCount ?? 18;
        const radius = cluster.radius ?? 0.42;
        const scale = cluster.scale ?? 1.0;
        const flowerType = cluster.flowerType ?? (cIdx % 2 === 0 ? "kamboja" : "bougainvillea");
        const rand = mulberry32((cluster.seed ?? 303) + cIdx * 613);

        for (let i = 0; i < count; i++) {
          const angle = i * 2.39996 + rand() * 0.35;
          const radial = Math.sqrt((i + 0.5) / count) * radius;
          const isOuter = i > count * 0.4;

          dummy.position.set(
            cx + Math.cos(angle) * radial,
            cy + (rand() - 0.3) * 0.05,
            cz + Math.sin(angle) * radial
          );

          const tiltOut = isOuter ? 0.32 + rand() * 0.38 : -0.06 + rand() * 0.28;
          dummy.rotation.set(tiltOut, angle, (rand() - 0.5) * 0.25);

          const s = (isOuter ? 0.92 + rand() * 0.32 : 0.72 + rand() * 0.28) * scale;
          dummy.scale.set(
            s * (0.9 + rand() * 0.2),
            s,
            s * (0.9 + rand() * 0.25)
          );
          dummy.updateMatrix();

          mats.push(dummy.matrix.clone());
          cols.push(leafTints[Math.floor(rand() * leafTints.length)]);
        }

        // Tuck 6-9 velvety multi-petal tropical blooms peeking naturally through the foliage canopy
        const flowerCount = 7;
        for (let f = 0; f < flowerCount; f++) {
          const ang = f * 2.39996 + rand() * 0.6;
          const r = (0.14 + rand() * (radius * 0.95));
          const fy = cy + (0.28 + rand() * 0.38) * scale;

          dummy.position.set(cx + Math.cos(ang) * r, fy, cz + Math.sin(ang) * r);
          dummy.rotation.set(
            0.25 + (rand() - 0.5) * 0.7,
            ang + rand(),
            (rand() - 0.5) * 0.6
          );
          const fs = (0.85 + rand() * 0.42) * scale;
          dummy.scale.set(fs, fs, fs);
          dummy.updateMatrix();

          const useKamboja =
            flowerType === "kamboja" || (flowerType === "mixed" && f % 2 === 0);
          if (useKamboja) {
            kMats.push(dummy.matrix.clone());
          } else {
            bMats.push(dummy.matrix.clone());
          }
        }
      });

      return {
        leafMatrices: mats,
        leafColors: cols,
        kambojaMatrices: kMats,
        bougMatrices: bMats,
      };
    }, [clusters]);

  useEffect(() => {
    if (meshRef.current) {
      leafMatrices.forEach((m, i) => {
        meshRef.current!.setMatrixAt(i, m);
        meshRef.current!.setColorAt(i, leafColors[i]);
      });
      meshRef.current.instanceMatrix.needsUpdate = true;
      if (meshRef.current.instanceColor) {
        meshRef.current.instanceColor.needsUpdate = true;
      }
    }
    if (kambojaRef.current) {
      kambojaMatrices.forEach((m, i) => kambojaRef.current!.setMatrixAt(i, m));
      kambojaRef.current.instanceMatrix.needsUpdate = true;
    }
    if (bougRef.current) {
      bougMatrices.forEach((m, i) => bougRef.current!.setMatrixAt(i, m));
      bougRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [leafMatrices, leafColors, kambojaMatrices, bougMatrices]);

  useEffect(() => {
    return () => {
      leafGeometry.dispose();
      kambojaGeo.dispose();
      bougGeo.dispose();
      leafMaterial.dispose();
    };
  }, [leafGeometry, kambojaGeo, bougGeo, leafMaterial]);

  // Transient 60 FPS wind & sunlit SSS update — ZERO React re-renders
  useFrame((state) => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    updateFoliageSSSUniforms(leafMaterial, state.clock.elapsedTime, atmo);
  });

  return (
    <group name="TropicalBushCluster">
      {/* Broad Tropical Leaves with 512x512 Venation + CSM Wind & SSS */}
      <instancedMesh
        ref={meshRef}
        args={[leafGeometry, leafMaterial, leafMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      />

      {/* Multi-Petal Kamboja / Frangipani Blooms (velvety matte sheen) */}
      {kambojaMatrices.length > 0 && (
        <instancedMesh
          ref={kambojaRef}
          args={[kambojaGeo, undefined, kambojaMatrices.length]}
          castShadow
          renderOrder={2}
        >
          <meshPhysicalMaterial
            vertexColors
            bumpMap={petalBump}
            bumpScale={0.012}
            roughness={0.85}
            metalness={0.0}
            sheen={0.6}
            sheenRoughness={0.7}
            sheenColor="#fff9e8"
            side={THREE.DoubleSide}
          />
        </instancedMesh>
      )}

      {/* Multi-Petal Bougainvillea / Kembang Sepatu Blooms (papery magenta-terracotta) */}
      {bougMatrices.length > 0 && (
        <instancedMesh
          ref={bougRef}
          args={[bougGeo, undefined, bougMatrices.length]}
          castShadow
          renderOrder={2}
        >
          <meshPhysicalMaterial
            vertexColors
            bumpMap={petalBump}
            bumpScale={0.015}
            roughness={0.85}
            metalness={0.0}
            sheen={0.6}
            sheenRoughness={0.7}
            sheenColor="#f2a5b8"
            side={THREE.DoubleSide}
          />
        </instancedMesh>
      )}
    </group>
  );
}

export function TropicalBush(props: BushClusterConfig) {
  const list = useMemo(
    () => [props],
    [
      props.position[0],
      props.position[1],
      props.position[2],
      props.radius,
      props.leafCount,
      props.scale,
      props.seed,
      props.flowerType,
    ]
  );
  return <TropicalBushCluster clusters={list} />;
}
