"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Sky } from "@react-three/drei";
import {
  createAtmosphereState,
  sampleAtmosphere,
} from "@/lib/atmosphere";
import { useResortStore } from "@/store/useResortStore";

const SKY_DOME_VERTEX = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const SKY_DOME_FRAGMENT = /* glsl */ `
precision highp float;

uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uSunGlowColor;
uniform vec3 uSunDirection;
uniform float uOpacity;

varying vec3 vWorldDir;

void main() {
  vec3 dir = normalize(vWorldDir);
  float elev = clamp(dir.y, 0.0, 1.0);

  // Smooth tropical zenith-to-horizon gradient (rich cerulean mid-sky so white cumulus clouds pop vividly)
  vec3 col = mix(uHorizonColor, uZenithColor, pow(elev, 0.34));

  // Soft solar/twilight glow band near the sun azimuth
  vec3 sunDir = normalize(uSunDirection);
  float sunDot = max(dot(dir, sunDir), 0.0);
  float horizonMask = 1.0 - smoothstep(0.0, 0.42, elev);
  float glow = pow(sunDot, 10.0) * 0.45 + pow(sunDot, 64.0) * 0.55;
  col += uSunGlowColor * glow * horizonMask * smoothstep(-0.22, 0.25, sunDir.y + 0.12);

  // Keep lower hemisphere seamlessly matched to horizon fog color
  float belowHorizon = smoothstep(0.02, -0.08, dir.y);
  col = mix(col, uHorizonColor, belowHorizon);

  gl_FragColor = vec4(col, uOpacity);
}
`;

const STARS_VERTEX = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;

uniform float uTime;
uniform float uPixelRatio;

varying float vTwinkle;
varying vec3 vColor;

void main() {
  vColor = aColor;
  vTwinkle = 0.72 + 0.28 * sin(uTime * 1.6 + aPhase);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uPixelRatio;
  gl_Position = projectionMatrix * mvPosition;
}
`;

const STARS_FRAGMENT = /* glsl */ `
precision mediump float;

uniform float uOpacity;
varying float vTwinkle;
varying vec3 vColor;

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = dot(c, c);
  if (d > 0.25) discard;

  float core = smoothstep(0.25, 0.02, d);
  float alpha = core * vTwinkle * uOpacity;
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(vColor * 1.35, alpha);
}
`;

const MOON_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const MOON_FRAGMENT = /* glsl */ `
precision mediump float;

uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  // Crisp glowing lunar disc + soft atmospheric halo
  float disc = smoothstep(0.24, 0.20, r);
  float halo = exp(-r * 3.6) * 0.45;
  float intensity = (disc * 1.25 + halo) * uOpacity;

  gl_FragColor = vec4(uColor * (1.0 + disc * 0.5), clamp(intensity, 0.0, 1.0));
}
`;

// Deterministic PRNG for reproducible procedural starfield (zero Math.random hydration drift)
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

interface SkyMeshLike extends THREE.Mesh {
  material: THREE.ShaderMaterial;
}

export function AtmosphereController() {
  const { scene, gl, camera } = useThree();
  const qualityTier = useResortStore((s) => s.qualityTier);

  const skyRef = useRef<SkyMeshLike | null>(null);
  const skyDomeMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const starsMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const moonMeshRef = useRef<THREE.Mesh | null>(null);
  const moonMatRef = useRef<THREE.ShaderMaterial | null>(null);

  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const fogRef = useRef<THREE.FogExp2 | null>(null);

  // Pre-allocated scratch AtmosphereState -> ZERO allocations in useFrame
  const atmoRef = useRef(createAtmosphereState());

  // Procedural starfield geometry (2,000 stars distributed across upper sky including low horizon band)
  const starsGeometry = useMemo(() => {
    const count = 2000;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const rand = mulberry32(42073);

    const palette = [
      new THREE.Color("#dbeafe"), // blue-white
      new THREE.Color("#ffffff"), // pure white
      new THREE.Color("#fef3c7"), // warm cream
      new THREE.Color("#bfdbfe"), // ice-blue
    ];

    const radius = 490;
    for (let i = 0; i < count; i++) {
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      // Rich distribution down to low tropical horizon so overview camera sees starry night sky
      const y = 0.015 + Math.pow(v, 1.45) * 0.985;
      const sinPhi = Math.sqrt(Math.max(0, 1 - y * y));

      positions[i * 3] = radius * sinPhi * Math.cos(theta);
      positions[i * 3 + 1] = radius * y;
      positions[i * 3 + 2] = radius * sinPhi * Math.sin(theta);

      sizes[i] = 1.6 + Math.pow(rand(), 2.4) * 3.8;
      phases[i] = rand() * Math.PI * 2;

      const c = palette[Math.floor(rand() * palette.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

  const skyDomeUniforms = useMemo(
    () => ({
      uZenithColor: { value: new THREE.Color("#1065c7") },
      uHorizonColor: { value: new THREE.Color("#bfeaf7") },
      uSunGlowColor: { value: new THREE.Color("#ffffff") },
      uSunDirection: { value: new THREE.Vector3(0, 1, 0) },
      uOpacity: { value: 0.25 },
    }),
    []
  );

  const starsUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uOpacity: { value: 0 },
    }),
    []
  );

  const moonUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color("#d8eaff") },
      uOpacity: { value: 0 },
    }),
    []
  );

  // Attach FogExp2 and initial background color once
  useEffect(() => {
    const fog = new THREE.FogExp2("#bee8f5", 0.0036);
    fogRef.current = fog;
    scene.fog = fog;
    scene.background = new THREE.Color("#bee8f5");

    return () => {
      starsGeometry.dispose();
    };
  }, [scene, starsGeometry]);

  // Transient 60 FPS update loop — reads Zustand via getState(), ZERO React re-renders
  useFrame((state) => {
    const { timeProgress } = useResortStore.getState();
    const atmo = sampleAtmosphere(timeProgress, atmoRef.current);

    // 1. Update Preetham <Sky> uniforms directly
    if (skyRef.current && skyRef.current.material?.uniforms) {
      const uniforms = skyRef.current.material.uniforms;
      if (uniforms.sunPosition) {
        uniforms.sunPosition.value.copy(atmo.sunPosition);
      }
      if (uniforms.turbidity) uniforms.turbidity.value = atmo.skyTurbidity;
      if (uniforms.rayleigh) uniforms.rayleigh.value = atmo.skyRayleigh;
      if (uniforms.mieCoefficient) {
        uniforms.mieCoefficient.value = atmo.skyMieCoefficient;
      }
      if (uniforms.mieDirectionalG) {
        uniforms.mieDirectionalG.value = atmo.skyMieDirectionalG;
      }
      skyRef.current.visible = atmo.daySkyBlend > 0.02;
    }

    // 2. Update custom atmospheric sky dome (carries night indigo & deepens dawn/dusk)
    if (skyDomeMatRef.current) {
      const u = skyDomeMatRef.current.uniforms;
      u.uZenithColor.value.copy(atmo.skyZenithColor);
      u.uHorizonColor.value.copy(atmo.skyHorizonColor);
      u.uSunGlowColor.value.copy(atmo.sunGlowColor);
      u.uSunDirection.value.copy(atmo.sunDirection);
      // Keep our calibrated rich tropical blue sky dome dominant at Noon (0.88) so white cumulus clouds
      // contrast vividly against deep cerulean blue instead of Preetham horizon blow-out, and 1.0 at Night.
      u.uOpacity.value = 1.0 - atmo.daySkyBlend * 0.12;
    }

    // 3. Update procedural starfield
    if (starsMatRef.current) {
      const u = starsMatRef.current.uniforms;
      u.uTime.value = state.clock.elapsedTime;
      u.uPixelRatio.value = gl.getPixelRatio();
      u.uOpacity.value = atmo.starOpacity;
    }

    // 4. Update procedural lunar disc & billboard toward camera
    if (moonMeshRef.current && moonMatRef.current) {
      const showMoon = atmo.moonIntensity > 0.02 && atmo.moonDirection.y > -0.05;
      moonMeshRef.current.visible = showMoon;
      if (showMoon) {
        moonMeshRef.current.position
          .copy(atmo.moonDirection)
          .multiplyScalar(460);
        moonMeshRef.current.lookAt(camera.position);
        moonMatRef.current.uniforms.uColor.value.copy(atmo.moonColor);
        moonMatRef.current.uniforms.uOpacity.value = Math.min(
          1,
          atmo.moonIntensity * 1.5
        );
      }
    }

    // 5. Update primary directional light (tracks sun by day, moon by night)
    if (keyLightRef.current) {
      const useSun = atmo.sunIntensity >= atmo.moonIntensity * 0.5;
      if (useSun) {
        keyLightRef.current.position
          .copy(atmo.sunDirection)
          .multiplyScalar(92);
        keyLightRef.current.position.y = Math.max(
          12,
          keyLightRef.current.position.y
        );
        keyLightRef.current.color.copy(atmo.sunColor);
        keyLightRef.current.intensity = atmo.sunIntensity;
      } else {
        keyLightRef.current.position
          .copy(atmo.moonDirection)
          .multiplyScalar(92);
        keyLightRef.current.position.y = Math.max(
          18,
          keyLightRef.current.position.y
        );
        keyLightRef.current.color.copy(atmo.moonColor);
        keyLightRef.current.intensity = atmo.moonIntensity * 1.15;
      }
    }

    if (hemiLightRef.current) {
      hemiLightRef.current.color.copy(atmo.hemiSkyColor);
      hemiLightRef.current.groundColor.copy(atmo.hemiGroundColor);
      hemiLightRef.current.intensity = atmo.hemiIntensity;
    }

    if (ambientLightRef.current) {
      ambientLightRef.current.color.copy(atmo.ambientColor);
      ambientLightRef.current.intensity = atmo.ambientIntensity;
    }

    // 6. Sync FogExp2 and scene background color
    if (fogRef.current) {
      fogRef.current.color.copy(atmo.fogColor);
      fogRef.current.density = atmo.fogDensity;
    }
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(atmo.fogColor);
    }

    // 7. Dynamic IBL intensity (prevents bright daytime Lightformers from washing out Night materials)
    scene.environmentIntensity = 0.12 + atmo.daySkyBlend * 0.68;

    // 8. Gentle ACES exposure curve
    gl.toneMappingExposure = atmo.exposure;
  });

  return (
    <group name="AtmosphereController">
      {/* Physical Preetham Sky (uniforms updated transiently in useFrame) */}
      <Sky
        ref={skyRef as never}
        distance={580}
        sunPosition={[0, 100, -40]}
        turbidity={2.0}
        rayleigh={0.85}
        mieCoefficient={0.0035}
        mieDirectionalG={0.8}
      />

      {/* Custom Atmospheric Gradient Dome (Night indigo + Dawn/Dusk horizon richness) */}
      <mesh renderOrder={-3} frustumCulled={false}>
        <sphereGeometry args={[540, 32, 24]} />
        <shaderMaterial
          ref={skyDomeMatRef}
          vertexShader={SKY_DOME_VERTEX}
          fragmentShader={SKY_DOME_FRAGMENT}
          uniforms={skyDomeUniforms}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
          fog={false}
        />
      </mesh>

      {/* Procedural Night Starfield (zero external textures) */}
      <points geometry={starsGeometry} renderOrder={-2} frustumCulled={false}>
        <shaderMaterial
          ref={starsMatRef}
          vertexShader={STARS_VERTEX}
          fragmentShader={STARS_FRAGMENT}
          uniforms={starsUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          fog={false}
        />
      </points>

      {/* Procedural Lunar Disc & Halo */}
      <mesh ref={moonMeshRef} renderOrder={-1} frustumCulled={false}>
        <planeGeometry args={[54, 54]} />
        <shaderMaterial
          ref={moonMatRef}
          vertexShader={MOON_VERTEX}
          fragmentShader={MOON_FRAGMENT}
          uniforms={moonUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          fog={false}
        />
      </mesh>

      {/* Primary Solar / Lunar Shadow-Casting Key Light (tiered shadow map for 60 FPS mobile / crisp 2048 desktop) */}
      <directionalLight
        ref={keyLightRef}
        castShadow={qualityTier !== "low"}
        position={[32, 68, -32]}
        intensity={2.8}
        shadow-mapSize={qualityTier === "high" ? [2048, 2048] : [1024, 1024]}
        shadow-camera-near={5}
        shadow-camera-far={240}
        shadow-camera-left={-74}
        shadow-camera-right={74}
        shadow-camera-top={74}
        shadow-camera-bottom={-74}
        shadow-bias={-0.00045}
        shadow-normalBias={0.035}
      />

      {/* Sky-to-Lagoon Bounce Hemisphere Light */}
      <hemisphereLight
        ref={hemiLightRef}
        args={["#a8e0fa", "#42d9d1", 0.92]}
      />

      {/* Soft Ambient Fill */}
      <ambientLight ref={ambientLightRef} args={["#d6f2ff", 0.48]} />

      {/* 100% Procedural IBL via Lightformers (ALWAYS frames={1}, tiered cubemap resolution) */}
      <Environment
        resolution={qualityTier === "low" ? 64 : qualityTier === "medium" ? 128 : 256}
        frames={1}
      >
        <Lightformer
          form="ring"
          intensity={1.6}
          position={[0, 14, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={22}
          color="#d8f2ff"
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[18, 6, -12]}
          rotation={[0, -Math.PI / 4, 0]}
          scale={[18, 6, 1]}
          color="#fff4e0"
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          position={[0, -8, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[30, 30, 1]}
          color="#26d8ce"
        />
      </Environment>
    </group>
  );
}
