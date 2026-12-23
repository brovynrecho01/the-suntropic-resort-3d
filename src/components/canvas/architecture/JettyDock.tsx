"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CLUSTER_CLONES, VILLAS } from "@/config/villas.config";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import { sampleSeabedHeight } from "@/lib/bathymetry";
import { getConcreteTextures, getTeakTextures } from "@/lib/proceduralTextures";
import { useResortStore } from "@/store/useResortStore";
import {
  appendDeckPlankInstances,
  type DeckSegmentSpec,
  type PlankInstanceData,
} from "./primitives/TeakDeck";
import { BollardLightGroup } from "./primitives/BollardLight";
import { SunLoungerGroup, type SunLoungerPlacement } from "./primitives/SunLounger";
import { PalmGrove, type PalmInstanceConfig } from "../vegetation/PalmTree";
import {
  TropicalBushCluster,
  type BushClusterConfig,
} from "../vegetation/TropicalBush";

const DECK_Y = 1.15;

interface WalkwaySpan {
  from: [number, number];
  to: [number, number];
  width: number;
  bollardSpacing?: number;
  bollardBothSides?: boolean;
  endExtend?: number;
}

interface PlanterBoxSpec {
  center: [number, number, number];
  size: [number, number, number];
  rotationY?: number;
}

/**
 * Master Branching Overwater Boardwalk Network radiating from the North exit of the
 * Grand Central Pavilion ([0, 0, 5]) to all 3 Hero Suites & 7 Cloned Cluster Villas.
 * Every span is carefully routed through open turquoise water channels with zero villa collisions.
 */
const WALKWAY_SPANS: WalkwaySpan[] = [
  // 1. Grand Pavilion North Elliptical Arrival Promenade (world z = 7.0) -> Sweeping Diagonal Main Spine -> Central Plaza -> Hero 02
  {
    from: [-22.0, 6.8],
    to: [-9.5, 4.8],
    width: 3.4,
    bollardSpacing: 5.5,
    bollardBothSides: true,
    endExtend: 0.75,
  },
  {
    from: [-9.5, 4.8],
    to: [0, 1.8],
    width: 3.2,
    bollardSpacing: 5.2,
    bollardBothSides: true,
    endExtend: 0.65,
  },
  {
    from: [0, 1.8],
    to: [0, -10.5],
    width: 3.2,
    bollardSpacing: 5.2,
    bollardBothSides: true,
    endExtend: 0.5,
  },

  // 2. West Arterial Branch (curving gently north of Hero 01 out to West Lagoon cluster)
  {
    from: [0, -7.5],
    to: [-12.0, -8.5],
    width: 2.4,
    bollardSpacing: 6.0,
    bollardBothSides: true,
    endExtend: 0.65,
  },
  {
    from: [-12.0, -8.5],
    to: [-22.0, -13.8],
    width: 2.3,
    bollardSpacing: 5.8,
    bollardBothSides: true,
    endExtend: 0.65,
  },
  {
    from: [-22.0, -13.8],
    to: [-31.0, -15.6],
    width: 2.2,
    bollardSpacing: 5.8,
    bollardBothSides: true,
    endExtend: 0.65,
  },
  {
    from: [-31.0, -15.6],
    to: [-49.2, -18.2],
    width: 2.2,
    bollardSpacing: 6.0,
    bollardBothSides: true,
    endExtend: 0.65,
  },

  // West Feeder Piers (connecting cleanly into each West & Center-West villa deck edge)
  // Feeder -> Hero 01 Vila Dermaga Laguna ([-18, -4], east deck edge at x = -14.6)
  {
    from: [-12.0, -8.5],
    to: [-15.1, -4.2],
    width: 2.0,
    bollardSpacing: 5.5,
    bollardBothSides: false,
    endExtend: 0.55,
  },
  // Feeder -> Center-West Horizon Pool clone ([-16, -32], south deck edge at z = -28.2)
  {
    from: [-22.0, -13.8],
    to: [-17.5, -23.0],
    width: 2.1,
    bollardSpacing: 5.8,
    bollardBothSides: false,
    endExtend: 0.6,
  },
  {
    from: [-17.5, -23.0],
    to: [-16.0, -28.4],
    width: 2.1,
    bollardSpacing: 5.5,
    bollardBothSides: false,
    endExtend: 0.55,
  },
  // Feeder -> West Lagoon Clone 1 ([-36, -10])
  {
    from: [-31.0, -15.6],
    to: [-34.6, -12.0],
    width: 2.0,
    bollardSpacing: 5.5,
    bollardBothSides: false,
    endExtend: 0.6,
  },
  // Feeder -> West Lagoon Clone 3 ([-28, -24])
  {
    from: [-31.0, -15.6],
    to: [-28.2, -21.2],
    width: 2.0,
    bollardSpacing: 5.5,
    bollardBothSides: false,
    endExtend: 0.6,
  },

  // 3. East Arterial Branch (curving gently north of Hero 03 out to East Reef cluster)
  {
    from: [0, -7.5],
    to: [12.0, -9.0],
    width: 2.4,
    bollardSpacing: 6.0,
    bollardBothSides: true,
    endExtend: 0.65,
  },
  {
    from: [12.0, -9.0],
    to: [22.0, -15.0],
    width: 2.3,
    bollardSpacing: 5.8,
    bollardBothSides: true,
    endExtend: 0.65,
  },
  {
    from: [22.0, -15.0],
    to: [34.0, -18.0],
    width: 2.2,
    bollardSpacing: 5.8,
    bollardBothSides: true,
    endExtend: 0.65,
  },
  {
    from: [34.0, -18.0],
    to: [48.6, -23.4],
    width: 2.2,
    bollardSpacing: 6.0,
    bollardBothSides: true,
    endExtend: 0.65,
  },

  // East Feeder Piers (connecting cleanly into each East & Center-East villa deck edge)
  // Feeder -> Hero 03 Paviliun Karang ([20, -6], west deck edge at x = 15.7)
  {
    from: [12.0, -9.0],
    to: [16.3, -6.0],
    width: 2.0,
    bollardSpacing: 5.5,
    bollardBothSides: false,
    endExtend: 0.55,
  },
  // Feeder -> Center-East Horizon Pool clone ([16, -32], south deck edge at z = -28.2)
  {
    from: [22.0, -15.0],
    to: [18.0, -23.2],
    width: 2.1,
    bollardSpacing: 5.8,
    bollardBothSides: false,
    endExtend: 0.6,
  },
  {
    from: [18.0, -23.2],
    to: [16.0, -28.4],
    width: 2.1,
    bollardSpacing: 5.5,
    bollardBothSides: false,
    endExtend: 0.55,
  },
  // Feeder -> East Reef Clone 1 ([38, -14])
  {
    from: [34.0, -18.0],
    to: [36.5, -15.8],
    width: 2.0,
    bollardSpacing: 5.5,
    bollardBothSides: false,
    endExtend: 0.6,
  },
];

// Central Spine Arrival Node Deck + Junction Plazas (clean architectural pause nodes)
const NODE_SEGMENTS: DeckSegmentSpec[] = [
  // Grand Pavilion Threshold Plaza right north of steps (z: -0.2 -> +4.4)
  { center: [0, DECK_Y, 1.8], width: 6.4, depth: 4.4, plankAxis: "x" },
  // Central Spine Tri-Junction Node ([0, -7.5])
  { center: [0, DECK_Y, -7.5], width: 4.6, depth: 3.6, plankAxis: "x" },
];

// Helper to rotate a local villa offset (lx, lz) into world coordinates
function villaWorldOffset(
  pos: [number, number, number],
  rotY: number,
  lx: number,
  lz: number
): [number, number] {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return [pos[0] + lx * c + lz * s, pos[2] - lx * s + lz * c];
}

// Concrete planter boxes for the Arrival Node + 3 Hero Suites + Cluster Accent Planters
function buildPlanterBoxes(): PlanterBoxSpec[] {
  const boxes: PlanterBoxSpec[] = [
    // Arrival Plaza Node planters & bench
    { center: [-2.55, DECK_Y, 3.25], size: [1.3, 0.52, 1.3] },
    { center: [2.55, DECK_Y, 3.25], size: [1.3, 0.52, 1.3] },
    { center: [-2.55, DECK_Y, 0.25], size: [1.25, 0.55, 1.25] },
    { center: [2.65, DECK_Y, 0.8], size: [0.65, 0.36, 2.2] },

    // Hero 01 Lagoon Deck Villa ([-18, 0, -4])
    { center: [-20.6, DECK_Y, -1.9], size: [1.35, 0.55, 1.35] },

    // Hero 02 Horizon Pool Villa ([0, 0, -14])
    { center: [-3.85, DECK_Y, -10.95], size: [1.35, 0.55, 1.35] },
    { center: [3.85, DECK_Y, -10.95], size: [1.35, 0.55, 1.35] },

    // Hero 03 Coral Pavilion Villa ([20, 0, -6])
    { center: [16.45, DECK_Y, -3.05], size: [1.35, 0.55, 1.35] },
    { center: [23.5, DECK_Y, -3.05], size: [1.35, 0.55, 1.35] },
    { center: [23.5, DECK_Y, -8.95], size: [1.35, 0.55, 1.35] },
  ];

  // Add corner planters on each cloned cluster villa so every cluster has lush palm greenery
  for (const clone of CLUSTER_CLONES) {
    const lx = clone.tier === "coral-pavilion" ? 3.45 : -2.6;
    const lz = clone.tier === "horizon-pool" ? 3.0 : 2.15;
    const [wx, wz] = villaWorldOffset(clone.position, clone.rotationY, lx, lz);
    boxes.push({
      center: [wx, DECK_Y, wz],
      size: [1.3, 0.54, 1.3],
      rotationY: clone.rotationY,
    });
  }

  return boxes;
}

// Coastal coconut palms across the jetty plaza, Hero suites, and all cloned cluster villas (all batched into 1 PalmGrove!)
function buildResortPalms(): PalmInstanceConfig[] {
  const palms: PalmInstanceConfig[] = [
    // Arrival Plaza Hero Palm
    {
      position: [-2.55, DECK_Y + 0.48, 0.25],
      height: 6.3,
      lean: 1.5,
      leanAngle: 2.35,
      scale: 1.0,
      seed: 101,
    },
    // Hero 01 Lagoon Deck Villa
    {
      position: [-20.6, DECK_Y + 0.48, -1.9],
      height: 6.2,
      lean: 1.55,
      leanAngle: 2.55,
      scale: 0.98,
      seed: 202,
    },
    // Hero 02 Horizon Pool Villa (2 flanking palms)
    {
      position: [-3.85, DECK_Y + 0.48, -10.95],
      height: 6.6,
      lean: 1.45,
      leanAngle: 2.65,
      scale: 1.04,
      seed: 303,
    },
    {
      position: [3.85, DECK_Y + 0.48, -10.95],
      height: 5.9,
      lean: 1.35,
      leanAngle: 0.45,
      scale: 0.95,
      seed: 404,
    },
    // Hero 03 Coral Pavilion Villa (3 palms)
    {
      position: [16.45, DECK_Y + 0.48, -3.05],
      height: 6.4,
      lean: 1.45,
      leanAngle: 2.25,
      scale: 1.0,
      seed: 505,
    },
    {
      position: [23.5, DECK_Y + 0.48, -3.05],
      height: 7.4,
      lean: 1.7,
      leanAngle: 0.55,
      scale: 1.08,
      seed: 606,
    },
    {
      position: [23.5, DECK_Y + 0.48, -8.95],
      height: 6.0,
      lean: 1.4,
      leanAngle: -0.45,
      scale: 0.94,
      seed: 707,
    },
  ];

  // Add 1 signature coastal coconut palm per cloned cluster villa (total 14 batched jetty/villa palms in 1 PalmGrove!)
  CLUSTER_CLONES.forEach((clone, idx) => {
    const lx = clone.tier === "coral-pavilion" ? 3.45 : -2.6;
    const lz = clone.tier === "horizon-pool" ? 3.0 : 2.15;
    const [wx, wz] = villaWorldOffset(clone.position, clone.rotationY, lx, lz);
    palms.push({
      position: [wx, DECK_Y + 0.48, wz],
      height: 5.8 + (idx % 3) * 0.65,
      lean: 1.35 + (idx % 2) * 0.28,
      leanAngle: clone.wing === "east" ? 0.5 + idx * 0.3 : 2.4 - idx * 0.25,
      scale: 0.94 + (idx % 3) * 0.05,
      seed: 810 + idx * 37,
    });
  });

  return palms;
}

const ARRIVAL_LOUNGERS: SunLoungerPlacement[] = [
  { position: [1.55, DECK_Y, 2.0], rotationY: -Math.PI * 0.5 },
  { position: [1.55, DECK_Y, 0.85], rotationY: -Math.PI * 0.5 },
];

export function JettyDock() {
  const planksRef = useRef<THREE.InstancedMesh | null>(null);
  const stringersRef = useRef<THREE.InstancedMesh | null>(null);
  const pilingsRef = useRef<THREE.InstancedMesh | null>(null);
  const plantersRef = useRef<THREE.InstancedMesh | null>(null);
  const soilRef = useRef<THREE.InstancedMesh | null>(null);

  const junctionLightRef = useRef<THREE.PointLight | null>(null);
  const westLightRef = useRef<THREE.PointLight | null>(null);
  const eastLightRef = useRef<THREE.PointLight | null>(null);
  const atmoRef = useRef(createAtmosphereState());

  const teakTextures = useMemo(
    () => (typeof document !== "undefined" ? getTeakTextures() : null),
    []
  );
  const concreteTextures = useMemo(
    () => (typeof document !== "undefined" ? getConcreteTextures() : null),
    []
  );

  const {
    plankData,
    stringerMatrices,
    pilingMatrices,
    planterMatrices,
    soilMatrices,
    bollardPositions,
    resortPalms,
    resortBushes,
  } = useMemo(() => {
    const allSegments: DeckSegmentSpec[] = [...NODE_SEGMENTS];
    const pilingCoords: Array<[number, number]> = [];
    const bollards: Array<[number, number, number]> = [];

    // 1. Convert every branching walkway span into rotated DeckSegmentSpecs + pilings + rhythmic bollards
    for (const span of WALKWAY_SPANS) {
      const [x1, z1] = span.from;
      const [x2, z2] = span.to;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const rawLen = Math.hypot(dx, dz);
      if (rawLen < 0.1) continue;

      const ux = dx / rawLen;
      const uz = dz / rawLen;
      // Right-hand perpendicular vector
      const px = uz;
      const pz = -ux;

      const ext = span.endExtend ?? 0.5;
      const totalLen = rawLen + ext * 2;
      const rotY = Math.atan2(dx, dz);

      allSegments.push({
        center: [(x1 + x2) * 0.5, DECK_Y, (z1 + z2) * 0.5],
        width: span.width,
        depth: totalLen,
        rotationY: rotY,
        plankAxis: "x",
      });

      // Paired marine concrete pilings every ~3.8m along the span
      const pilingSteps = Math.max(2, Math.round(rawLen / 3.8));
      const halfOffset = span.width * 0.5 - 0.2;
      for (let i = 0; i <= pilingSteps; i++) {
        const t = i / pilingSteps;
        const bx = x1 + dx * t;
        const bz = z1 + dz * t;
        pilingCoords.push(
          [bx + px * halfOffset, bz + pz * halfOffset],
          [bx - px * halfOffset, bz - pz * halfOffset]
        );
      }

      // Rhythmic architectural deck bollards spaced every ~6m along walkways
      const bSpacing = span.bollardSpacing ?? 6.0;
      const bCount = Math.max(1, Math.floor(rawLen / bSpacing));
      const edgeOffset = span.width * 0.5 - 0.16;
      for (let i = 1; i <= bCount; i++) {
        const t = i / (bCount + 1);
        const bx = x1 + dx * t;
        const bz = z1 + dz * t;
        if (span.bollardBothSides) {
          bollards.push(
            [bx + px * edgeOffset, DECK_Y, bz + pz * edgeOffset],
            [bx - px * edgeOffset, DECK_Y, bz - pz * edgeOffset]
          );
        } else {
          const side = i % 2 === 0 ? 1 : -1;
          bollards.push([
            bx + px * edgeOffset * side,
            DECK_Y,
            bz + pz * edgeOffset * side,
          ]);
        }
      }
    }

    // 2. Add Grand Pavilion threshold stepping stairs (bridging Grand Pavilion [-22, 0.85, 9.0] up to Jetty y=1.15 cleanly)
    allSegments.push(
      { center: [-22.0, 0.95, 9.36], width: 4.2, depth: 0.44, plankAxis: "x" },
      { center: [-22.0, 1.05, 8.98], width: 4.2, depth: 0.44, plankAxis: "x" }
    );

    // 3. Add all 3 Hero Villa overwater platforms + pilings
    for (const villa of VILLAS) {
      const [vx, , vz] = villa.position;
      const [pw, pd] = villa.platformSize;
      allSegments.push({
        center: [vx, DECK_Y, vz],
        width: pw,
        depth: pd,
        rotationY: 0,
        plankAxis: "x",
      });

      const cols = pw > 8 ? [-0.46, -0.16, 0.16, 0.46] : [-0.45, 0, 0.45];
      const rows = [-0.45, 0, 0.45];
      for (const cx of cols) {
        for (const cz of rows) {
          pilingCoords.push([vx + cx * pw, vz + cz * pd]);
        }
      }
    }

    // 4. Add all 7 Cloned Cluster Villa overwater platforms (rotated cleanly!) + pilings
    for (const clone of CLUSTER_CLONES) {
      const [vx, , vz] = clone.position;
      const [pw, pd] = clone.platformSize;
      allSegments.push({
        center: [vx, DECK_Y, vz],
        width: pw,
        depth: pd,
        rotationY: clone.rotationY,
        plankAxis: "x",
      });

      const cols = [-0.44, 0, 0.44];
      const rows = [-0.44, 0, 0.44];
      for (const cx of cols) {
        for (const cz of rows) {
          const [px, pz] = villaWorldOffset(
            clone.position,
            clone.rotationY,
            cx * pw,
            cz * pd
          );
          pilingCoords.push([px, pz]);
        }
      }

      // Deck corner bollards on every cloned villa platform (warm Dusk/Night constellation)
      const [b1x, b1z] = villaWorldOffset(
        clone.position,
        clone.rotationY,
        pw * 0.45,
        pd * 0.44
      );
      const [b2x, b2z] = villaWorldOffset(
        clone.position,
        clone.rotationY,
        -pw * 0.45,
        pd * 0.44
      );
      bollards.push([b1x, DECK_Y, b1z], [b2x, DECK_Y, b2z]);
    }

    // Arrival plaza corner bollards & pilings (East bollard shifted cleanly south of JetSki Marina gangway)
    bollards.push(
      [-2.95, DECK_Y, 1.8],
      [2.95, DECK_Y, 3.45],
      [-2.1, DECK_Y, -7.5],
      [2.1, DECK_Y, -7.5]
    );
    for (const sx of [-2.85, 2.85]) {
      for (const sz of [-0.1, 1.8, 3.7]) {
        pilingCoords.push([sx, sz]);
      }
    }

    // Batch ALL weathered teak deck planks across the entire branching network + all 10 villa platforms
    const planks: PlankInstanceData = { matrices: [], colors: [] };
    for (const seg of allSegments) {
      appendDeckPlankInstances(seg, planks);
    }

    const segObj = new THREE.Object3D();
    const localObj = new THREE.Object3D();

    // Structural dark ironwood fascia beams & underside shadow aprons (respecting rotationY!)
    const sMats: THREE.Matrix4[] = [];
    for (const seg of allSegments) {
      const [cx, topY, cz] = seg.center;
      const rotY = seg.rotationY ?? 0;
      segObj.position.set(cx, topY, cz);
      segObj.rotation.set(0, rotY, 0);
      segObj.updateMatrix();
      const segMat = segObj.matrix;

      // Perimeter fascia beams along the two longer edges
      if (seg.depth >= seg.width) {
        for (const sx of [-1, 1]) {
          localObj.position.set(sx * (seg.width * 0.5 - 0.11), -0.13, 0);
          localObj.rotation.set(0, 0, 0);
          localObj.scale.set(0.14, 0.16, Math.max(0.2, seg.depth - 0.06));
          localObj.updateMatrix();
          sMats.push(segMat.clone().multiply(localObj.matrix));
        }
      } else {
        for (const sz of [-1, 1]) {
          localObj.position.set(0, -0.13, sz * (seg.depth * 0.5 - 0.11));
          localObj.rotation.set(0, 0, 0);
          localObj.scale.set(Math.max(0.2, seg.width - 0.06), 0.16, 0.14);
          localObj.updateMatrix();
          sMats.push(segMat.clone().multiply(localObj.matrix));
        }
      }

      // Underside structural apron preventing awkward light leaks between planks
      localObj.position.set(0, -0.11, 0);
      localObj.rotation.set(0, 0, 0);
      localObj.scale.set(
        Math.max(0.2, seg.width - 0.24),
        0.08,
        Math.max(0.2, seg.depth - 0.24)
      );
      localObj.updateMatrix();
      sMats.push(segMat.clone().multiply(localObj.matrix));
    }

    // Deduplicate nearby piling coordinates to keep instance counts crisp
    const pMats: THREE.Matrix4[] = [];
    const seenPilings = new Set<string>();
    const dummy = new THREE.Object3D();
    for (const [px, pz] of pilingCoords) {
      const key = `${Math.round(px * 1.4)}_${Math.round(pz * 1.4)}`;
      if (seenPilings.has(key)) continue;
      seenPilings.add(key);

      const seabedY = sampleSeabedHeight(px, pz) - 0.55;
      const topY = DECK_Y - 0.1;
      const h = Math.max(1.8, topY - seabedY);
      dummy.position.set(px, seabedY + h * 0.5, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      pMats.push(dummy.matrix.clone());
    }

    // Planter boxes & volcanic soil caps
    const boxes = buildPlanterBoxes();
    const plMats: THREE.Matrix4[] = [];
    const soMats: THREE.Matrix4[] = [];
    const bushes: BushClusterConfig[] = [];

    boxes.forEach((box, idx) => {
      const [bx, by, bz] = box.center;
      const [bw, bh, bd] = box.size;
      dummy.position.set(bx, by + bh * 0.5, bz);
      dummy.rotation.set(0, box.rotationY ?? 0, 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      plMats.push(dummy.matrix.clone());

      if (bw > 0.9 && bd > 0.9) {
        dummy.position.set(bx, by + bh - 0.02, bz);
        dummy.scale.set(bw - 0.16, 0.06, bd - 0.16);
        dummy.updateMatrix();
        soMats.push(dummy.matrix.clone());

        bushes.push({
          position: [bx, by + bh - 0.05, bz],
          radius: 0.42,
          leafCount: idx < 10 ? 16 : 12,
          scale: idx < 2 ? 1.02 : 0.88,
          seed: 15 + idx * 17,
        });
      }
    });

    return {
      plankData: planks,
      stringerMatrices: sMats,
      pilingMatrices: pMats,
      planterMatrices: plMats,
      soilMatrices: soMats,
      bollardPositions: bollards,
      resortPalms: buildResortPalms(),
      resortBushes: bushes,
    };
  }, []);

  useEffect(() => {
    if (planksRef.current) {
      plankData.matrices.forEach((m, i) => {
        planksRef.current!.setMatrixAt(i, m);
        planksRef.current!.setColorAt(i, plankData.colors[i]);
      });
      planksRef.current.instanceMatrix.needsUpdate = true;
      if (planksRef.current.instanceColor) {
        planksRef.current.instanceColor.needsUpdate = true;
      }
    }
    if (stringersRef.current) {
      stringerMatrices.forEach((m, i) =>
        stringersRef.current!.setMatrixAt(i, m)
      );
      stringersRef.current.instanceMatrix.needsUpdate = true;
    }
    if (pilingsRef.current) {
      pilingMatrices.forEach((m, i) => pilingsRef.current!.setMatrixAt(i, m));
      pilingsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (plantersRef.current) {
      planterMatrices.forEach((m, i) => plantersRef.current!.setMatrixAt(i, m));
      plantersRef.current.instanceMatrix.needsUpdate = true;
    }
    if (soilRef.current) {
      soilMatrices.forEach((m, i) => soilRef.current!.setMatrixAt(i, m));
      soilRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [
    plankData,
    stringerMatrices,
    pilingMatrices,
    planterMatrices,
    soilMatrices,
  ]);

  // Transient warm Dusk/Night pier junction glow (ZERO React re-renders)
  useFrame(() => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    const warmGlow = atmo.bollardIntensity * 14.0;
    if (junctionLightRef.current) junctionLightRef.current.intensity = warmGlow;
    if (westLightRef.current) westLightRef.current.intensity = warmGlow * 0.75;
    if (eastLightRef.current) eastLightRef.current.intensity = warmGlow * 0.75;
  });

  return (
    <group name="JettyDock">
      {/* Batched weathered teak deck planks across entire branching network & all 10 villa pads */}
      <instancedMesh
        ref={planksRef}
        args={[undefined, undefined, plankData.matrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={teakTextures?.map ?? null}
          roughnessMap={teakTextures?.roughnessMap ?? null}
          bumpMap={teakTextures?.bumpMap ?? null}
          bumpScale={0.018}
          roughness={0.82}
          metalness={0.02}
        />
      </instancedMesh>

      {/* Dark ironwood structural stringers & fascia beams */}
      <instancedMesh
        ref={stringersRef}
        args={[undefined, undefined, stringerMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#3c2d21" roughness={0.88} metalness={0.04} />
      </instancedMesh>

      {/* Marine concrete support pilings anchored into the coral seabed */}
      <instancedMesh
        ref={pilingsRef}
        args={[undefined, undefined, pilingMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <cylinderGeometry args={[0.145, 0.165, 1, 10]} />
        <meshStandardMaterial
          map={concreteTextures?.map ?? null}
          roughnessMap={concreteTextures?.roughnessMap ?? null}
          color="#8f867b"
          roughness={0.9}
          metalness={0.02}
        />
      </instancedMesh>

      {/* Brutalist board-formed concrete planter boxes & arrival bench */}
      <instancedMesh
        ref={plantersRef}
        args={[undefined, undefined, planterMatrices.length]}
        castShadow
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={concreteTextures?.map ?? null}
          roughnessMap={concreteTextures?.roughnessMap ?? null}
          bumpMap={concreteTextures?.bumpMap ?? null}
          bumpScale={0.022}
          color="#ddd7cc"
          roughness={0.88}
          metalness={0.02}
        />
      </instancedMesh>

      {/* Dark volcanic planter soil beds */}
      <instancedMesh
        ref={soilRef}
        args={[undefined, undefined, soilMatrices.length]}
        receiveShadow
        renderOrder={2}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#2a221c" roughness={0.98} metalness={0.0} />
      </instancedMesh>

      {/* Continuous constellation of warm Dusk/Night architectural deck bollards */}
      <BollardLightGroup positions={bollardPositions} />

      {/* Arrival plaza sun loungers */}
      <SunLoungerGroup placements={ARRIVAL_LOUNGERS} />

      {/* All 14 sculpted coastal coconut palms across arrival plaza, Hero villas & cluster clones (batched!) */}
      <PalmGrove palms={resortPalms} />

      {/* All broad-leaf tropical planter bushes & Kamboja/Bougainvillea blooms (batched!) */}
      <TropicalBushCluster clusters={resortBushes} />

      {/* Localized warm Dusk/Night junction point lights */}
      <pointLight
        ref={junctionLightRef}
        position={[0, DECK_Y + 1.8, -7.5]}
        color="#ffbe73"
        intensity={0}
        distance={20}
        decay={2}
      />
      <pointLight
        ref={westLightRef}
        position={[-22, DECK_Y + 1.6, -13.8]}
        color="#ffbe73"
        intensity={0}
        distance={18}
        decay={2}
      />
      <pointLight
        ref={eastLightRef}
        position={[22, DECK_Y + 1.6, -15.0]}
        color="#ffbe73"
        intensity={0}
        distance={18}
        decay={2}
      />
    </group>
  );
}
