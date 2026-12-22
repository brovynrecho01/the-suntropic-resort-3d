"use client";

import { useEffect, useRef } from "react";
import {
  formatSolarTime,
  PHASE_ORDER,
  type TimePhase,
} from "@/lib/atmosphere";
import { useResortStore } from "@/store/useResortStore";

const PHASE_LABELS_ID: Record<TimePhase, string> = {
  night: "Malam",
  dawn: "Fajar",
  noon: "Siang",
  dusk: "Senja",
};

/**
 * Seamless Boxless Hairline Solar Cycle Controller:
 * - Zero rectangular cards or pill boxes
 * - Single ultra-thin 1px line with luminous sun/moon indicator dot
 * - Floating uppercase Nusantara phase labels (MALAM · FAJAR · SIANG · SENJA)
 * - Imperative DOM ref updates for zero React re-renders during scrubbing
 */
export function TimeSlider() {
  const hudTheme = useResortStore((s) => s.hudTheme);
  const activePhase = useResortStore((s) => s.activePhase);
  const snapToPhase = useResortStore((s) => s.snapToPhase);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const thumbMarkerRef = useRef<HTMLDivElement | null>(null);
  const clockRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const syncDom = (t: number) => {
      const pct = `${(t * 100).toFixed(2)}%`;
      if (inputRef.current && document.activeElement !== inputRef.current) {
        inputRef.current.value = String(t);
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.width = pct;
      }
      if (thumbMarkerRef.current) {
        thumbMarkerRef.current.style.left = pct;
      }
      if (clockRef.current) {
        clockRef.current.textContent = formatSolarTime(t);
      }
    };

    syncDom(useResortStore.getState().timeProgress);

    const unsubscribe = useResortStore.subscribe((state, prevState) => {
      if (state.timeProgress !== prevState.timeProgress) {
        syncDom(state.timeProgress);
      }
    });

    return unsubscribe;
  }, []);

  const isDarkInk = hudTheme === "dark";
  const inkClass = isDarkInk ? "text-[#0C1219]" : "text-[#F6F4EC]";
  const trackBgClass = isDarkInk ? "bg-[#0C1219]/25" : "bg-[#F6F4EC]/28";
  const activeLineClass = isDarkInk ? "bg-[#0C1219]" : "bg-[#F6F4EC]";
  const dotClass = isDarkInk
    ? "bg-[#0C1219] ring-4 ring-[#0C1219]/15"
    : "bg-[#F6F4EC] ring-4 ring-[#F6F4EC]/25";

  return (
    <section
      aria-label="Kontrol waktu hari dari Malam hingga Senja"
      className={`pointer-events-auto w-full md:w-[320px] shrink-0 transition-colors duration-300 ${inkClass}`}
    >
      {/* Floating Uppercase Phase Labels + Solar Clock */}
      <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.18em]">
        <div className="flex items-center gap-4">
          {PHASE_ORDER.map((phase) => {
            const isActive = activePhase === phase;
            return (
              <button
                key={phase}
                type="button"
                onClick={() => snapToPhase(phase)}
                aria-pressed={isActive}
                className={`relative py-1 transition-opacity duration-200 cursor-pointer ${
                  isActive
                    ? "opacity-100 font-semibold"
                    : "opacity-50 hover:opacity-90"
                }`}
              >
                {PHASE_LABELS_ID[phase]}
                {isActive && (
                  <span
                    className={`absolute left-0 right-0 bottom-0 h-px ${activeLineClass}`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <span
          ref={clockRef}
          className="tabular-nums text-[10px] font-mono opacity-80"
        >
          {formatSolarTime(useResortStore.getState().timeProgress)}
        </span>
      </div>

      {/* Ultra-Thin 1px Hairline Track with 44px Ergonomic Touch Area */}
      <div className="relative h-10 md:h-8 flex items-center">
        <div className="relative w-full h-px pointer-events-none">
          <div className={`absolute inset-0 ${trackBgClass}`} />
          <div
            ref={progressBarRef}
            className={`absolute inset-y-0 left-0 ${activeLineClass}`}
            style={{ width: "48%" }}
          />

          {/* Subtle Hairline Phase Ticks */}
          {[0, 25, 50, 75, 100].map((pct) => (
            <span
              key={pct}
              className={`absolute top-1/2 -translate-y-1/2 w-px h-2 ${activeLineClass} opacity-40`}
              style={{ left: `${pct}%` }}
            />
          ))}

          {/* Luminous Sun/Moon Indicator Dot */}
          <div
            ref={thumbMarkerRef}
            className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full ${dotClass}`}
            style={{ left: "48%" }}
          />
        </div>

        <input
          ref={inputRef}
          type="range"
          min={0}
          max={1}
          step={0.001}
          defaultValue={useResortStore.getState().timeProgress}
          aria-label="Geser waktu dari Malam, Fajar, Siang, hingga Senja"
          onChange={(e) => {
            const val = parseFloat(e.currentTarget.value);
            useResortStore.getState().setTimeProgress(val, true);
          }}
          className="suntropic-slider absolute inset-0 w-full h-full opacity-0 cursor-ew-resize touch-pan-x"
        />
      </div>
    </section>
  );
}
