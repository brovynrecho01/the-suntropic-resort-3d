"use client";

import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  getVillaById,
  GRAND_PAVILION,
  VILLAS,
} from "@/config/villas.config";
import { useResortStore } from "@/store/useResortStore";
import { SuntropicLogo } from "./SuntropicLogo";

const SWISS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function TopBar() {
  const hudTheme = useResortStore((s) => s.hudTheme);
  const selectedDestination = useResortStore((s) => s.selectedDestination);
  const selectVilla = useResortStore((s) => s.selectVilla);
  const selectPavilion = useResortStore((s) => s.selectPavilion);
  const cycleDestination = useResortStore((s) => s.cycleDestination);
  const resetToAerial = useResortStore((s) => s.resetToAerial);

  const activeVilla =
    selectedDestination && selectedDestination !== "grand-pavilion"
      ? getVillaById(selectedDestination)
      : null;
  const isPavilionSelected = selectedDestination === "grand-pavilion";
  const isDarkInk = hudTheme === "dark";

  const inkClass = isDarkInk ? "text-[#0C1219]" : "text-[#F6F4EC]";
  const lineBgClass = isDarkInk ? "bg-[#0C1219]" : "bg-[#F6F4EC]";
  const scrimClass = isDarkInk
    ? "from-[#e8f2fa]/22 via-transparent to-transparent"
    : "from-[#060c16]/55 via-[#060c16]/18 to-transparent";

  const mobileCodeLabel = isPavilionSelected
    ? GRAND_PAVILION.code
    : activeVilla
      ? activeVilla.code
      : "ALL";

  return (
    <header
      className={`relative w-full bg-gradient-to-b ${scrimClass} pt-[max(14px,env(safe-area-inset-top))] pb-6 px-4 md:px-8 md:pt-6 pointer-events-none transition-colors duration-300 ${inkClass}`}
    >
      {/* Desktop Seamless Boxless Header */}
      <div className="hidden md:flex items-center justify-between gap-6">
        {/* Semantic Sun-Tropical Logo Mark & Labuan Bajo Wordmark */}
        <button
          type="button"
          onClick={resetToAerial}
          aria-label="Kembali ke Panorama The Suntropic Resort"
          className="pointer-events-auto text-left group cursor-pointer transition-opacity hover:opacity-85"
        >
          <SuntropicLogo theme={hudTheme} />
        </button>

        {/* Borderless Hairline-Underlined Navigation: Panorama · Paviliun Utama · 01 · 02 · 03 */}
        <nav
          aria-label="Navigasi Kawasan Resor"
          className="pointer-events-auto flex items-center gap-6 lg:gap-7"
        >
          <button
            type="button"
            onClick={resetToAerial}
            className={`relative py-1.5 text-[11px] font-mono uppercase tracking-[0.18em] transition-opacity duration-200 cursor-pointer ${
              selectedDestination === null
                ? "opacity-100 font-semibold"
                : "opacity-60 hover:opacity-100"
            }`}
          >
            Panorama
            {selectedDestination === null && (
              <motion.span
                layoutId="top-nav-underline"
                transition={{ duration: 0.4, ease: SWISS_EASE }}
                className={`absolute left-0 right-0 bottom-0 h-px ${lineBgClass}`}
              />
            )}
          </button>

          <button
            type="button"
            onClick={selectPavilion}
            className={`relative py-1.5 text-[11px] font-mono uppercase tracking-[0.18em] transition-opacity duration-200 cursor-pointer ${
              isPavilionSelected
                ? "opacity-100 font-semibold"
                : "opacity-60 hover:opacity-100"
            }`}
          >
            {GRAND_PAVILION.shortName}
            {isPavilionSelected && (
              <motion.span
                layoutId="top-nav-underline"
                transition={{ duration: 0.4, ease: SWISS_EASE }}
                className={`absolute left-0 right-0 bottom-0 h-px ${lineBgClass}`}
              />
            )}
          </button>

          {VILLAS.map((villa) => {
            const isSelected = selectedDestination === villa.id;
            return (
              <button
                key={villa.id}
                type="button"
                onClick={() => selectVilla(villa.id)}
                className={`relative py-1.5 text-[11px] font-mono uppercase tracking-[0.18em] transition-opacity duration-200 cursor-pointer ${
                  isSelected
                    ? "opacity-100 font-semibold"
                    : "opacity-60 hover:opacity-100"
                }`}
              >
                <span>{villa.code}</span>
                <span className="ml-2 hidden xl:inline font-normal">
                  {villa.shortName}
                </span>
                {isSelected && (
                  <motion.span
                    layoutId="top-nav-underline"
                    transition={{ duration: 0.4, ease: SWISS_EASE }}
                    className={`absolute left-0 right-0 bottom-0 h-px ${lineBgClass}`}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile Seamless Compact Header (< 768px) */}
      <div className="flex md:hidden items-center justify-between gap-3">
        <button
          type="button"
          onClick={resetToAerial}
          aria-label="Kembali ke Panorama The Suntropic Resort"
          className="pointer-events-auto text-left min-w-0 cursor-pointer"
        >
          <SuntropicLogo theme={hudTheme} compact />
        </button>

        {/* Minimal Borderless Prev / Code / Next Controls (cycles Panorama · HUB · 01 · 02 · 03) */}
        <div className="pointer-events-auto flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => cycleDestination(-1)}
            aria-label="Destinasi sebelumnya"
            className="w-10 h-10 flex items-center justify-center opacity-75 active:opacity-100 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 stroke-[1.75]" />
          </button>
          <span className="min-w-[40px] text-center text-[10px] font-mono uppercase tracking-[0.16em] font-semibold">
            {mobileCodeLabel}
          </span>
          <button
            type="button"
            onClick={() => cycleDestination(1)}
            aria-label="Destinasi berikutnya"
            className="w-10 h-10 flex items-center justify-center opacity-75 active:opacity-100 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4 stroke-[1.75]" />
          </button>
        </div>
      </div>
    </header>
  );
}
