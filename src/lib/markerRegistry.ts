import type { FocusId } from "@/config/villas.config";

/**
 * Lightweight imperative DOM registry connecting 3D world-to-screen projection
 * inside R3F useFrame directly to HUD marker elements (ZERO React re-renders,
 * ZERO React 19 portal races).
 */
export const villaMarkerElements = new Map<FocusId, HTMLDivElement>();
