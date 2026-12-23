export type QualityTier = "low" | "medium" | "high";

/**
 * Unconditionally locked to full Phase 9 'high' visual fidelity
 * (zero automatic runtime downgrading across desktop and mobile sessions).
 */
export function detectQualityTier(): QualityTier {
  return "high";
}
