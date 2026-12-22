"use client";

import { useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Users,
  X,
} from "lucide-react";
import { getVillaById } from "@/config/villas.config";
import {
  addDaysToDateString,
  buildWhatsAppBookingUrl,
  calculateNights,
  formatIdr,
  getOffsetDateString,
  WHATSAPP_CONFIG,
} from "@/config/whatsapp.config";
import { useResortStore } from "@/store/useResortStore";

const SWISS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Ultra-Clean Editorial Slide-Over (Desktop) & Bottom Sheet (Mobile):
 * - Opens on demand when user taps "Reservasi Suite"
 * - Thin 1px horizontal dividers only, generous whitespace, zero nested boxes or backdrop-blur
 * - Authentic Nusantara Bahasa Indonesia copy routing directly to WhatsApp 6288217872159
 */
export function BookingDrawer() {
  const hudTheme = useResortStore((s) => s.hudTheme);
  const selectedVillaId = useResortStore((s) => s.selectedVillaId);
  const isBookingOpen = useResortStore((s) => s.isBookingOpen);
  const setBookingOpen = useResortStore((s) => s.setBookingOpen);
  const cycleVilla = useResortStore((s) => s.cycleVilla);

  const checkIn = useResortStore((s) => s.checkIn);
  const checkOut = useResortStore((s) => s.checkOut);
  const guests = useResortStore((s) => s.guests);

  const setCheckIn = useResortStore((s) => s.setCheckIn);
  const setCheckOut = useResortStore((s) => s.setCheckOut);
  const setGuests = useResortStore((s) => s.setGuests);

  const villa = getVillaById(selectedVillaId);
  const todayStr = useMemo(() => getOffsetDateString(0), []);
  const minCheckOutStr = useMemo(
    () => addDaysToDateString(checkIn, 1),
    [checkIn]
  );

  const nights = calculateNights(checkIn, checkOut);
  const estimatedTotal = villa ? villa.pricePerNightIdr * nights : 0;

  const waUrl = useMemo(() => {
    if (!villa) return "#";
    return buildWhatsAppBookingUrl({
      villa,
      checkIn,
      checkOut,
      nights,
      guests,
      estimatedTotalIdr: estimatedTotal,
    });
  }, [villa, checkIn, checkOut, nights, guests, estimatedTotal]);

  const isDarkInk = hudTheme === "dark";

  // Solid adaptive editorial surfaces — zero backdrop-blur, hairline 1px dividers only
  const surfaceClass = isDarkInk
    ? "bg-[#F6F4EC] text-[#0C1219] border-[#0C1219]/20"
    : "bg-[#0B1119] text-[#F6F4EC] border-[#F6F4EC]/20";
  const hairlineClass = isDarkInk
    ? "border-[#0C1219]/15"
    : "border-[#F6F4EC]/15";
  const inputUnderlineClass = isDarkInk
    ? "bg-transparent text-[#0C1219] border-b border-[#0C1219]/35 focus:border-[#0C1219]"
    : "bg-transparent text-[#F6F4EC] border-b border-[#F6F4EC]/35 focus:border-[#F6F4EC]";
  const primaryCtaClass = isDarkInk
    ? "bg-[#0C1219] text-[#F6F4EC] hover:bg-[#1E2936]"
    : "bg-[#F6F4EC] text-[#0C1219] hover:bg-[#E4E0D4]";

  const colorSchemeStyle = {
    colorScheme: isDarkInk ? ("light" as const) : ("dark" as const),
  };

  const renderFormBody = () => {
    if (!villa) return null;
    return (
      <>
        {/* Header Bar */}
        <div
          className={`shrink-0 px-6 py-4 border-b ${hairlineClass} flex items-center justify-between`}
        >
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] opacity-70">
            <span className="font-semibold opacity-100">UNIT {villa.code}</span>
            <span>·</span>
            <span>{villa.areaSqm} M²</span>
            <span>·</span>
            <span>{villa.capacity}</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => cycleVilla(-1)}
              aria-label="Vila sebelumnya"
              className="w-8 h-8 flex items-center justify-center opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 stroke-[1.5]" />
            </button>
            <button
              type="button"
              onClick={() => cycleVilla(1)}
              aria-label="Vila berikutnya"
              className="w-8 h-8 flex items-center justify-center opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 stroke-[1.5]" />
            </button>
            <button
              type="button"
              onClick={() => setBookingOpen(false)}
              aria-label="Tutup panel reservasi"
              className="w-8 h-8 flex items-center justify-center opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        </div>

        {/* Scrollable Editorial Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Suite Title & Narrative */}
          <div>
            <h2 className="text-[21px] font-medium tracking-[0.02em] leading-snug">
              {villa.name}
            </h2>
            <p className="mt-2 text-[12px] leading-relaxed opacity-75">
              {villa.narrative}
            </p>
            <div className="mt-3 flex items-baseline justify-between font-mono">
              <span className="text-[14px] font-semibold tabular-nums">
                {formatIdr(villa.pricePerNightIdr)}
              </span>
              <span className="text-[10px] uppercase tracking-[0.14em] opacity-60">
                Per Malam · Labuan Bajo
              </span>
            </div>
          </div>

          {/* Architectural Highlights */}
          <div className={`pt-5 border-t ${hairlineClass}`}>
            <div className="text-[9px] font-mono uppercase tracking-[0.18em] opacity-55 mb-2.5">
              Keistimewaan Ruang
            </div>
            <ul className="space-y-1.5 text-[12px] opacity-85">
              {villa.features.map((feat) => (
                <li key={feat} className="flex items-center gap-2.5">
                  <span className="w-2.5 h-px bg-current opacity-50 shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Stay Dates & Guest Stepper */}
          <div className={`pt-5 border-t ${hairlineClass} space-y-5`}>
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.16em] opacity-65">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3 h-3 stroke-[1.6]" />
                Tanggal Menginap
              </span>
              <span className="tabular-nums font-semibold opacity-100">
                {nights} Malam
              </span>
            </div>

            <div className="grid grid-cols-2 gap-5">
              <label className="flex flex-col gap-1.5">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  Check-in
                </span>
                <input
                  type="date"
                  value={checkIn}
                  min={todayStr}
                  onChange={(e) => setCheckIn(e.target.value)}
                  style={colorSchemeStyle}
                  className={`w-full py-2 text-[12px] font-mono tabular-nums outline-none cursor-pointer ${inputUnderlineClass}`}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  Check-out
                </span>
                <input
                  type="date"
                  value={checkOut}
                  min={minCheckOutStr}
                  onChange={(e) => setCheckOut(e.target.value)}
                  style={colorSchemeStyle}
                  className={`w-full py-2 text-[12px] font-mono tabular-nums outline-none cursor-pointer ${inputUnderlineClass}`}
                />
              </label>
            </div>

            {/* Borderless Hairline Guest Stepper */}
            <div className="flex items-center justify-between pt-1">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.16em] opacity-70 inline-flex items-center gap-1.5">
                  <Users className="w-3 h-3 stroke-[1.6]" />
                  Jumlah Tamu
                </div>
                <div className="text-[10px] font-mono opacity-55 mt-0.5">
                  Maksimal {villa.maxGuests} Dewasa
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setGuests(guests - 1)}
                  disabled={guests <= 1}
                  aria-label="Kurangi tamu"
                  className={`w-9 h-9 border ${hairlineClass} flex items-center justify-center disabled:opacity-25 cursor-pointer transition-opacity`}
                >
                  <Minus className="w-3.5 h-3.5 stroke-[1.75]" />
                </button>
                <span className="min-w-[74px] text-center text-[12px] font-mono tabular-nums font-semibold">
                  {guests} Dewasa
                </span>
                <button
                  type="button"
                  onClick={() => setGuests(guests + 1)}
                  disabled={guests >= villa.maxGuests}
                  aria-label="Tambah tamu"
                  className={`w-9 h-9 border ${hairlineClass} flex items-center justify-center disabled:opacity-25 cursor-pointer transition-opacity`}
                >
                  <Plus className="w-3.5 h-3.5 stroke-[1.75]" />
                </button>
              </div>
            </div>
          </div>

          {/* Transparent Price Summary */}
          <div className={`pt-5 border-t ${hairlineClass} space-y-2 font-mono`}>
            <div className="flex items-center justify-between text-[11px] opacity-70">
              <span className="tabular-nums">
                {formatIdr(villa.pricePerNightIdr)} × {nights} Malam
              </span>
              <span className="tabular-nums">{formatIdr(estimatedTotal)}</span>
            </div>
            <div className="pt-2 flex items-baseline justify-between">
              <span className="text-[10px] uppercase tracking-[0.16em] opacity-75">
                Estimasi Total
              </span>
              <span className="text-[18px] font-semibold tabular-nums">
                {formatIdr(estimatedTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* Pinned Bottom WhatsApp CTA */}
        <div
          className={`shrink-0 px-6 py-4 border-t ${hairlineClass}`}
          style={{
            paddingBottom: "max(16px, env(safe-area-inset-bottom))",
          }}
        >
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`w-full min-h-[48px] px-5 flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-[0.16em] transition-colors duration-200 cursor-pointer ${primaryCtaClass}`}
          >
            <span>Reservasi via WhatsApp →</span>
            <ArrowUpRight className="w-4 h-4 stroke-[1.75]" />
          </a>
          <p className="mt-2 text-center text-[9px] font-mono uppercase tracking-[0.14em] opacity-55">
            Concierge Labuan Bajo · +{WHATSAPP_CONFIG.phone}
          </p>
        </div>
      </>
    );
  };

  return (
    <AnimatePresence>
      {villa && isBookingOpen && (
        <>
          {/* Desktop Editorial Slide-Over (Right Edge, 396px, 1px hairline separator only) */}
          <motion.aside
            key="desktop-booking-sheet"
            aria-label={`Reservasi ${villa.name}`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.42, ease: SWISS_EASE }}
            className={`hidden md:flex fixed inset-y-0 right-0 z-40 w-[396px] flex-col border-l pointer-events-auto transition-colors duration-300 ${surfaceClass}`}
          >
            {renderFormBody()}
          </motion.aside>

          {/* Mobile Editorial Bottom Sheet (up to 76dvh) */}
          <motion.section
            key="mobile-booking-sheet"
            aria-label={`Reservasi ${villa.name}`}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.38, ease: SWISS_EASE }}
            className={`flex md:hidden fixed inset-x-0 bottom-0 z-40 max-h-[76dvh] flex-col border-t pointer-events-auto transition-colors duration-300 ${surfaceClass}`}
          >
            {renderFormBody()}
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}
