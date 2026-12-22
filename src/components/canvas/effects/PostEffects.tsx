"use client";

import {
  Bloom,
  EffectComposer,
  N8AO,
  ToneMapping,
} from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";

export type QualityTier = "high" | "medium" | "low";

export interface PostEffectsProps {
  isMobile: boolean;
  qualityTier: QualityTier;
}

/**
 * Adaptive post-processing stack:
 * - Desktop High: Full-res N8AO contact shadows + selective HDR Bloom + ACES Filmic ToneMapping
 * - Desktop Medium: Half-res N8AO + selective Bloom + ACES Filmic
 * - Mobile / Low GPU: Disables N8AO for 60 FPS lock while keeping selective Bloom + ACES Filmic
 */
export function PostEffects({ isMobile, qualityTier }: PostEffectsProps) {
  const enableAO = !isMobile && qualityTier !== "low";
  const halfResAO = qualityTier === "medium";

  if (enableAO) {
    return (
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO
          aoRadius={0.62}
          distanceFalloff={0.85}
          intensity={1.25}
          quality={halfResAO ? "performance" : "medium"}
          halfRes={halfResAO}
        />
        <Bloom
          mipmapBlur
          luminanceThreshold={1.12}
          luminanceSmoothing={0.22}
          intensity={0.42}
          radius={0.58}
        />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  }

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom
        mipmapBlur
        luminanceThreshold={1.15}
        luminanceSmoothing={0.22}
        intensity={0.34}
        radius={0.5}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
