import type { VillaConfig } from "./villas.config";

export const WHATSAPP_CONFIG = {
  phone: "6288217872159",
  resortName: "The Suntropic Resort Labuan Bajo",
  location: "Labuan Bajo, Flores, NTT",
} as const;

/**
 * Formats an Indonesian Rupiah integer using clean dot thousand separators.
 * Example: 18600000 -> "Rp 18.600.000"
 */
export function formatIdr(amount: number): string {
  const rounded = Math.max(0, Math.round(amount));
  const formatted = rounded
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `Rp ${formatted}`;
}

export function getOffsetDateString(daysFromToday: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysFromToday);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return getOffsetDateString(days);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  dt.setDate(dt.getDate() + days);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function calculateNights(checkIn: string, checkOut: string): number {
  const [y1, m1, d1] = checkIn.split("-").map(Number);
  const [y2, m2, d2] = checkOut.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 1;
  const start = Date.UTC(y1, m1 - 1, d1);
  const end = Date.UTC(y2, m2 - 1, d2);
  const diffDays = Math.round((end - start) / 86_400_000);
  return Math.max(1, diffDays);
}

/**
 * Formats YYYY-MM-DD into natural Indonesian editorial date (e.g. "21 Des 2026").
 */
export function formatDisplayDateId(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  return `${String(d).padStart(2, "0")} ${months[m - 1] ?? ""} ${y}`;
}

export interface BookingSummaryPayload {
  villa: VillaConfig;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  estimatedTotalIdr: number;
}

/**
 * Generates the authentic Nusantara Indonesian WhatsApp reservation handoff URL
 * routing cleanly to 6288217872159.
 */
export function buildWhatsAppBookingUrl(
  payload: BookingSummaryPayload
): string {
  const { villa, checkIn, nights, guests, estimatedTotalIdr } = payload;
  const totalFormatted = formatIdr(estimatedTotalIdr);

  const lines = [
    `Halo The Suntropic Resort Labuan Bajo, saya tertarik melakukan reservasi setelah menjelajahi tur 3D:`,
    `- Unit: ${villa.code}. ${villa.name}`,
    `- Check-in: ${formatDisplayDateId(checkIn)} (${nights} Malam)`,
    `- Tamu: ${guests} Dewasa`,
    `- Estimasi Total: ${totalFormatted}`,
    `Mohon informasi ketersediaan untuk tanggal tersebut. Terima kasih.`,
  ];

  const encodedText = encodeURIComponent(lines.join("\n"));
  return `https://wa.me/${WHATSAPP_CONFIG.phone}?text=${encodedText}`;
}

export interface ReceptionReservationPayload {
  villa: VillaConfig;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  guestName: string;
  notes: string;
}

export function buildReceptionReservationUrl(
  payload: ReceptionReservationPayload
): string {
  const { villa, checkIn, checkOut, nights, guests, guestName, notes } = payload;
  const totalFormatted = formatIdr(villa.pricePerNightIdr * nights);
  const lines = [
    `Halo Resepsionis ${WHATSAPP_CONFIG.resortName}, saya ingin melakukan *Reservasi Unit Vila*:`,
    `- Nama Tamu: ${guestName.trim() || "(Belum diisi)"}`,
    `- Unit Pilihan: ${villa.code}. ${villa.name} (${villa.priceFormatted}/malam)`,
    `- Check-in: ${formatDisplayDateId(checkIn)}`,
    `- Check-out: ${formatDisplayDateId(checkOut)} (${nights} Malam)`,
    `- Jumlah Tamu: ${guests} Dewasa`,
    `- Estimasi Total: ${totalFormatted}`,
    ...(notes.trim() ? [`- Catatan Khusus: ${notes.trim()}`] : []),
    `Mohon konfirmasi ketersediaan unit tersebut. Terima kasih.`,
  ];
  return `https://wa.me/${WHATSAPP_CONFIG.phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export interface RoomServicePayload {
  villaName: string;
  unitNumber: string;
  services: string[];
  requestedTime: string;
  guestName: string;
  notes: string;
}

export function buildRoomServiceUrl(payload: RoomServicePayload): string {
  const { villaName, unitNumber, services, requestedTime, guestName, notes } =
    payload;
  const unitLabel = unitNumber.trim()
    ? `${villaName} (No. ${unitNumber.trim()})`
    : villaName;
  const lines = [
    `Halo Butler & Resepsionis ${WHATSAPP_CONFIG.resortName}, saya ingin memesan *Pelayanan Kamar (In-Villa Service)*:`,
    `- Nama Tamu: ${guestName.trim() || "(Belum diisi)"}`,
    `- Lokasi Vila: ${unitLabel}`,
    `- Jenis Layanan: ${services.length > 0 ? services.join(", ") : "Pelayanan Umum"}`,
    `- Waktu Permintaan: ${requestedTime}`,
    ...(notes.trim() ? [`- Catatan Tambahan: ${notes.trim()}`] : []),
    `Mohon dibantu penyiapannya. Terima kasih.`,
  ];
  return `https://wa.me/${WHATSAPP_CONFIG.phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export interface RestaurantTablePayload {
  zone: string;
  date: string;
  session: string;
  seats: number;
  guestName: string;
  notes: string;
}

export function buildRestaurantTableUrl(
  payload: RestaurantTablePayload
): string {
  const { zone, date, session, seats, guestName, notes } = payload;
  const lines = [
    `Halo Host Restoran Paviliun Utama ${WHATSAPP_CONFIG.resortName}, saya ingin *Reservasi Meja Restoran*:`,
    `- Nama Tamu: ${guestName.trim() || "(Belum diisi)"}`,
    `- Zona Meja: ${zone}`,
    `- Tanggal: ${formatDisplayDateId(date)}`,
    `- Sesi Waktu: ${session}`,
    `- Jumlah Kursi: ${seats} Orang`,
    ...(notes.trim() ? [`- Permintaan Khusus: ${notes.trim()}`] : []),
    `Mohon konfirmasi ketersediaan meja di Paviliun Utama. Terima kasih.`,
  ];
  return `https://wa.me/${WHATSAPP_CONFIG.phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export interface ConciergeInquiryPayload {
  topic: string;
  guestName: string;
  message: string;
}

export function buildConciergeInquiryUrl(
  payload: ConciergeInquiryPayload
): string {
  const { topic, guestName, message } = payload;
  const lines = [
    `Halo Concierge ${WHATSAPP_CONFIG.resortName}, saya memerlukan *Bantuan Informasi Resort*:`,
    `- Nama: ${guestName.trim() || "(Belum diisi)"}`,
    `- Topik: ${topic}`,
    ...(message.trim()
      ? [`- Pertanyaan / Pesan: ${message.trim()}`]
      : [
          `- Mohon informasi lebih lanjut mengenai layanan ${topic} di Labuan Bajo.`,
        ]),
    `Terima kasih.`,
  ];
  return `https://wa.me/${WHATSAPP_CONFIG.phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}
