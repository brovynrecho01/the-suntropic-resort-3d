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
  qualityTier?: QualityTier;
}

/**
 * Full Phase 9 Post-Processing Stack (Locked Unconditionally):
 * - Full-resolution N8AO contact shadows + selective HDR Bloom + ACES Filmic ToneMapping
 */
export function PostEffects(_props: PostEffectsProps) {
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
