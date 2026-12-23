"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { createAtmosphereState, sampleAtmosphere } from "@/lib/atmosphere";
import { sampleSeabedHeight } from "@/lib/bathymetry";
import { getConcreteTextures, getTeakTextures } from "@/lib/proceduralTextures";
import { useResortStore } from "@/store/useResortStore";
import { BollardLightGroup } from "./primitives/BollardLight";

const JETTY_Y = 1.15;
const PONTOON_Y = 0.28;

interface JetSkiPlacement {
  id: string;
  position: [number, number, number];
  rotationY: number;
  primaryColor: string;
  accentColor: string;
  seed: number;
  bobAmp: number;
  rollAmp: number;
  /** World-space mooring cleat target for sagging catenary bow line */
  cleatPos: [number, number, number];
}

const JET_SKIS: JetSkiPlacement[] = [
  // Unit 1: Pearl White + Deep Navy (Bay 1 — nose-in toward West pontoon cleat, buoyant water-moored)
  {
    id: "jetski-1",
    position: [12.05, 0.05, 0.2],
    rotationY: -Math.PI * 0.5 + 0.04,
    primaryColor: "#f2f0ea",
    accentColor: "#142642",
    seed: 0.4,
    bobAmp: 0.032,
    rollAmp: 0.022,
    cleatPos: [10.15, PONTOON_Y + 0.05, 0.2],
  },
  // Unit 2: Sunburst Ochre/Gold + Matte Black (Bay 2 — cradled nose-in on roller ramp, gentle micro-rock)
  {
    id: "jetski-2",
    position: [11.95, 0.14, 2.55],
    rotationY: -Math.PI * 0.5 - 0.02,
    primaryColor: "#d49428",
    accentColor: "#181c22",
    seed: 1.7,
    bobAmp: 0.012,
    rollAmp: 0.008,
    cleatPos: [10.15, PONTOON_Y + 0.05, 2.55],
  },
  // Unit 3: Teal-Slate + Pearl White (Bay 3 — nose-in buoyant water-moored)
  {
    id: "jetski-3",
    position: [12.08, 0.05, 4.9],
    rotationY: -Math.PI * 0.5 + 0.05,
    primaryColor: "#236e73",
    accentColor: "#f0eee8",
    seed: 3.1,
    bobAmp: 0.035,
    rollAmp: 0.025,
    cleatPos: [10.15, PONTOON_Y + 0.05, 4.9],
  },
  // Unit 4: Pearl White + Coral-Terracotta (Water-moored nose-in along South marina edge)
  {
    id: "jetski-4",
    position: [11.15, 0.03, 10.15],
    rotationY: -2.52,
    primaryColor: "#f2f0ea",
    accentColor: "#b84434",
    seed: 4.6,
    bobAmp: 0.038,
    rollAmp: 0.028,
    cleatPos: [9.85, PONTOON_Y + 0.05, 8.35],
  },
];

const CRADLE_Z_CENTERS = [0.2, 2.55, 4.9, 7.25];

const MARINA_BOLLARDS: Array<[number, number, number]> = [
  [8.05, PONTOON_Y, -0.45],
  [8.05, PONTOON_Y, 8.05],
];

/**
 * Builds a sleek, lofted hydrodynamic Personal Watercraft (Jet Ski) lower V-hull geometry
 * (length 3.2m along Z: stern -1.6 -> sharp pointed V-bow +1.6; width ~1.18m).
 * Strictly clamped against NaN so bounding spheres & normals are always valid.
 */
function buildJetSkiLowerHullGeo(): THREE.BufferGeometry {
  const stations = 18;
  const halfLen = 1.62;
  const maxHalfBeam = 0.59;

  // Profile stations from stern (u=0) to sharp bow tip (u=1)
  // 5 cross-section points from port gunwale -> port chine -> keel -> starboard chine -> starboard gunwale
  const ringCols = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= stations; i++) {
    const u = i / stations; // 0 = stern, 1 = bow tip
    const z = -halfLen + u * (halfLen * 2);

    // Taper smoothly to a razor-sharp V bow while staying wide at stern swim platform
    const bowTaper = u < 0.45 ? 1.0 - (0.45 - u) * 0.12 : Math.pow(Math.max(0, 1.0 - (u - 0.45) / 0.55), 0.72);
    const halfW = Math.max(0.012, maxHalfBeam * bowTaper);

    // Keel lifts sharply toward the pointed bow
    const keelY = -0.14 + Math.pow(Math.max(0, u - 0.52) / 0.48, 1.85) * 0.36;
    const chineY = 0.04 + Math.pow(Math.max(0, u - 0.55) / 0.45, 1.6) * 0.24;
    const gunwaleY = 0.24 + Math.pow(Math.max(0, u - 0.5) / 0.5, 1.5) * 0.14;

    const ring: Array<[number, number]> = [
      [-halfW, gunwaleY],
      [-halfW * 0.76, chineY],
      [0, keelY],
      [halfW * 0.76, chineY],
      [halfW, gunwaleY],
    ];

    for (let j = 0; j < ringCols; j++) {
      positions.push(ring[j][0], ring[j][1], z);
      uvs.push(j / (ringCols - 1), u);
    }
  }

  for (let i = 0; i < stations; i++) {
    for (let j = 0; j < ringCols - 1; j++) {
      const a = i * ringCols + j;
      const b = a + 1;
      const c = a + ringCols;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Cap flat transom stern cleanly
  const sternCenterIdx = positions.length / 3;
  positions.push(0, 0.08, -halfLen);
  uvs.push(0.5, 0);
  for (let j = 0; j < ringCols - 1; j++) {
    indices.push(sternCenterIdx, j + 1, j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds the sleek sculpted fiberglass upper cowl & aerodynamic foredeck shell.
 */
function buildJetSkiUpperCowlGeo(): THREE.BufferGeometry {
  const stations = 16;
  const halfLen = 1.58;
  const maxHalfBeam = 0.57;
  const ringCols = 7;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= stations; i++) {
    const u = i / stations;
    const z = -halfLen + u * (halfLen * 2);

    const bowTaper =
      u < 0.45
        ? 1.0 - (0.45 - u) * 0.1
        : Math.pow(Math.max(0, 1.0 - (u - 0.45) / 0.55), 0.74);
    const halfW = Math.max(0.015, maxHalfBeam * bowTaper);

    const edgeY = 0.24 + Math.pow(Math.max(0, u - 0.5) / 0.5, 1.5) * 0.14;
    // Sculpted aerodynamic hood hump peaking around steering console (u ≈ 0.65), dipping at stern swim deck
    const hoodPeak =
      Math.exp(-Math.pow((u - 0.64) * 3.8, 2)) * 0.34 +
      Math.exp(-Math.pow((u - 0.35) * 3.0, 2)) * 0.12;
    const centerY = edgeY + 0.05 + hoodPeak;
    const shoulderY = edgeY + 0.04 + hoodPeak * 0.52;

    const ring: Array<[number, number]> = [
      [-halfW, edgeY],
      [-halfW * 0.82, shoulderY],
      [-halfW * 0.38, centerY - 0.02],
      [0, centerY],
      [halfW * 0.38, centerY - 0.02],
      [halfW * 0.82, shoulderY],
      [halfW, edgeY],
    ];

    for (let j = 0; j < ringCols; j++) {
      positions.push(ring[j][0], ring[j][1], z);
      uvs.push(j / (ringCols - 1), u);
    }
  }

  for (let i = 0; i < stations; i++) {
    for (let j = 0; j < ringCols - 1; j++) {
      const a = i * ringCols + j;
      const b = a + 1;
      const c = a + ringCols;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Sculpted stepped 2-seater matte marine-vinyl rider saddle */
function buildJetSkiSeatGeo(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(0.42, 0.22, 1.38, 10, 6, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / 0.21;
    const nz = z / 0.69; // -1 rear -> +1 front

    // Narrower ergonomic waist near rider knees, wider bolstered passenger rear
    const widthTaper = 0.78 + (1 - (nz + 1) * 0.5) * 0.28;
    // Stepped dual-tier sport bolster contour
    const stepLift = nz < -0.1 ? 0.045 * Math.cos((nz + 0.55) * Math.PI * 0.8) : 0;
    const bolsterDome = Math.cos(nx * Math.PI * 0.48) * 0.055;
    const frontDrop = nz > 0.65 ? Math.pow((nz - 0.65) / 0.35, 2) * 0.06 : 0;

    pos.setXYZ(
      i,
      x * widthTaper,
      y + (y > 0 ? bolsterDome + stepLift - frontDrop : 0),
      z
    );
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

interface SharedJetSkiGeos {
  lowerHull: THREE.BufferGeometry;
  upperCowl: THREE.BufferGeometry;
  seat: THREE.BufferGeometry;
  handlebars: THREE.TubeGeometry;
  grabHandle: THREE.TubeGeometry;
}

let cachedJetSkiGeos: SharedJetSkiGeos | null = null;

function getSharedJetSkiGeos(): SharedJetSkiGeos {
  if (cachedJetSkiGeos) return cachedJetSkiGeos;

  const barCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.78, 0.24),
    new THREE.Vector3(-0.18, 0.81, 0.36),
    new THREE.Vector3(0.0, 0.82, 0.39),
    new THREE.Vector3(0.18, 0.81, 0.36),
    new THREE.Vector3(0.34, 0.78, 0.24),
  ]);

  const grabCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.42, -1.18),
    new THREE.Vector3(-0.24, 0.47, -1.35),
    new THREE.Vector3(0.0, 0.48, -1.42),
    new THREE.Vector3(0.24, 0.47, -1.35),
    new THREE.Vector3(0.22, 0.42, -1.18),
  ]);

  cachedJetSkiGeos = {
    lowerHull: buildJetSkiLowerHullGeo(),
    upperCowl: buildJetSkiUpperCowlGeo(),
    seat: buildJetSkiSeatGeo(),
    handlebars: new THREE.TubeGeometry(barCurve, 18, 0.02, 8, false),
    grabHandle: new THREE.TubeGeometry(grabCurve, 16, 0.016, 8, false),
  };
  return cachedJetSkiGeos;
}

/**
 * Single Realistic Sculpted Procedural Jet Ski (Personal Watercraft)
 * with glossy clearcoat marine fiberglass livery, stepped vinyl saddle, smoked windscreen,
 * tubular handlebars, glowing digital dash, rear stainless grab bar & transient wave bobbing.
 */
function JetSkiUnit({ spec, isHighTier }: { spec: JetSkiPlacement; isHighTier: boolean }) {
  const rootRef = useRef<THREE.Group | null>(null);
  const geos = useMemo(() => getSharedJetSkiGeos(), []);

  // Catenary mooring rope from world-space bow eye to pontoon cleat
  const mooringRopeGeo = useMemo(() => {
    const bowLocal = new THREE.Vector3(0, 0.32, 1.54);
    bowLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.rotationY);
    const bowWorld = new THREE.Vector3(
      spec.position[0] + bowLocal.x,
      spec.position[1] + bowLocal.y,
      spec.position[2] + bowLocal.z
    );
    const cleatWorld = new THREE.Vector3(...spec.cleatPos);
    const mid = bowWorld.clone().lerp(cleatWorld, 0.5);
    mid.y = Math.min(bowWorld.y, cleatWorld.y) - 0.14;

    const curve = new THREE.CatmullRomCurve3([bowWorld, mid, cleatWorld]);
    return new THREE.TubeGeometry(curve, 14, 0.014, 6, false);
  }, [spec]);

  useEffect(() => {
    return () => {
      mooringRopeGeo.dispose();
    };
  }, [mooringRopeGeo]);

  // Transient 60 FPS buoyant wave bobbing & roll
  useFrame((state) => {
    const g = rootRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    g.position.y = spec.position[1] + Math.sin(t * 1.4 + spec.seed) * spec.bobAmp;
    g.rotation.z = Math.cos(t * 1.1 + spec.seed) * spec.rollAmp;
    g.rotation.x = Math.sin(t * 0.92 + spec.seed * 1.3) * (spec.rollAmp * 0.55);
  });

  return (
    <group name={spec.id}>
      {/* Sagging Catenary Mooring Line connecting Bow Eye to Pontoon Cleat */}
      <mesh geometry={mooringRopeGeo} castShadow renderOrder={2}>
        <meshStandardMaterial color="#d8cfb8" roughness={0.92} />
      </mesh>

      {/* Buoyant Jet Ski Hull & Superstructure */}
      <group
        ref={rootRef}
        position={spec.position}
        rotation={[0, spec.rotationY, 0]}
      >
        {/* Lower Hydrodynamic V-Hull (Glossy Obsidian Black Fiberglass) */}
        <mesh geometry={geos.lowerHull} castShadow receiveShadow renderOrder={2}>
          <meshPhysicalMaterial
            color="#14181e"
            roughness={0.22}
            metalness={0.08}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
          />
        </mesh>

        {/* Upper Sculpted Fiberglass Cowl & Foredeck (Resort Luxury Livery) */}
        <mesh geometry={geos.upperCowl} castShadow receiveShadow renderOrder={2}>
          <meshPhysicalMaterial
            color={spec.primaryColor}
            roughness={0.2}
            metalness={0.08}
            clearcoat={1.0}
            clearcoatRoughness={0.07}
          />
        </mesh>

        {/* Contrasting Sport Racing Hood Accent & Side Rub-Rail Trim */}
        <mesh position={[0, 0.51, 0.68]} rotation={[0.24, 0, 0]} castShadow renderOrder={2}>
          <boxGeometry args={[0.38, 0.08, 0.88]} />
          <meshPhysicalMaterial
            color={spec.accentColor}
            roughness={0.22}
            clearcoat={0.95}
            clearcoatRoughness={0.08}
          />
        </mesh>
        {[-0.44, 0.44].map((rx) => (
          <mesh key={rx} position={[rx, 0.31, -0.32]} receiveShadow renderOrder={2}>
            <boxGeometry args={[0.22, 0.04, 1.56]} />
            <meshStandardMaterial color="#242930" roughness={0.86} />
          </mesh>
        ))}

        {/* Sculpted Stepped 2-Seater Matte Marine-Vinyl Saddle */}
        <mesh
          geometry={geos.seat}
          position={[0, 0.47, -0.34]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          <meshStandardMaterial color="#1a1e24" roughness={0.65} metalness={0.05} />
        </mesh>

        {/* Smoked Translucent Sport Windscreen Visor (transmission ONLY on 'high') */}
        <mesh position={[0, 0.72, 0.56]} rotation={[-0.58, 0, 0]} renderOrder={3}>
          <boxGeometry args={[0.42, 0.24, 0.022]} />
          {isHighTier ? (
            <meshPhysicalMaterial
              color="#121a22"
              transmission={0.6}
              transparent
              opacity={0.92}
              roughness={0.08}
              metalness={0.12}
              ior={1.48}
            />
          ) : (
            <meshStandardMaterial
              color="#121a22"
              transparent
              opacity={0.55}
              roughness={0.08}
              metalness={0.22}
              envMapIntensity={1.5}
              depthWrite={false}
            />
          )}
        </mesh>

        {/* Steering Column, Tubular Rubberized Handlebars & Glowing Digital Dash */}
        <mesh position={[0, 0.7, 0.39]} rotation={[0.32, 0, 0]} castShadow renderOrder={2}>
          <cylinderGeometry args={[0.042, 0.06, 0.24, 10]} />
          <meshStandardMaterial color="#1b1f25" roughness={0.55} />
        </mesh>
        <mesh geometry={geos.handlebars} castShadow renderOrder={2}>
          <meshStandardMaterial color="#16191e" roughness={0.78} metalness={0.2} />
        </mesh>
        {/* Recessed Digital Dash Display */}
        <mesh position={[0, 0.67, 0.48]} rotation={[-0.65, 0, 0]} renderOrder={2}>
          <planeGeometry args={[0.16, 0.085]} />
          <meshStandardMaterial
            color="#0b1822"
            emissive="#38e8df"
            emissiveIntensity={0.45}
            roughness={0.2}
          />
        </mesh>

        {/* Rear Stainless-Steel Reboarding Grab Handle */}
        <mesh geometry={geos.grabHandle} castShadow renderOrder={2}>
          <meshStandardMaterial color="#d8dee4" roughness={0.2} metalness={0.92} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 100% Procedural Water Sports Floating Pontoon Pier & Docked Jet Ski Marina
 * Attached seamlessly to the East side of the Central Arrival Plaza ([3.2, 1.15, 1.8]):
 * - Sloped teak & brushed-steel boarding gangway (y=1.15 -> y=0.28)
 * - Dark-slate modular floating pontoon cubes + 4 drive-on roller cradles + cleats + bollards
 * - Teak life-vest rack with 3 neoprene vests + coiled marine mooring rope
 * - 4 glossy sculpted procedural Jet Skis gently bobbing in the Labuan Bajo lagoon
 */
export function JetSkiDock() {
  const qualityTier = useResortStore((s) => s.qualityTier);
  const isHighTier = qualityTier === "high";
  const cleatsRef = useRef<THREE.InstancedMesh | null>(null);
  const rollersRef = useRef<THREE.InstancedMesh | null>(null);
  const marinaLightRef = useRef<THREE.PointLight | null>(null);
  const atmoRef = useRef(createAtmosphereState());

  const teak = useMemo(
    () => (typeof document !== "undefined" ? getTeakTextures() : null),
    []
  );
  const concrete = useMemo(
    () => (typeof document !== "undefined" ? getConcreteTextures() : null),
    []
  );

  // Sloped gangway handrails, landing pilings & coiled marine rope
  const { leftRailGeo, rightRailGeo, coiledRopeGeo, stubPilingH, stubPilingY } =
    useMemo(() => {
      const makeRail = (zPos: number) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(4.52, JETTY_Y + 0.92, zPos),
          new THREE.Vector3(6.15, (JETTY_Y + PONTOON_Y) * 0.5 + 0.92, zPos),
          new THREE.Vector3(7.72, PONTOON_Y + 0.92, zPos),
        ]);
        return new THREE.TubeGeometry(curve, 16, 0.026, 8, false);
      };

      // Archimedes spiral coiled mooring rope sitting flat at y = PONTOON_Y + 0.02
      const ropePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 42; i++) {
        const t = i / 42;
        const ang = t * Math.PI * 2 * 3.8;
        const rad = 0.08 + t * 0.24;
        ropePts.push(
          new THREE.Vector3(
            8.3 + Math.cos(ang) * rad,
            PONTOON_Y + 0.022,
            0.25 + Math.sin(ang) * rad
          )
        );
      }
      const coil = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(ropePts),
        48,
        0.017,
        6,
        false
      );

      const bedY = sampleSeabedHeight(4.3, 1.8) - 0.5;
      const topY = JETTY_Y - 0.1;
      const h = Math.max(1.8, topY - bedY);

      return {
        leftRailGeo: makeRail(1.05),
        rightRailGeo: makeRail(2.55),
        coiledRopeGeo: coil,
        stubPilingH: h,
        stubPilingY: bedY + h * 0.5,
      };
    }, []);

  useEffect(() => {
    return () => {
      leftRailGeo.dispose();
      rightRailGeo.dispose();
      coiledRopeGeo.dispose();
    };
  }, [leftRailGeo, rightRailGeo, coiledRopeGeo]);

  // Instanced mooring cleats & drive-on dock rollers
  const { cleatMats, rollerMats } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const cMats: THREE.Matrix4[] = [];
    const rMats: THREE.Matrix4[] = [];

    const cleatCoords: Array<[number, number]> = [
      [10.15, 0.2],
      [10.15, 2.55],
      [10.15, 4.9],
      [10.15, 7.25],
      [9.85, 8.35],
      [9.85, -0.7],
    ];
    for (const [cx, cz] of cleatCoords) {
      dummy.position.set(cx, PONTOON_Y + 0.035, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.08, 0.055, 0.26);
      dummy.updateMatrix();
      cMats.push(dummy.matrix.clone());
    }

    // 4 orange-amber marine rollers per drive-on jet ski cradle
    for (const cz of CRADLE_Z_CENTERS) {
      for (const rx of [10.75, 11.45, 12.15, 12.85]) {
        dummy.position.set(rx, PONTOON_Y - 0.06, cz);
        dummy.rotation.set(Math.PI * 0.5, 0, 0);
        dummy.scale.set(1, 0.56, 1);
        dummy.updateMatrix();
        rMats.push(dummy.matrix.clone());
      }
    }

    return { cleatMats: cMats, rollerMats: rMats };
  }, []);

  useEffect(() => {
    if (cleatsRef.current) {
      cleatMats.forEach((m, i) => cleatsRef.current!.setMatrixAt(i, m));
      cleatsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (rollersRef.current) {
      rollerMats.forEach((m, i) => rollersRef.current!.setMatrixAt(i, m));
      rollersRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [cleatMats, rollerMats]);

  // Transient warm Dusk/Night marina lighting
  useFrame(() => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);
    if (marinaLightRef.current) {
      marinaLightRef.current.intensity = atmo.bollardIntensity * 12.0;
    }
  });

  // Gangway slope geometry constants
  const gangwayLen = Math.hypot(3.25, JETTY_Y - PONTOON_Y);
  const gangwayPitch = Math.atan2(PONTOON_Y - JETTY_Y, 3.25);

  return (
    <group name="JetSkiMarinaDock">
      {/* 1. Short Teak Landing Stub connecting flush to Central Arrival Plaza East Edge (x = 3.2) */}
      <mesh position={[3.85, JETTY_Y - 0.06, 1.8]} castShadow receiveShadow renderOrder={2}>
        <boxGeometry args={[1.45, 0.12, 1.85]} />
        <meshStandardMaterial
          map={teak?.map ?? null}
          roughnessMap={teak?.roughnessMap ?? null}
          color="#d8bc99"
          roughness={0.82}
        />
      </mesh>
      {[1.1, 2.5].map((pz) => (
        <mesh key={pz} position={[4.35, stubPilingY, pz]} castShadow renderOrder={2}>
          <cylinderGeometry args={[0.14, 0.16, stubPilingH, 10]} />
          <meshStandardMaterial
            map={concrete?.map ?? null}
            color="#8f867b"
            roughness={0.9}
          />
        </mesh>
      ))}

      {/* 2. Sloped Teak & Brushed-Steel Boarding Gangway (y = 1.15 -> y = 0.28) */}
      <group name="BoardingGangway">
        <mesh
          position={[6.125, (JETTY_Y + PONTOON_Y) * 0.5 - 0.04, 1.8]}
          rotation={[0, 0, gangwayPitch]}
          castShadow
          receiveShadow
          renderOrder={2}
        >
          <boxGeometry args={[gangwayLen + 0.12, 0.09, 1.62]} />
          <meshStandardMaterial
            map={teak?.map ?? null}
            roughnessMap={teak?.roughnessMap ?? null}
            color="#cfb18c"
            roughness={0.84}
          />
        </mesh>
        {/* Brushed-Steel Tubular Side Handrails & Vertical Stanchions */}
        <mesh geometry={leftRailGeo} castShadow renderOrder={2}>
          <meshStandardMaterial color="#d4dce3" roughness={0.22} metalness={0.92} />
        </mesh>
        <mesh geometry={rightRailGeo} castShadow renderOrder={2}>
          <meshStandardMaterial color="#d4dce3" roughness={0.22} metalness={0.92} />
        </mesh>
        {[0, 0.33, 0.66, 1.0].map((t) => {
          const sx = 4.55 + t * 3.15;
          const sy = JETTY_Y + t * (PONTOON_Y - JETTY_Y) + 0.45;
          return (
            <group key={t}>
              <mesh position={[sx, sy, 1.05]} castShadow renderOrder={2}>
                <cylinderGeometry args={[0.018, 0.018, 0.92, 8]} />
                <meshStandardMaterial color="#d4dce3" roughness={0.22} metalness={0.9} />
              </mesh>
              <mesh position={[sx, sy, 2.55]} castShadow renderOrder={2}>
                <cylinderGeometry args={[0.018, 0.018, 0.92, 8]} />
                <meshStandardMaterial color="#d4dce3" roughness={0.22} metalness={0.9} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* 3. Modular Floating Jet Ski Pontoon Deck (Dark-Slate Anti-Slip Marine Cubes + Safety Bumper) */}
      <group name="FloatingPontoon">
        {/* Main Floating Spine Platform (X: 7.7 -> 10.3, Z: -0.9 -> +8.5, top y = 0.28) */}
        <mesh position={[9.0, PONTOON_Y - 0.19, 3.8]} castShadow receiveShadow renderOrder={2}>
          <boxGeometry args={[2.6, 0.38, 9.4]} />
          <meshStandardMaterial color="#2c333a" roughness={0.78} metalness={0.08} />
        </mesh>
        {/* Crisp Marine Safety-Edge Bumper Trim */}
        <mesh position={[9.0, PONTOON_Y - 0.03, 3.8]} receiveShadow renderOrder={2}>
          <boxGeometry args={[2.72, 0.07, 9.52]} />
          <meshStandardMaterial color="#4c5661" roughness={0.72} metalness={0.1} />
        </mesh>

        {/* 4 Modular Drive-On Jet Ski Roller Cradles projecting Eastward (X: 10.3 -> 13.4) */}
        {CRADLE_Z_CENTERS.map((cz) => (
          <group key={cz} position={[11.85, PONTOON_Y - 0.19, cz]}>
            {/* Left & Right Sculpted Guide Pontoons forming the Drive-On Cradle Channel */}
            <mesh position={[0, 0, -0.66]} castShadow receiveShadow renderOrder={2}>
              <boxGeometry args={[3.15, 0.34, 0.44]} />
              <meshStandardMaterial color="#2c333a" roughness={0.78} metalness={0.08} />
            </mesh>
            <mesh position={[0, 0, 0.66]} castShadow receiveShadow renderOrder={2}>
              <boxGeometry args={[3.15, 0.34, 0.44]} />
              <meshStandardMaterial color="#2c333a" roughness={0.78} metalness={0.08} />
            </mesh>
            {/* Submerged Sloped Cradle Keel Bed */}
            <mesh position={[0, -0.1, 0]} receiveShadow renderOrder={2}>
              <boxGeometry args={[3.1, 0.14, 0.92]} />
              <meshStandardMaterial color="#21272d" roughness={0.82} />
            </mesh>
          </group>
        ))}

        {/* Instanced Marine Keel Roller Wheels inside Cradles */}
        <instancedMesh
          ref={rollersRef}
          args={[undefined, undefined, rollerMats.length]}
          renderOrder={2}
        >
          <cylinderGeometry args={[0.055, 0.055, 1, 10]} />
          <meshStandardMaterial color="#d4892a" roughness={0.52} metalness={0.08} />
        </instancedMesh>

        {/* Instanced Brushed-Steel Mooring Cleats */}
        <instancedMesh
          ref={cleatsRef}
          args={[undefined, undefined, cleatMats.length]}
          castShadow
          renderOrder={2}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#d2dae2" roughness={0.24} metalness={0.9} />
        </instancedMesh>

        {/* Dockside Props: Teak Life-Vest Rack with 3 Neoprene Life Vests + Coiled Mooring Rope */}
        <group position={[8.18, PONTOON_Y, 5.4]}>
          {[-0.58, 0.58].map((rz) => (
            <mesh key={rz} position={[0, 0.62, rz]} castShadow renderOrder={2}>
              <boxGeometry args={[0.07, 1.24, 0.07]} />
              <meshStandardMaterial map={teak?.map ?? null} color="#a88159" roughness={0.78} />
            </mesh>
          ))}
          <mesh position={[0, 1.18, 0]} castShadow renderOrder={2}>
            <boxGeometry args={[0.08, 0.07, 1.32]} />
            <meshStandardMaterial map={teak?.map ?? null} color="#a88159" roughness={0.78} />
          </mesh>
          {/* 3 Hanging Neoprene Life Vests (#1c2026 + muted coral/amber safety panels) */}
          {[-0.34, 0, 0.34].map((vz, idx) => (
            <group key={vz} position={[0.02, 0.88, vz]}>
              <mesh castShadow renderOrder={2}>
                <boxGeometry args={[0.14, 0.44, 0.26]} />
                <meshStandardMaterial color="#1c2026" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0.08, 0]} renderOrder={2}>
                <boxGeometry args={[0.155, 0.14, 0.24]} />
                <meshStandardMaterial
                  color={idx === 1 ? "#d49a35" : "#c9543c"}
                  roughness={0.76}
                />
              </mesh>
            </group>
          ))}
        </group>

        {/* Coiled Marine Mooring Rope on North-West Pontoon Corner */}
        <mesh geometry={coiledRopeGeo} castShadow receiveShadow renderOrder={2}>
          <meshStandardMaterial color="#d8cfb8" roughness={0.92} />
        </mesh>

        {/* 2 Low Warm Dusk/Night Marina Bollard Lights */}
        <BollardLightGroup positions={MARINA_BOLLARDS} />
      </group>

      {/* 4. Four Glossy Sculpted Procedural Jet Skis Gently Bobbing in the Bay */}
      {JET_SKIS.map((spec) => (
        <JetSkiUnit key={spec.id} spec={spec} isHighTier={isHighTier} />
      ))}

      {/* Subtle Warm Dusk/Night Marina Glow */}
      <pointLight
        ref={marinaLightRef}
        position={[9.5, PONTOON_Y + 1.8, 3.8]}
        color="#ffbe73"
        intensity={0}
        distance={15}
        decay={2}
      />
    </group>
  );
}
