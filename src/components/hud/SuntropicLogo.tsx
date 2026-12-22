"use client";

import type { HudTheme } from "@/store/useResortStore";

export interface SuntropicLogoProps {
  theme: HudTheme;
  compact?: boolean;
}

/**
 * Semantic Sun + Tropical Vibes Logo Mark & Typographic Wordmark:
 * - Zero box background; adapts ink & warm gold solar tones seamlessly to hudTheme (Dawn/Noon vs Dusk/Night)
 * - Stroke-based minimal geometric half-sun, 3 subtle tropical sunburst/frond rays & 2 Labuan Bajo ocean wave arcs
 */
export function SuntropicLogo({ theme, compact = false }: SuntropicLogoProps) {
  const isDarkInk = theme === "dark";
  const sunAccent = isDarkInk ? "#E09132" : "#F6C945";
  const mutedInkClass = isDarkInk ? "text-[#0C1219]/65" : "text-[#F6F4EC]/68";
  const iconSize = compact ? 24 : 28;

  return (
    <div className="inline-flex items-center gap-2.5 md:gap-3 min-w-0">
      {/* Minimal Semantic Sun + Tropical Frond Rays + Horizon Waves SVG Mark */}
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* 3 Subtle Tropical Sunburst / Palm-Frond Arcs */}
        <g stroke={sunAccent} strokeWidth="1.45" strokeLinecap="round">
          <line x1="14" y1="3.4" x2="14" y2="6.4" />
          <path d="M6.8 7.1C8 7.8 9 8.7 9.8 9.8" />
          <path d="M21.2 7.1C20 7.8 19 8.7 18.2 9.8" />
        </g>

        {/* Rising Geometric Half-Sun */}
        <path
          d="M8.4 16.4A5.6 5.6 0 0 1 19.6 16.4"
          stroke={sunAccent}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M10.4 16.4A3.6 3.6 0 0 1 17.6 16.4Z"
          fill={sunAccent}
          opacity={isDarkInk ? 0.28 : 0.35}
        />

        {/* Crisp Horizon & 2 Clean Labuan Bajo Wave Lines */}
        <line
          x1="3.5"
          y1="16.4"
          x2="24.5"
          y2="16.4"
          stroke="currentColor"
          strokeWidth="1.15"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M4.2 20.1C6.8 18.6 9.4 18.6 12 20.1C14.6 21.6 17.2 21.6 19.8 20.1C21.2 19.3 22.5 19.1 23.8 19.5"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        <path
          d="M6.4 23.6C8.8 22.3 11.2 22.3 13.6 23.6C16 24.9 18.4 24.9 20.8 23.6C21.3 23.3 21.8 23.1 22.2 23.1"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.72"
        />
      </svg>

      {/* Editorial Wordmark + Labuan Bajo Coordinates */}
      <div className="min-w-0 text-left">
        <div
          className={`font-semibold uppercase leading-none truncate ${
            compact
              ? "text-[12px] tracking-[0.2em]"
              : "text-[14px] tracking-[0.22em]"
          }`}
        >
          THE SUNTROPIC
        </div>
        <div
          className={`font-mono text-[9px] uppercase tracking-[0.18em] leading-none truncate mt-1.5 ${mutedInkClass}`}
        >
          LABUAN BAJO · 08°29&apos;S 119°53&apos;E
        </div>
      </div>
    </div>
  );
}
