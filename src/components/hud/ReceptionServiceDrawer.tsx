"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  BedDouble,
  Bell,
  Calendar,
  Compass,
  Minus,
  Plus,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { VILLAS, type VillaId } from "@/config/villas.config";
import {
  addDaysToDateString,
  buildConciergeInquiryUrl,
  buildReceptionReservationUrl,
  buildRestaurantTableUrl,
  buildRoomServiceUrl,
  calculateNights,
  formatIdr,
  getOffsetDateString,
  WHATSAPP_CONFIG,
} from "@/config/whatsapp.config";
import {
  useResortStore,
  type ReceptionServiceTab,
} from "@/store/useResortStore";

const SWISS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const SERVICE_TABS: Array<{
  id: ReceptionServiceTab;
  label: string;
  shortLabel: string;
  icon: typeof BedDouble;
}> = [
  { id: "reservation", label: "Reservasi Unit", shortLabel: "Reservasi", icon: BedDouble },
  { id: "room-service", label: "Pelayanan Kamar", shortLabel: "Kamar", icon: Bell },
  { id: "restaurant", label: "Meja Restoran", shortLabel: "Restoran", icon: UtensilsCrossed },
  { id: "concierge", label: "Bantuan Informasi", shortLabel: "Bantuan", icon: Compass },
];

const ROOM_SERVICE_OPTIONS = [
  "Floating Breakfast",
  "In-Villa Dining",
  "Housekeeping & Turndown",
  "In-Villa Spa",
  "Extra Amenities / Handuk",
];

const ROOM_SERVICE_TIMES = [
  "Segera",
  "08:00 WITA",
  "12:30 WITA",
  "16:00 WITA",
  "19:30 WITA",
];

const RESTAURANT_ZONES = [
  "Tepi Laut / Oceanfront",
  "Dekat Panggung Musik",
  "Area Lounge & Bar",
  "Meja Keluarga / Grup",
];

const RESTAURANT_SESSIONS = [
  "Lunch 12:00–15:00",
  "Sunset Dinner 17:30–19:30",
  "Live Music Night 19:30–22:00",
];

const CONCIERGE_TOPICS = [
  "Antar-Jemput Bandara Komodo (LBJ) & Boat",
  "Aktivitas Jet Ski & Snorkeling",
  "Sewa Kapal Phinisi Privat",
  "Fasilitas & Akses Resort",
  "Pertanyaan Lainnya",
];

/**
 * Interactive 4-Service Receptionist Concierge Hub:
 * - Editorial Swiss-minimalist solid adaptive surface (NO backdrop-blur, hairline 1px borders)
 * - 4 tailored guest service tabs (Reservasi Unit, Pelayanan Kamar, Meja Restoran, Bantuan Informasi)
 * - 100% Bahasa Indonesia wired to structured WhatsApp Handoff (6288217872159)
 */
export function ReceptionServiceDrawer() {
  const hudTheme = useResortStore((s) => s.hudTheme);
  const isReceptionOpen = useResortStore((s) => s.isReceptionOpen);
  const receptionTab = useResortStore((s) => s.receptionTab);
  const setReceptionTab = useResortStore((s) => s.setReceptionTab);
  const closeReceptionHub = useResortStore((s) => s.closeReceptionHub);

  const todayStr = useMemo(() => getOffsetDateString(0), []);
  const defaultCheckIn = useMemo(() => getOffsetDateString(1), []);
  const defaultCheckOut = useMemo(() => getOffsetDateString(4), []);

  // Tab 1: Reservasi Unit
  const [resVillaId, setResVillaId] = useState<VillaId>("horizon-pool");
  const [resCheckIn, setResCheckIn] = useState(defaultCheckIn);
  const [resCheckOut, setResCheckOut] = useState(defaultCheckOut);
  const [resGuests, setResGuests] = useState(2);
  const [resGuestName, setResGuestName] = useState("");
  const [resNotes, setResNotes] = useState("");

  // Tab 2: Pelayanan Kamar
  const [rsVillaName, setRsVillaName] = useState(VILLAS[0].name);
  const [rsUnitNo, setRsUnitNo] = useState("");
  const [rsServices, setRsServices] = useState<string[]>(["Floating Breakfast"]);
  const [rsTime, setRsTime] = useState("Segera");
  const [rsGuestName, setRsGuestName] = useState("");
  const [rsNotes, setRsNotes] = useState("");

  // Tab 3: Meja Restoran
  const [restZone, setRestZone] = useState(RESTAURANT_ZONES[0]);
  const [restDate, setRestDate] = useState(defaultCheckIn);
  const [restSession, setRestSession] = useState(RESTAURANT_SESSIONS[1]);
  const [restSeats, setRestSeats] = useState(2);
  const [restGuestName, setRestGuestName] = useState("");
  const [restNotes, setRestNotes] = useState("");

  // Tab 4: Bantuan Informasi
  const [concTopic, setConcTopic] = useState(CONCIERGE_TOPICS[0]);
  const [concName, setConcName] = useState("");
  const [concMessage, setConcMessage] = useState("");

  const activeVilla =
    VILLAS.find((v) => v.id === resVillaId) ?? VILLAS[1];
  const minCheckOut = useMemo(
    () => addDaysToDateString(resCheckIn, 1),
    [resCheckIn]
  );
  const resNights = calculateNights(resCheckIn, resCheckOut);
  const resTotalIdr = activeVilla.pricePerNightIdr * resNights;

  const handleResCheckInChange = (val: string) => {
    if (!val) return;
    setResCheckIn(val);
    if (resCheckOut <= val) {
      setResCheckOut(addDaysToDateString(val, 1));
    }
  };

  const handleResVillaChange = (id: VillaId) => {
    setResVillaId(id);
    const v = VILLAS.find((item) => item.id === id);
    if (v && resGuests > v.maxGuests) {
      setResGuests(v.maxGuests);
    }
  };

  const toggleRoomService = (service: string) => {
    setRsServices((prev) =>
      prev.includes(service)
        ? prev.length > 1
          ? prev.filter((item) => item !== service)
          : prev
        : [...prev, service]
    );
  };

  const activeCta = useMemo(() => {
    if (receptionTab === "reservation") {
      return {
        label: "Kirim Reservasi Unit via WhatsApp",
        href: buildReceptionReservationUrl({
          villa: activeVilla,
          checkIn: resCheckIn,
          checkOut: resCheckOut,
          nights: resNights,
          guests: resGuests,
          guestName: resGuestName,
          notes: resNotes,
        }),
      };
    }
    if (receptionTab === "room-service") {
      return {
        label: "Pesan Pelayanan Kamar via WhatsApp",
        href: buildRoomServiceUrl({
          villaName: rsVillaName,
          unitNumber: rsUnitNo,
          services: rsServices,
          requestedTime: rsTime,
          guestName: rsGuestName,
          notes: rsNotes,
        }),
      };
    }
    if (receptionTab === "restaurant") {
      return {
        label: "Reservasi Meja Restoran via WhatsApp",
        href: buildRestaurantTableUrl({
          zone: restZone,
          date: restDate,
          session: restSession,
          seats: restSeats,
          guestName: restGuestName,
          notes: restNotes,
        }),
      };
    }
    return {
      label: "Hubungi Concierge via WhatsApp",
      href: buildConciergeInquiryUrl({
        topic: concTopic,
        guestName: concName,
        message: concMessage,
      }),
    };
  }, [
    receptionTab,
    activeVilla,
    resCheckIn,
    resCheckOut,
    resNights,
    resGuests,
    resGuestName,
    resNotes,
    rsVillaName,
    rsUnitNo,
    rsServices,
    rsTime,
    rsGuestName,
    rsNotes,
    restZone,
    restDate,
    restSession,
    restSeats,
    restGuestName,
    restNotes,
    concTopic,
    concName,
    concMessage,
  ]);

  const isDarkInk = hudTheme === "dark";

  // Solid adaptive Swiss-minimalist surfaces (ZERO backdrop-blur!)
  const surfaceClass = isDarkInk
    ? "bg-[#F6F4EC] text-[#0C1219] border-[#0C1219]/20"
    : "bg-[#0B1119] text-[#F6F4EC] border-[#F6F4EC]/20";
  const hairlineClass = isDarkInk
    ? "border-[#0C1219]/15"
    : "border-[#F6F4EC]/15";
  const inputUnderlineClass = isDarkInk
    ? "bg-transparent text-[#0C1219] placeholder:text-[#0C1219]/35 border-b border-[#0C1219]/30 focus:border-[#0C1219]"
    : "bg-transparent text-[#F6F4EC] placeholder:text-[#F6F4EC]/35 border-b border-[#F6F4EC]/30 focus:border-[#F6F4EC]";
  const activePillClass = isDarkInk
    ? "bg-[#0C1219] text-[#F6F4EC] border-[#0C1219]"
    : "bg-[#F6F4EC] text-[#0C1219] border-[#F6F4EC]";
  const inactivePillClass = isDarkInk
    ? "bg-transparent text-[#0C1219]/75 border-[#0C1219]/22 hover:border-[#0C1219]/60 hover:text-[#0C1219]"
    : "bg-transparent text-[#F6F4EC]/75 border-[#F6F4EC]/22 hover:border-[#F6F4EC]/60 hover:text-[#F6F4EC]";
  const primaryCtaClass = isDarkInk
    ? "bg-[#0C1219] text-[#F6F4EC] hover:bg-[#1E2936]"
    : "bg-[#F6F4EC] text-[#0C1219] hover:bg-[#E4E0D4]";

  const colorSchemeStyle = {
    colorScheme: isDarkInk ? ("light" as const) : ("dark" as const),
  };

  const renderDrawerContent = () => (
    <>
      {/* Editorial Header */}
      <div
        className={`shrink-0 px-6 py-4 border-b ${hairlineClass} flex items-center justify-between gap-3`}
      >
        <div>
          <div className="text-[9px] font-mono uppercase tracking-[0.2em] opacity-60">
            PAVILIUN UTAMA · MEJA RESEPSIONIS
          </div>
          <h2 className="mt-0.5 text-[16px] font-medium tracking-[0.01em]">
            Layanan Resepsionis & Concierge
          </h2>
        </div>

        <button
          type="button"
          onClick={closeReceptionHub}
          aria-label="Tutup layanan resepsionis"
          className="w-8 h-8 flex items-center justify-center opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[1.6]" />
        </button>
      </div>

      {/* 4-Service Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label="Pilihan layanan resepsionis"
        className={`shrink-0 grid grid-cols-4 border-b ${hairlineClass}`}
      >
        {SERVICE_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = receptionTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setReceptionTab(tab.id)}
              className={`relative py-3 px-1.5 flex flex-col items-center gap-1 text-[9px] font-mono uppercase tracking-[0.1em] transition-opacity cursor-pointer ${
                isActive ? "opacity-100 font-semibold" : "opacity-50 hover:opacity-90"
              }`}
            >
              <Icon className="w-3.5 h-3.5 stroke-[1.6]" />
              <span className="truncate max-w-full">{tab.shortLabel}</span>
              {isActive && (
                <motion.span
                  layoutId="reception-tab-indicator"
                  transition={{ duration: 0.3, ease: SWISS_EASE }}
                  className={`absolute bottom-0 left-2 right-2 h-[1.5px] ${
                    isDarkInk ? "bg-[#0C1219]" : "bg-[#F6F4EC]"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Tab Content */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
        {/* ==================== TAB 1: RESERVASI UNIT ==================== */}
        {receptionTab === "reservation" && (
          <div className="space-y-5">
            <div>
              <div className="text-[9px] font-mono uppercase tracking-[0.18em] opacity-60 mb-2.5">
                01 · Pilih Unit Vila Terapung
              </div>
              <div className="space-y-2">
                {VILLAS.map((v) => {
                  const selected = v.id === resVillaId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleResVillaChange(v.id)}
                      className={`w-full px-3.5 py-2.5 border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        selected ? activePillClass : inactivePillClass
                      }`}
                    >
                      <div>
                        <div className="text-[11px] font-medium">
                          {v.code}. {v.name}
                        </div>
                        <div className="text-[9px] font-mono opacity-70 mt-0.5">
                          {v.areaSqm} M² · {v.capacity}
                        </div>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums font-semibold shrink-0">
                        {v.priceFormatted}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`pt-4 border-t ${hairlineClass} space-y-4`}>
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.16em] opacity-65">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3 h-3 stroke-[1.6]" />
                  Jadwal Menginap
                </span>
                <span className="tabular-nums font-semibold opacity-100">
                  {resNights} Malam
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="flex flex-col gap-1">
                  <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                    Check-in
                  </span>
                  <input
                    type="date"
                    value={resCheckIn}
                    min={todayStr}
                    onChange={(e) => handleResCheckInChange(e.target.value)}
                    style={colorSchemeStyle}
                    className={`w-full py-1.5 text-[12px] font-mono tabular-nums outline-none cursor-pointer ${inputUnderlineClass}`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                    Check-out
                  </span>
                  <input
                    type="date"
                    value={resCheckOut}
                    min={minCheckOut}
                    onChange={(e) => setResCheckOut(e.target.value)}
                    style={colorSchemeStyle}
                    className={`w-full py-1.5 text-[12px] font-mono tabular-nums outline-none cursor-pointer ${inputUnderlineClass}`}
                  />
                </label>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.16em] opacity-70">
                    Jumlah Tamu
                  </div>
                  <div className="text-[9px] font-mono opacity-55">
                    Maks. {activeVilla.maxGuests} Dewasa
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setResGuests((g) => Math.max(1, g - 1))}
                    disabled={resGuests <= 1}
                    aria-label="Kurangi jumlah tamu"
                    className={`w-8 h-8 border ${hairlineClass} flex items-center justify-center disabled:opacity-25 cursor-pointer`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="min-w-[68px] text-center text-[11px] font-mono tabular-nums font-semibold">
                    {resGuests} Dewasa
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setResGuests((g) => Math.min(activeVilla.maxGuests, g + 1))
                    }
                    disabled={resGuests >= activeVilla.maxGuests}
                    aria-label="Tambah jumlah tamu"
                    className={`w-8 h-8 border ${hairlineClass} flex items-center justify-center disabled:opacity-25 cursor-pointer`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className={`pt-4 border-t ${hairlineClass} space-y-3.5`}>
              <label className="flex flex-col gap-1">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  Nama Tamu
                </span>
                <input
                  type="text"
                  value={resGuestName}
                  onChange={(e) => setResGuestName(e.target.value)}
                  placeholder="Misal: Budi Santoso"
                  className={`w-full py-1.5 text-[12px] outline-none ${inputUnderlineClass}`}
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  Catatan Khusus (Opsional)
                </span>
                <input
                  type="text"
                  value={resNotes}
                  onChange={(e) => setResNotes(e.target.value)}
                  placeholder="Misal: Honeymoon setup / late check-in"
                  className={`w-full py-1.5 text-[12px] outline-none ${inputUnderlineClass}`}
                />
              </label>
            </div>

            <div className={`pt-4 border-t ${hairlineClass} font-mono flex items-baseline justify-between`}>
              <span className="text-[10px] uppercase tracking-[0.15em] opacity-70">
                Estimasi ({resNights} Malam)
              </span>
              <span className="text-[16px] font-semibold tabular-nums">
                {formatIdr(resTotalIdr)}
              </span>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: PELAYANAN KAMAR ==================== */}
        {receptionTab === "room-service" && (
          <div className="space-y-5">
            <div className="space-y-3">
              <div className="text-[9px] font-mono uppercase tracking-[0.18em] opacity-60">
                02 · Lokasi Vila yang Ditempati
              </div>
              <div className="flex flex-wrap gap-2">
                {VILLAS.map((v) => {
                  const selected = rsVillaName === v.name;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setRsVillaName(v.name)}
                      className={`px-3 py-1.5 border text-[10px] font-mono tracking-[0.06em] transition-colors cursor-pointer ${
                        selected ? activePillClass : inactivePillClass
                      }`}
                    >
                      {v.shortName}
                    </button>
                  );
                })}
              </div>

              <label className="flex flex-col gap-1 pt-1">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  No. Unit / Vila (Opsional)
                </span>
                <input
                  type="text"
                  value={rsUnitNo}
                  onChange={(e) => setRsUnitNo(e.target.value)}
                  placeholder="Misal: Unit 02 / Sayap Barat"
                  className={`w-full py-1.5 text-[12px] outline-none ${inputUnderlineClass}`}
                />
              </label>
            </div>

            <div className={`pt-4 border-t ${hairlineClass}`}>
              <div className="text-[9px] font-mono uppercase tracking-[0.18em] opacity-60 mb-2.5">
                Pilih Jenis Pelayanan (Bisa Lebih dari Satu)
              </div>
              <div className="flex flex-wrap gap-2">
                {ROOM_SERVICE_OPTIONS.map((service) => {
                  const active = rsServices.includes(service);
                  return (
                    <button
                      key={service}
                      type="button"
                      onClick={() => toggleRoomService(service)}
                      className={`px-3 py-1.5 border text-[11px] transition-colors cursor-pointer ${
                        active ? activePillClass : inactivePillClass
                      }`}
                    >
                      {service}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`pt-4 border-t ${hairlineClass}`}>
              <div className="text-[9px] font-mono uppercase tracking-[0.18em] opacity-60 mb-2.5">
                Waktu Permintaan
              </div>
              <div className="flex flex-wrap gap-2">
                {ROOM_SERVICE_TIMES.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setRsTime(slot)}
                    className={`px-2.5 py-1.5 border text-[10px] font-mono transition-colors cursor-pointer ${
                      rsTime === slot ? activePillClass : inactivePillClass
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div className={`pt-4 border-t ${hairlineClass} space-y-3.5`}>
              <label className="flex flex-col gap-1">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  Nama Tamu
                </span>
                <input
                  type="text"
                  value={rsGuestName}
                  onChange={(e) => setRsGuestName(e.target.value)}
                  placeholder="Nama terdaftar di vila"
                  className={`w-full py-1.5 text-[12px] outline-none ${inputUnderlineClass}`}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  Catatan Tambahan
                </span>
                <input
                  type="text"
                  value={rsNotes}
                  onChange={(e) => setRsNotes(e.target.value)}
                  placeholder="Misal: Alergi makanan / 2 handuk tambahan"
                  className={`w-full py-1.5 text-[12px] outline-none ${inputUnderlineClass}`}
                />
              </label>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: MEJA RESTORAN ==================== */}
        {receptionTab === "restaurant" && (
          <div className="space-y-5">
            <div>
              <div className="text-[9px] font-mono uppercase tracking-[0.18em] opacity-60 mb-2.5">
                03 · Zona Meja Paviliun Utama
              </div>
              <div className="grid grid-cols-2 gap-2">
                {RESTAURANT_ZONES.map((zone) => (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => setRestZone(zone)}
                    className={`px-3 py-2 border text-left text-[11px] transition-colors cursor-pointer ${
                      restZone === zone ? activePillClass : inactivePillClass
                    }`}
                  >
                    {zone}
                  </button>
                ))}
              </div>
            </div>

            <div className={`pt-4 border-t ${hairlineClass} space-y-4`}>
              <label className="flex flex-col gap-1">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  Tanggal Bersantap
                </span>
                <input
                  type="date"
                  value={restDate}
                  min={todayStr}
                  onChange={(e) => setRestDate(e.target.value)}
                  style={colorSchemeStyle}
                  className={`w-full py-1.5 text-[12px] font-mono tabular-nums outline-none cursor-pointer ${inputUnderlineClass}`}
                />
              </label>

              <div>
                <div className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60 mb-2">
                  Sesi Waktu
                </div>
                <div className="space-y-1.5">
                  {RESTAURANT_SESSIONS.map((session) => (
                    <button
                      key={session}
                      type="button"
                      onClick={() => setRestSession(session)}
                      className={`w-full px-3 py-2 border text-left text-[11px] font-mono transition-colors cursor-pointer ${
                        restSession === session
                          ? activePillClass
                          : inactivePillClass
                      }`}
                    >
                      {session}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.16em] opacity-70">
                    Jumlah Kursi
                  </div>
                  <div className="text-[9px] font-mono opacity-55">
                    2 hingga 12 Orang
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRestSeats((s) => Math.max(2, s - 1))}
                    disabled={restSeats <= 2}
                    aria-label="Kurangi jumlah kursi"
                    className={`w-8 h-8 border ${hairlineClass} flex items-center justify-center disabled:opacity-25 cursor-pointer`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="min-w-[66px] text-center text-[11px] font-mono tabular-nums font-semibold">
                    {restSeats} Orang
                  </span>
                  <button
                    type="button"
                    onClick={() => setRestSeats((s) => Math.min(12, s + 1))}
                    disabled={restSeats >= 12}
                    aria-label="Tambah jumlah kursi"
                    className={`w-8 h-8 border ${hairlineClass} flex items-center justify-center disabled:opacity-25 cursor-pointer`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className={`pt-4 border-t ${hairlineClass} space-y-3.5`}>
              <label className="flex flex-col gap-1">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  Nama Tamu
                </span>
                <input
                  type="text"
                  value={restGuestName}
                  onChange={(e) => setRestGuestName(e.target.value)}
                  placeholder="Atas nama reservasi"
                  className={`w-full py-1.5 text-[12px] outline-none ${inputUnderlineClass}`}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  Permintaan Khusus (Opsional)
                </span>
                <input
                  type="text"
                  value={restNotes}
                  onChange={(e) => setRestNotes(e.target.value)}
                  placeholder="Misal: Anniversary setup / menu vegetarian"
                  className={`w-full py-1.5 text-[12px] outline-none ${inputUnderlineClass}`}
                />
              </label>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: BANTUAN INFORMASI ==================== */}
        {receptionTab === "concierge" && (
          <div className="space-y-5">
            <div>
              <div className="text-[9px] font-mono uppercase tracking-[0.18em] opacity-60 mb-2.5">
                04 · Topik Bantuan Concierge
              </div>
              <div className="flex flex-col gap-2">
                {CONCIERGE_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setConcTopic(topic)}
                    className={`w-full px-3.5 py-2 border text-left text-[11px] transition-colors cursor-pointer ${
                      concTopic === topic ? activePillClass : inactivePillClass
                    }`}
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>

            <div className={`pt-4 border-t ${hairlineClass} space-y-3.5`}>
              <label className="flex flex-col gap-1">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  Nama Anda
                </span>
                <input
                  type="text"
                  value={concName}
                  onChange={(e) => setConcName(e.target.value)}
                  placeholder="Nama lengkap"
                  className={`w-full py-1.5 text-[12px] outline-none ${inputUnderlineClass}`}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] opacity-60">
                  Pesan / Pertanyaan Singkat
                </span>
                <textarea
                  rows={3}
                  value={concMessage}
                  onChange={(e) => setConcMessage(e.target.value)}
                  placeholder="Tulis jadwal kedatangan pesawat, jumlah peserta, atau pertanyaan lainnya..."
                  className={`w-full py-1.5 text-[12px] outline-none resize-none ${inputUnderlineClass}`}
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Pinned Primary WhatsApp Handoff Footer */}
      <div
        className={`shrink-0 px-6 py-4 border-t ${hairlineClass}`}
        style={{
          paddingBottom: "max(16px, env(safe-area-inset-bottom))",
        }}
      >
        <a
          href={activeCta.href}
          target="_blank"
          rel="noopener noreferrer"
          className={`w-full min-h-[48px] px-5 flex items-center justify-between gap-3 text-[11px] font-mono font-semibold uppercase tracking-[0.14em] transition-colors duration-200 cursor-pointer ${primaryCtaClass}`}
        >
          <span className="truncate">{activeCta.label}</span>
          <ArrowUpRight className="w-4 h-4 stroke-[1.75] shrink-0" />
        </a>
        <p className="mt-2 text-center text-[9px] font-mono uppercase tracking-[0.14em] opacity-55">
          Resepsionis Labuan Bajo 24 Jam · +{WHATSAPP_CONFIG.phone}
        </p>
      </div>
    </>
  );

  return (
    <AnimatePresence>
      {isReceptionOpen && (
        <>
          {/* Desktop Editorial Slide-Over (Right Edge, 424px, 1px hairline border) */}
          <motion.aside
            key="desktop-reception-sheet"
            aria-label="Layanan Resepsionis The Suntropic Resort"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.42, ease: SWISS_EASE }}
            className={`hidden md:flex fixed inset-y-0 right-0 z-40 w-[424px] flex-col border-l pointer-events-auto transition-colors duration-300 ${surfaceClass}`}
          >
            {renderDrawerContent()}
          </motion.aside>

          {/* Mobile Scrollable Editorial Bottom Sheet */}
          <motion.section
            key="mobile-reception-sheet"
            aria-label="Layanan Resepsionis The Suntropic Resort"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.38, ease: SWISS_EASE }}
            className={`flex md:hidden fixed inset-x-0 bottom-0 z-40 max-h-[82dvh] flex-col border-t pointer-events-auto transition-colors duration-300 ${surfaceClass}`}
          >
            {renderDrawerContent()}
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}
