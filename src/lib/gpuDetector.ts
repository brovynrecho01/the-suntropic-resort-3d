export type QualityTier = "low" | "medium" | "high";

let cachedDetectedTier: QualityTier | null = null;

function parseQualityOverride(raw: string | null): QualityTier | null {
  if (raw === "high" || raw === "medium" || raw === "low") return raw;
  return null;
}

/**
 * Desktop-First Auto-Detect GPU Quality Engine:
 * 1. Honors ?quality=high|medium|low query param and localStorage('suntropic_quality')
 * 2. Desktop (!isMobile) defaults to full Phase 9 'high' visuals (RTX, GTX, Radeon, Apple M-series,
 *    Arc, Iris Xe, privacy-masked Firefox) unless explicitly weak/software GPU
 * 3. Only flags 'low' on software renderers, weak mobile GPUs, or <= 4GB RAM mobile/legacy Intel HD
 * 4. Modern mobile (>4GB RAM, Apple GPU, Adreno 650+/7xx, Mali-G7x+) starts at 'medium'
 */
export function detectQualityTier(): QualityTier {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return "high";
  }

  // 1. Explicit URL query param or localStorage override (always takes precedence)
  try {
    const params = new URLSearchParams(window.location.search);
    const urlOverride = parseQualityOverride(
      params.get("quality")?.toLowerCase() ?? null
    );
    if (urlOverride) return urlOverride;

    const storedOverride = parseQualityOverride(
      window.localStorage.getItem("suntropic_quality")?.toLowerCase() ?? null
    );
    if (storedOverride) return storedOverride;
  } catch {
    // Ignore storage access errors in restricted iframes/private browsing
  }

  if (cachedDetectedTier) return cachedDetectedTier;

  const ua = navigator.userAgent || "";
  // Do NOT classify a narrowed desktop browser window as mobile
  const isMobile =
    /Android|iPhone|iPad|iPod/i.test(ua) ||
    (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);

  const rawMem = (navigator as unknown as { deviceMemory?: number })
    .deviceMemory;
  const deviceMemory = typeof rawMem === "number" ? rawMem : undefined;

  // 2. Safe WebGL Renderer sniffing (WEBGL_debug_renderer_info -> fallback gl.RENDERER)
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
      if (!rendererStr) {
        rendererStr = String(gl.getParameter(gl.RENDERER) || "");
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    // Ignore restricted WebGL context errors and fall through to desktop-first default
  }

  // 3. Explicit Software / Very-Low-End Only ('low')
  const softwareRegex =
    /SwiftShader|llvmpipe|Software|Microsoft Basic Render/i;
  const weakGpuRegex =
    /Mali-G3|Mali-G5[12]|Mali-T|Adreno \(TM\) [345]\d\d|Adreno \(TM\) 61\d|PowerVR/i;
  const legacyLowIntelRegex = /Intel\(R\) HD|Intel\(R\) UHD [56]/i;

  if (
    softwareRegex.test(rendererStr) ||
    weakGpuRegex.test(rendererStr) ||
    (isMobile && deviceMemory !== undefined && deviceMemory <= 4) ||
    (!isMobile &&
      deviceMemory !== undefined &&
      deviceMemory <= 4 &&
      legacyLowIntelRegex.test(rendererStr))
  ) {
    cachedDetectedTier = "low";
    return cachedDetectedTier;
  }

  // 4. Broad Desktop High-Tier ('high' default, 'medium' only for clearly weak integrated Intel HD/UHD)
  if (!isMobile) {
    const midIntegratedIntelRegex =
      /Intel\(R\) HD Graphics|Intel\(R\) UHD Graphics(?! [7])/i;
    if (midIntegratedIntelRegex.test(rendererStr)) {
      cachedDetectedTier = "medium";
      return cachedDetectedTier;
    }
    cachedDetectedTier = "high";
    return cachedDetectedTier;
  }

  // 5. Modern Mobile (>4GB RAM, Apple GPU, Adreno 650+/7xx, Mali-G7x+) -> 'medium'
  cachedDetectedTier = "medium";
  return cachedDetectedTier;
}
