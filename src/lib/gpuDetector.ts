export type QualityTier = "low" | "medium" | "high";

let cachedDetectedTier: QualityTier | null = null;

/**
 * Hardware GPU & Device Auto-Detector (Client-Only, Cached Singleton):
 * - High-Spec Desktop GPUs / Apple M-Series -> 'high' (100% Full Visual Spec)
 * - 4GB RAM Mobile, Entry-Level Android/iOS, Integrated Potato GPUs -> 'low' (Performance Rescue Profile)
 * - Mid-range Desktop / Laptop fallback -> 'medium'
 */
export function detectQualityTier(): QualityTier {
  if (cachedDetectedTier) return cachedDetectedTier;
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return "medium";
  }

  const ua = navigator.userAgent || "";
  const isMobile =
    window.innerWidth < 768 || /Android|iPhone|iPad|iPod/i.test(ua);
  const deviceMemory =
    (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 4;

  // 1. Device memory & mobile CPU core check (4GB RAM mobile or low-core mobile -> 'low')
  if ((isMobile && deviceMemory <= 4) || deviceMemory <= 4 || (isMobile && cores <= 4)) {
    cachedDetectedTier = "low";
    return cachedDetectedTier;
  }

  // 2. WebGL Renderer sniffing via temporary offscreen context (freed immediately via loseContext)
  let rendererStr = "";
  try {
    const canvas = document.createElement("canvas");
    const gl =
      (canvas.getContext("webgl") as WebGLRenderingContext | null) ||
      (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
    if (gl) {
      const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
      if (debugInfo) {
        rendererStr = String(
          gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || ""
        );
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    // Ignore restricted WebGL context errors and fall through to safe default
  }

  if (rendererStr) {
    const lowTierRegex =
      /Mali-G5|Mali-G3|Mali-T|Adreno \(TM\) [3456]\d\d|PowerVR|Intel\(R\) HD|Intel\(R\) UHD|SwiftShader|llvmpipe/i;
    if (
      lowTierRegex.test(rendererStr) ||
      (/Apple GPU/i.test(rendererStr) && isMobile && deviceMemory <= 4)
    ) {
      cachedDetectedTier = "low";
      return cachedDetectedTier;
    }

    const highTierRegex =
      /RTX|GTX 16|GTX 20|Radeon RX|Apple M[1-9]|Quadro|Arc/i;
    if (!isMobile && highTierRegex.test(rendererStr)) {
      cachedDetectedTier = "high";
      return cachedDetectedTier;
    }
  }

  // 3. Default safe fallback
  cachedDetectedTier = !isMobile ? "medium" : "low";
  return cachedDetectedTier;
}
