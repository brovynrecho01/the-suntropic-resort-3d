"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Bell, Compass, Eye } from "lucide-react";
import {
  getVillaById,
  GRAND_PAVILION,
  PAVILION_ROOM_ORDER,
  RESORT_META,
  ROOM_ORDER,
} from "@/config/villas.config";
import { formatIdr } from "@/config/whatsapp.config";
import { useResortStore } from "@/store/useResortStore";
import { TopBar } from "./TopBar";
import { TimeSlider } from "./TimeSlider";
import { BookingDrawer } from "./BookingDrawer";
import { ReceptionServiceDrawer } from "./ReceptionServiceDrawer";
import { VillaMarkerOverlay } from "./VillaMarker3D";

const SWISS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const TEXT_MOTION = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.5, ease: SWISS_EASE },
};

/**
 * Seamless Boxless Editorial HUD:
 * - Zero boxed cards or heavy containers over the 3D ocean
 * - Subtle top & bottom atmospheric gradient scrims for adaptive legibility
 * - Smooth Framer Motion editorial typography for Aerial Intro, Grand Pavilion Hub, Exterior Suite Strip & 360° POV
 */
export function ResortHUD() {
  const hudTheme = useResortStore((s) => s.hudTheme);
  const selectedDestination = useResortStore((s) => s.selectedDestination);
  const selectedVillaId = useResortStore((s) => s.selectedVillaId);
  const viewMode = useResortStore((s) => s.viewMode);
  const activeRoom = useResortStore((s) => s.activeRoom);
  const enterSuitePov = useResortStore((s) => s.enterSuitePov);
  const setActiveRoom = useResortStore((s) => s.setActiveRoom);
  const exitSuitePov = useResortStore((s) => s.exitSuitePov);
  const resetToAerial = useResortStore((s) => s.resetToAerial);
  const selectVilla = useResortStore((s) => s.selectVilla);
  const setBookingOpen = useResortStore((s) => s.setBookingOpen);
  const openReceptionHub = useResortStore((s) => s.openReceptionHub);

  const selectedVilla = getVillaById(selectedVillaId);
  const isPavilion = selectedDestination === "grand-pavilion";
  const isDarkInk = hudTheme === "dark";

  const inkClass = isDarkInk ? "text-[#0C1219]" : "text-[#F6F4EC]";
  const mutedInkClass = isDarkInk ? "text-[#0C1219]/75" : "text-[#F6F4EC]/78";
  const lineBgClass = isDarkInk ? "bg-[#0C1219]" : "bg-[#F6F4EC]";
  const bottomScrimClass = isDarkInk
    ? "from-[#f3f0e8]/75 via-[#f3f0e8]/32 to-transparent"
    : "from-[#060c16]/78 via-[#060c16]/34 to-transparent";

  return (
    <>
      {/* Boxless 3D-Projected Hub & Villa Labels (z-10, auto-hidden inside POV) */}
      <VillaMarkerOverlay />

      {/* Main Seamless HUD Overlay (pointer-events-none preserves 100% 3D drag/look-around) */}
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between select-none">
        <TopBar />

        {/* Bottom Atmospheric Editorial Dock (Left Narrative/Actions + Right Hairline TimeSlider) */}
        <div
          className={`w-full bg-gradient-to-t ${bottomScrimClass} pt-14 md:pt-16 pb-[max(14px,env(safe-area-inset-bottom))] md:pb-7 px-4 md:px-8 pointer-events-none transition-colors duration-300 ${inkClass}`}
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 md:gap-10">
            {/* Left Dynamic Motion Typography & Context Actions */}
            <div className="max-w-[580px] pointer-events-none">
              <AnimatePresence mode="wait">
                {/* STATE 1: AERIAL OVERVIEW — NUSANTARA MARITIME EDITORIAL INTRO */}
                {viewMode === "aerial" && (
                  <motion.div key="aerial-intro" {...TEXT_MOTION}>
                    <div className="text-[9px] md:text-[10px] font-mono uppercase tracking-[0.24em] opacity-75">
                      {RESORT_META.eyebrow}
                    </div>
                    <h1 className="mt-2 text-[20px] md:text-[28px] font-normal tracking-[-0.01em] leading-[1.22]">
                      {RESORT_META.headline}
                    </h1>
                    <p
                      className={`mt-2 text-[12px] md:text-[13px] leading-relaxed max-w-[500px] hidden sm:block ${mutedInkClass}`}
                    >
                      {RESORT_META.subcopy}
                    </p>
                  </motion.div>
                )}

                {/* STATE 2A: GRAND PAVILION EXTERIOR INSPECTION */}
                {viewMode === "exterior" && isPavilion && (
                  <motion.div
                    key="exterior-grand-pavilion"
                    {...TEXT_MOTION}
                    className="pointer-events-auto"
                  >
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-mono uppercase tracking-[0.18em] opacity-80">
                      <span className="font-semibold">
                        {GRAND_PAVILION.code} UTAMA
                      </span>
                      <span className="opacity-40">·</span>
                      <span>{GRAND_PAVILION.areaLabel}</span>
                    </div>

                    <h2 className="mt-1.5 text-[22px] md:text-[28px] font-normal tracking-[-0.01em] leading-tight">
                      {GRAND_PAVILION.name}
                    </h2>

                    <p
                      className={`mt-1.5 text-[12px] md:text-[13px] leading-relaxed max-w-[520px] line-clamp-2 md:line-clamp-none ${mutedInkClass}`}
                    >
                      {GRAND_PAVILION.narrative}
                    </p>

                    <div className="mt-3.5 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-[11px] font-mono uppercase tracking-[0.16em]">
                      <button
                        type="button"
                        onClick={() => enterSuitePov("reception")}
                        className="group inline-flex items-center gap-2 pb-1 border-b border-current font-semibold transition-opacity hover:opacity-75 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 stroke-[1.75]" />
                        <span>Jelajah Paviliun (POV)</span>
                        <ArrowRight className="w-3.5 h-3.5 stroke-[1.75] transition-transform group-hover:translate-x-0.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openReceptionHub("reservation")}
                        className="group inline-flex items-center gap-1.5 pb-1 border-b border-current/75 hover:border-current font-semibold transition-colors cursor-pointer"
                      >
                        <Bell className="w-3.5 h-3.5 stroke-[1.75]" />
                        <span>Layanan Resepsionis (4 Menu) →</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => selectVilla("horizon-pool")}
                        className="pb-1 border-b border-current/55 hover:border-current transition-colors cursor-pointer"
                      >
                        Lihat Vila Terapung
                      </button>

                      <button
                        type="button"
                        onClick={resetToAerial}
                        className="inline-flex items-center gap-1.5 opacity-65 hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3 stroke-[1.75]" />
                        <span>Panorama</span>
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* STATE 2B: GRAND PAVILION 360° FIRST-PERSON POV — 4 ZONE STEPPER */}
                {viewMode === "pov" && isPavilion && (
                  <motion.div
                    key="pov-grand-pavilion"
                    {...TEXT_MOTION}
                    className="pointer-events-auto"
                  >
                    <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] opacity-80">
                      <Compass className="w-3.5 h-3.5 stroke-[1.75]" />
                      <span>
                        Tur Paviliun 360° · {GRAND_PAVILION.shortName}
                      </span>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Pilih zona di dalam Paviliun Utama"
                      className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2"
                    >
                      {PAVILION_ROOM_ORDER.map((zoneId) => {
                        const zone = GRAND_PAVILION.povRooms[zoneId];
                        const isActive = activeRoom === zoneId;
                        return (
                          <button
                            key={zoneId}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => setActiveRoom(zoneId)}
                            className={`relative py-1 text-[12px] md:text-[13px] tracking-[0.04em] transition-opacity duration-200 cursor-pointer ${
                              isActive
                                ? "opacity-100 font-semibold"
                                : "opacity-60 hover:opacity-100"
                            }`}
                          >
                            {zone.label}
                            {isActive && (
                              <motion.span
                                layoutId="pov-room-underline"
                                transition={{ duration: 0.35, ease: SWISS_EASE }}
                                className={`absolute left-0 right-0 bottom-0 h-px ${lineBgClass}`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[10px] font-mono uppercase tracking-[0.16em]">
                      <button
                        type="button"
                        onClick={() =>
                          openReceptionHub(
                            activeRoom === "restaurant"
                              ? "restaurant"
                              : activeRoom === "bar-kitchen"
                                ? "restaurant"
                                : "reservation"
                          )
                        }
                        className="inline-flex items-center gap-1.5 pb-0.5 border-b border-current font-semibold hover:opacity-75 transition-opacity cursor-pointer"
                      >
                        <Bell className="w-3 h-3 stroke-[1.75]" />
                        <span>Buka Layanan Resepsionis →</span>
                      </button>

                      <button
                        type="button"
                        onClick={exitSuitePov}
                        className="inline-flex items-center gap-1.5 pb-0.5 border-b border-current/60 hover:border-current transition-colors cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3 stroke-[1.75]" />
                        <span>Keluar ke Eksterior</span>
                      </button>

                      <button
                        type="button"
                        onClick={resetToAerial}
                        className="pb-0.5 border-b border-current/55 hover:border-current transition-colors cursor-pointer"
                      >
                        Panorama Kawasan
                      </button>

                      <span className="hidden sm:inline opacity-60 tracking-[0.12em]">
                        Geser untuk melihat 360°
                      </span>
                    </div>
                  </motion.div>
                )}

                {/* STATE 3A: EXTERIOR SUITE INSPECTION — NARRATIVE + POV & RESERVASI ACTIONS */}
                {viewMode === "exterior" && selectedVilla && (
                  <motion.div
                    key={`exterior-${selectedVilla.id}`}
                    {...TEXT_MOTION}
                    className="pointer-events-auto"
                  >
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-mono uppercase tracking-[0.18em] opacity-80">
                      <span className="font-semibold">
                        UNIT {selectedVilla.code}
                      </span>
                      <span className="opacity-40">·</span>
                      <span>{selectedVilla.areaSqm} M²</span>
                      <span className="opacity-40">·</span>
                      <span>{selectedVilla.capacity}</span>
                      <span className="opacity-40">·</span>
                      <span className="tabular-nums font-semibold">
                        {formatIdr(selectedVilla.pricePerNightIdr)} / malam
                      </span>
                    </div>

                    <h2 className="mt-1.5 text-[22px] md:text-[28px] font-normal tracking-[-0.01em] leading-tight">
                      {selectedVilla.name}
                    </h2>

                    <p
                      className={`mt-1.5 text-[12px] md:text-[13px] leading-relaxed max-w-[500px] line-clamp-2 md:line-clamp-none ${mutedInkClass}`}
                    >
                      {selectedVilla.narrative}
                    </p>

                    {/* Borderless Hairline Editorial Action Links */}
                    <div className="mt-3.5 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-[11px] font-mono uppercase tracking-[0.16em]">
                      <button
                        type="button"
                        onClick={() => enterSuitePov("bedroom")}
                        className="group inline-flex items-center gap-2 pb-1 border-b border-current font-semibold transition-opacity hover:opacity-75 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 stroke-[1.75]" />
                        <span>Jelajah Ruangan (POV)</span>
                        <ArrowRight className="w-3.5 h-3.5 stroke-[1.75] transition-transform group-hover:translate-x-0.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setBookingOpen(true)}
                        className="pb-1 border-b border-current/55 hover:border-current transition-colors cursor-pointer"
                      >
                        Reservasi Suite
                      </button>

                      <button
                        type="button"
                        onClick={resetToAerial}
                        className="inline-flex items-center gap-1.5 opacity-65 hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3 stroke-[1.75]" />
                        <span>Panorama</span>
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* STATE 3B: FIRST-PERSON 360° SUITE INTERIOR POV — ROOM STEPPER & EXIT */}
                {viewMode === "pov" && selectedVilla && (
                  <motion.div
                    key={`pov-${selectedVilla.id}`}
                    {...TEXT_MOTION}
                    className="pointer-events-auto"
                  >
                    <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] opacity-80">
                      <Compass className="w-3.5 h-3.5 stroke-[1.75]" />
                      <span>Tur Ruangan 360° · {selectedVilla.name}</span>
                    </div>

                    {/* Seamless Room Stepper with Animated Active Hairline */}
                    <div
                      role="tablist"
                      aria-label="Pilih ruangan di dalam vila"
                      className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2"
                    >
                      {ROOM_ORDER.map((roomId) => {
                        const room = selectedVilla.povRooms[roomId];
                        const isActive = activeRoom === roomId;
                        return (
                          <button
                            key={roomId}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => setActiveRoom(roomId)}
                            className={`relative py-1 text-[12px] md:text-[13px] tracking-[0.04em] transition-opacity duration-200 cursor-pointer ${
                              isActive
                                ? "opacity-100 font-semibold"
                                : "opacity-60 hover:opacity-100"
                            }`}
                          >
                            {room.label}
                            {isActive && (
                              <motion.span
                                layoutId="pov-room-underline"
                                transition={{ duration: 0.35, ease: SWISS_EASE }}
                                className={`absolute left-0 right-0 bottom-0 h-px ${lineBgClass}`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[10px] font-mono uppercase tracking-[0.16em]">
                      <button
                        type="button"
                        onClick={exitSuitePov}
                        className="inline-flex items-center gap-1.5 pb-0.5 border-b border-current font-semibold hover:opacity-75 transition-opacity cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3 stroke-[1.75]" />
                        <span>Keluar ke Eksterior</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBookingOpen(true)}
                        className="pb-0.5 border-b border-current/55 hover:border-current transition-colors cursor-pointer"
                      >
                        Reservasi Suite →
                      </button>

                      <span className="hidden sm:inline opacity-60 tracking-[0.12em]">
                        Geser untuk melihat 360°
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Right Seamless Hairline Solar Cycle Slider */}
            <TimeSlider />
          </div>
        </div>
      </div>

      {/* On-Demand Editorial Booking Slide-Over / Mobile Bottom Sheet */}
      <BookingDrawer />

      {/* Interactive 4-Service Receptionist Concierge Drawer / Bottom Sheet */}
      <ReceptionServiceDrawer />
    </>
  );
}
