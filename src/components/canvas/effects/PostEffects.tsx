"use client";

import {
  Bloom,
  EffectComposer,
  N8AO,
  ToneMapping,
} from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import type { QualityTier } from "@/lib/gpuDetector";

export type { QualityTier };

export interface PostEffectsProps {
  qualityTier: QualityTier;
}

/**
 * Tiered Post-Processing Engine:
 * - 'high': Full N8AO contact shadows + selective HDR Bloom + ACES Filmic ToneMapping
 * - 'medium': Lightweight selective Bloom + ACES Filmic ONLY (skips N8AO)
 * - 'low': Returns null (completely unmounts EffectComposer to save mobile VRAM & fill-rate,
 *          relying purely on native WebGL ACESFilmicToneMapping)
 */
export function PostEffects({ qualityTier }: PostEffectsProps) {
  if (qualityTier === "low") {
    return null;
  }

  if (qualityTier === "high") {
    return (
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO
          aoRadius={0.62}
          distanceFalloff={0.85}
          intensity={1.25}
          quality="medium"
          halfRes={false}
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
        intensity={0.4}
        radius={0.52}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
