"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import { getLeafTextures, getPalmBarkTextures } from "@/lib/proceduralTextures";
import {
  createFoliageSSSMaterial,
  updateFoliageSSSUniforms,
} from "@/shaders/foliageSSS";
import { useResortStore } from "@/store/useResortStore";

export interface PalmInstanceConfig {
  position: [number, number, number];
  height?: number;
  lean?: number;
  leanAngle?: number;
  scale?: number;
  seed?: number;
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

function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vertOffset = 0;
  let idxOffset = 0;

  for (const g of geos) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const vCount = pos.count;

    positions.set(pos.array as Float32Array, vertOffset * 3);
    if (norm) normals.set(norm.array as Float32Array, vertOffset * 3);
    if (uv) uvs.set(uv.array as Float32Array, vertOffset * 2);

    if (g.index) {
      const srcIdx = g.index.array;
      for (let i = 0; i < srcIdx.length; i++) {
        indices[idxOffset + i] = srcIdx[i] + vertOffset;
      }
      idxOffset += srcIdx.length;
    } else {
      for (let i = 0; i < vCount; i++) {
        indices[idxOffset + i] = vertOffset + i;
      }
      idxOffset += vCount;
    }

    vertOffset += vCount;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds a tapered curved tube along a CatmullRomCurve3 with optional organic angular
 * bark displacement so coconut palm silhouettes show real fibrous annular scar steps.
 */
function buildTaperedCurveTube(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  radiusFn: (t: number, theta: number) => number,
  uvVScale = 1
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const vertsPerRing = radialSegments + 1;
  const vertCount = (tubularSegments + 1) * vertsPerRing;

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const nVec = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const radius = radiusFn(t, theta);

      nVec
        .set(
          cosT * N.x + sinT * B.x,
          cosT * N.y + sinT * B.y,
          cosT * N.z + sinT * B.z
        )
        .normalize();

      const vIdx = i * vertsPerRing + j;
      positions[vIdx * 3] = pt.x + radius * nVec.x;
      positions[vIdx * 3 + 1] = pt.y + radius * nVec.y;
      positions[vIdx * 3 + 2] = pt.z + radius * nVec.z;

      normals[vIdx * 3] = nVec.x;
      normals[vIdx * 3 + 1] = nVec.y;
      normals[vIdx * 3 + 2] = nVec.z;

      uvs[vIdx * 2] = u;
      uvs[vIdx * 2 + 1] = t * uvVScale;
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * vertsPerRing + j;
      const b = (i + 1) * vertsPerRing + j;
      const c = (i + 1) * vertsPerRing + (j + 1);
      const d = i * vertsPerRing + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds one close-up sculpted V-folded, gently drooping lance-shaped coconut leaflet (pinna).
 * Pronounced longitudinal V-fold splits sunlight naturally across left/right halves of each blade.
 */
function buildLeafletGeometry(): THREE.BufferGeometry {
  const segs = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t;
    // Graceful gravity droop along the blade
    const droopY = -Math.pow(t, 2.1) * 0.27 + Math.sin(t * Math.PI) * 0.032;
    // Lanceolate width taper (narrow petiole -> full mid-blade -> tapered point)
    const halfW = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.048;
    // Distinct botanical V-fold central ridge so left/right halves catch sunlight at different angles
    const ridgeY = halfW * 0.56;

    positions.push(-halfW, droopY, z);
    uvs.push(0.0, t);

    positions.push(0.0, droopY + ridgeY, z);
    uvs.push(0.5, t);

    positions.push(halfW, droopY, z);
    uvs.push(1.0, t);
  }

  for (let i = 0; i < segs; i++) {
    const row0 = i * 3;
    const row1 = (i + 1) * 3;
    indices.push(row0, row1, row0 + 1);
    indices.push(row0 + 1, row1, row1 + 1);
    indices.push(row0 + 1, row1 + 1, row0 + 2);
    indices.push(row0 + 2, row1 + 1, row1 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a realistic fibrous crownshaft & dried coconut husk collar tucked right beneath the frond base.
 */
function buildCrownHuskGeometry(
  crown: THREE.Vector3,
  scaleFactor: number
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(
    0.19 * scaleFactor,
    0.125 * scaleFactor,
    0.58 * scaleFactor,
    10,
    4,
    false
  );
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    // Subtle shredded fibrous skirt ridges around the crown collar
    const flare = 1.0 + Math.sin(ang * 5.0 + y * 9.0) * 0.14;
    pos.setXYZ(i, crown.x + x * flare, crown.y - 0.16 * scaleFactor + y, crown.z + z * flare);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Batched procedural Coconut Palm Grove (5 draw calls total for ALL palms in the resort):
 * 1) Merged flared curved trunks with 1024x1024 fibrous ring-scar PBR bark
 * 2) Merged fibrous crownshaft/husk collars
 * 3) Merged arching frond midribs (rachises)
 * 4) InstancedMesh of coconuts
 * 5) InstancedMesh of curved V-fold leaflets with 512x512 venation PBR + CSM Wind & SSS
 */
export function PalmGrove({ palms }: { palms: PalmInstanceConfig[] }) {
  const coconutsRef = useRef<THREE.InstancedMesh | null>(null);
  const leafletsRef = useRef<THREE.InstancedMesh | null>(null);
  const atmoRef = useRef(createAtmosphereState());

  const barkTextures = useMemo(
    () => (typeof document !== "undefined" ? getPalmBarkTextures() : null),
    []
  );
  const leafTextures = useMemo(
    () => (typeof document !== "undefined" ? getLeafTextures() : null),
    []
  );

  const leafletMaterial = useMemo(
    () =>
      createFoliageSSSMaterial({
        baseColor: "#ffffff",
        sssColor: "#a8c93a",
        sssStrength: 0.52,
        windStrength: 1.0,
        roughness: 0.74,
        textures: leafTextures,
        bumpScale: 0.025,
      }),
    [leafTextures]
  );

  const {
    trunksGeometry,
    husksGeometry,
    rachisesGeometry,
    leafletGeometry,
    coconutGeometry,
    leafletMatrices,
    leafletColors,
    coconutMatrices,
    coconutColors,
  } = useMemo(() => {
    const trunkGeos: THREE.BufferGeometry[] = [];
    const huskGeos: THREE.BufferGeometry[] = [];
    const rachisGeos: THREE.BufferGeometry[] = [];
    const lMats: THREE.Matrix4[] = [];
    const lCols: THREE.Color[] = [];
    const cMats: THREE.Matrix4[] = [];
    const cCols: THREE.Color[] = [];

    const dummy = new THREE.Object3D();
    const upVec = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const sideVec = new THREE.Vector3();
    const frondUp = new THREE.Vector3();
    const pt = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const matBasis = new THREE.Matrix4();

    // Subtle botanical variation tints multiplied over the 512x512 leaf chlorophyll map
    const leafTints = [
      new THREE.Color("#ffffff"),
      new THREE.Color("#f0f4e2"),
      new THREE.Color("#e4ecd6"),
      new THREE.Color("#faf5df"),
    ];
    const coconutPalette = [
      new THREE.Color("#5a6c2e"),
      new THREE.Color("#735a34"),
      new THREE.Color("#4e6129"),
    ];

    palms.forEach((palm, pIdx) => {
      const [px, py, pz] = palm.position;
      const height = (palm.height ?? 6.2) * (palm.scale ?? 1.0);
      const lean = (palm.lean ?? 1.35) * (palm.scale ?? 1.0);
      const leanAngle = palm.leanAngle ?? pIdx * 1.9 + 0.4;
      const rand = mulberry32((palm.seed ?? 101) + pIdx * 977);

      const dirX = Math.cos(leanAngle);
      const dirZ = Math.sin(leanAngle);
      const perpX = -dirZ;
      const perpZ = dirX;
      const swayOffset = (rand() - 0.5) * 0.45;

      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(px, py, pz),
        new THREE.Vector3(
          px + dirX * lean * 0.36 + perpX * swayOffset * 0.4,
          py + height * 0.34,
          pz + dirZ * lean * 0.36 + perpZ * swayOffset * 0.4
        ),
        new THREE.Vector3(
          px + dirX * lean * 0.88 + perpX * swayOffset,
          py + height * 0.72,
          pz + dirZ * lean * 0.88 + perpZ * swayOffset
        ),
        new THREE.Vector3(
          px + dirX * lean * 1.06 + perpX * swayOffset * 0.7,
          py + height,
          pz + dirZ * lean * 1.06 + perpZ * swayOffset * 0.7
        ),
      ]);

      const scaleFactor = palm.scale ?? 1.0;
      const trunkGeo = buildTaperedCurveTube(
        trunkCurve,
        24,
        12,
        (t, theta) => {
          // Flared root collar (baseRadius ~0.32 -> tapering smoothly to ~0.11 at crown)
          const rootFlare = Math.pow(1 - t, 4.6) * 0.14;
          const baseRadius = (0.18 * (1 - t * 0.39) + rootFlare) * scaleFactor;
          // Uneven organic annular leaf-scar bulge (wider near base, tighter near crown)
          const ringFreq = 18.0 * t + 10.5 * t * t;
          const ringStep =
            Math.sin((ringFreq + Math.sin(theta * 2) * 0.2) * Math.PI * 2) *
            0.011 *
            scaleFactor;
          const barkIrregularity =
            Math.sin(theta * 3 + t * 14) * 0.006 * scaleFactor;
          return baseRadius + ringStep + barkIrregularity;
        },
        1.0
      );
      trunkGeos.push(trunkGeo);

      const crown = trunkCurve.getPointAt(1.0);
      huskGeos.push(buildCrownHuskGeometry(crown, scaleFactor));

      // 5 coconuts clustered beneath the fibrous crownshaft
      const coconutCount = 5;
      for (let c = 0; c < coconutCount; c++) {
        const ang = (c / coconutCount) * Math.PI * 2 + rand() * 0.5;
        const r = (0.17 + rand() * 0.06) * scaleFactor;
        dummy.position.set(
          crown.x + Math.cos(ang) * r,
          crown.y - (0.16 + rand() * 0.12) * scaleFactor,
          crown.z + Math.sin(ang) * r
        );
        dummy.rotation.set(rand() * 0.6, ang, rand() * 0.6);
        const cs = (0.92 + rand() * 0.22) * scaleFactor;
        dummy.scale.set(cs * 0.86, cs * 1.16, cs * 0.86);
        dummy.updateMatrix();
        cMats.push(dummy.matrix.clone());
        cCols.push(coconutPalette[Math.floor(rand() * coconutPalette.length)]);
      }

      // 3 botanical frond whorls (13 arching fronds per palm)
      const tiers = [
        { count: 5, lift: 0.32, droop: -1.18, len: 2.9, phase: 0.0 },
        { count: 5, lift: 0.94, droop: -0.58, len: 2.68, phase: 0.62 },
        { count: 3, lift: 1.5, droop: 0.14, len: 2.18, phase: 1.25 },
      ];

      for (const tier of tiers) {
        for (let f = 0; f < tier.count; f++) {
          const az =
            (f / tier.count) * Math.PI * 2 +
            tier.phase +
            (rand() - 0.5) * 0.38;
          const fLen = tier.len * (0.92 + rand() * 0.16) * scaleFactor;
          const fx = Math.cos(az);
          const fz = Math.sin(az);

          const p0 = new THREE.Vector3(crown.x, crown.y - 0.03, crown.z);
          const p1 = new THREE.Vector3(
            crown.x + fx * fLen * 0.32,
            crown.y + tier.lift * 0.72 * scaleFactor,
            crown.z + fz * fLen * 0.32
          );
          const p2 = new THREE.Vector3(
            crown.x + fx * fLen * 0.72,
            crown.y + (tier.lift * 0.68 + tier.droop * 0.36) * scaleFactor,
            crown.z + fz * fLen * 0.72
          );
          const p3 = new THREE.Vector3(
            crown.x + fx * fLen,
            crown.y + (tier.lift * 0.2 + tier.droop) * scaleFactor,
            crown.z + fz * fLen
          );

          const frondCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
          const rachisGeo = buildTaperedCurveTube(
            frondCurve,
            8,
            4,
            (t) => 0.032 * (1 - t * 0.82) * scaleFactor,
            1
          );
          rachisGeos.push(rachisGeo);

          // 15 pairs (30 curved V-fold leaflets) per frond
          const pairs = 15;
          for (let i = 1; i <= pairs; i++) {
            const t = 0.12 + (i / (pairs + 0.5)) * 0.86;
            frondCurve.getPointAt(t, pt);
            frondCurve.getTangentAt(t, tangent).normalize();

            sideVec.crossVectors(tangent, upVec);
            if (sideVec.lengthSq() < 0.0001) {
              sideVec.set(1, 0, 0);
            } else {
              sideVec.normalize();
            }
            frondUp.crossVectors(sideVec, tangent).normalize();

            const env = Math.sin(Math.pow((t - 0.08) / 0.94, 0.75) * Math.PI);
            const bladeLen =
              (0.35 + env * 0.68) * scaleFactor * (0.92 + rand() * 0.16);
            const bladeWidth = (0.88 + env * 0.32) * scaleFactor;

            for (const sideSign of [-1, 1]) {
              const sweepForward = 0.42 + t * 0.25;
              const dihedralUp = 0.24 - t * 0.18 + (rand() - 0.5) * 0.08;

              lookTarget
                .copy(sideVec)
                .multiplyScalar(sideSign * 0.88)
                .addScaledVector(tangent, sweepForward)
                .addScaledVector(frondUp, dihedralUp)
                .normalize();

              const rightAxis = new THREE.Vector3()
                .crossVectors(frondUp, lookTarget)
                .normalize();
              const localUp = new THREE.Vector3()
                .crossVectors(lookTarget, rightAxis)
                .normalize();

              matBasis.makeBasis(rightAxis, localUp, lookTarget);
              dummy.position.copy(pt);
              dummy.quaternion.setFromRotationMatrix(matBasis);
              dummy.scale.set(bladeWidth, bladeWidth, bladeLen);
              dummy.updateMatrix();

              lMats.push(dummy.matrix.clone());
              lCols.push(leafTints[Math.floor(rand() * leafTints.length)]);
            }
          }
        }
      }
    });

    return {
      trunksGeometry: mergeGeometries(trunkGeos),
      husksGeometry: mergeGeometries(huskGeos),
      rachisesGeometry: mergeGeometries(rachisGeos),
      leafletGeometry: buildLeafletGeometry(),
      coconutGeometry: new THREE.IcosahedronGeometry(0.115, 1),
      leafletMatrices: lMats,
      leafletColors: lCols,
      coconutMatrices: cMats,
      coconutColors: cCols,
    };
  }, [palms]);

  useEffect(() => {
    if (leafletsRef.current) {
      leafletMatrices.forEach((m, i) => {
        leafletsRef.current!.setMatrixAt(i, m);
        leafletsRef.current!.setColorAt(i, leafletColors[i]);
      });
      leafletsRef.current.instanceMatrix.needsUpdate = true;
      if (leafletsRef.current.instanceColor) {
        leafletsRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (coconutsRef.current) {
      coconutMatrices.forEach((m, i) => {
        coconutsRef.current!.setMatrixAt(i, m);
        coconutsRef.current!.setColorAt(i, coconutColors[i]);
      });
      coconutsRef.current.instanceMatrix.needsUpdate = true;
      if (coconutsRef.current.instanceColor) {
        coconutsRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [leafletMatrices, leafletColors, coconutMatrices, coconutColors]);

  useEffect(() => {
    return () => {
      trunksGeometry.dispose();
      husksGeometry.dispose();
      rachisesGeometry.dispose();
      leafletGeometry.dispose();
      coconutGeometry.dispose();
      leafletMaterial.dispose();
    };
  }, [
    trunksGeometry,
    husksGeometry,
    rachisesGeometry,
    leafletGeometry,
    coconutGeometry,
    leafletMaterial,
  ]);

  // Transient 60 FPS wind & SSS sun tracking — ZERO React re-renders
  useFrame((state) => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    updateFoliageSSSUniforms(leafletMaterial, state.clock.elapsedTime, atmo);
  });

  return (
    <group name="PalmGrove">
      {/* Draw Call 1: All flared curved ringed palm trunks (1024x1024 tactile dry-bark PBR) */}
      <mesh geometry={trunksGeometry} castShadow receiveShadow renderOrder={2}>
        <meshStandardMaterial
          map={barkTextures?.map ?? null}
          roughnessMap={barkTextures?.roughnessMap ?? null}
          bumpMap={barkTextures?.bumpMap ?? null}
          bumpScale={0.065}
          color="#ffffff"
          roughness={0.94}
          metalness={0.0}
        />
      </mesh>

      {/* Draw Call 2: Fibrous coconut husk crownshaft skirts */}
      <mesh geometry={husksGeometry} castShadow receiveShadow renderOrder={2}>
        <meshStandardMaterial
          map={barkTextures?.map ?? null}
          bumpMap={barkTextures?.bumpMap ?? null}
          bumpScale={0.05}
          color="#786048"
          roughness={0.96}
          metalness={0.0}
        />
      </mesh>

      {/* Draw Call 3: All arching frond midribs */}
      <mesh geometry={rachisesGeometry} castShadow receiveShadow renderOrder={2}>
        <meshStandardMaterial
          color="#4d6d2c"
          roughness={0.78}
          metalness={0.0}
        />
      </mesh>

      {/* Draw Call 4: All hanging coconut clusters */}
      <instancedMesh
        ref={coconutsRef}
        args={[coconutGeometry, undefined, coconutMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <meshStandardMaterial roughness={0.68} metalness={0.02} />
      </instancedMesh>

      {/* Draw Call 5: All curved V-fold leaflets with 512x512 leaf venation + CSM Wind & SSS */}
      <instancedMesh
        ref={leafletsRef}
        args={[leafletGeometry, leafletMaterial, leafletMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      />
    </group>
  );
}

export function PalmTree(props: PalmInstanceConfig) {
  const list = useMemo(
    () => [props],
    [
      props.position[0],
      props.position[1],
      props.position[2],
      props.height,
      props.lean,
      props.leanAngle,
      props.scale,
      props.seed,
    ]
  );
  return <PalmGrove palms={list} />;
}
