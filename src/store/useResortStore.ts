import { create } from "zustand";
import {
  getHudThemeFromTime,
  getPhaseFromTime,
  PHASE_SNAP_POINTS,
  type TimePhase,
  wrapTimeProgress,
} from "@/lib/atmosphere";
import {
  getVillaById,
  VILLAS,
  type AnyRoomId,
  type FocusId,
  type VillaId,
} from "@/config/villas.config";
import {
  addDaysToDateString,
  calculateNights,
  getOffsetDateString,
} from "@/config/whatsapp.config";
import type { QualityTier } from "@/lib/gpuDetector";

export type HudTheme = "dark" | "light";
export type ViewMode = "aerial" | "exterior" | "pov";
export type ReceptionServiceTab =
  | "reservation"
  | "room-service"
  | "restaurant"
  | "concierge";

interface ResortState {
  // Continuous 0.0 -> 1.0 solar cycle (read transiently via getState() inside 3D useFrame)
  timeProgress: number;
  targetTimeProgress: number | null;
  activePhase: TimePhase;
  hudTheme: HudTheme;

  // Navigation & First-Person Interior POV state (supports both Grand Pavilion & 3 Hero Villas)
  selectedDestination: FocusId | null;
  selectedVillaId: VillaId | null;
  viewMode: ViewMode;
  activeRoom: AnyRoomId;
  isMobile: boolean;

  // Auto-detected GPU Quality Tier ('high' | 'medium' | 'low') with live FPS downgrade safety net
  qualityTier: QualityTier;

  // Satu Laman booking sheet & stay state
  isBookingOpen: boolean;
  isSheetExpanded: boolean;
  isReceptionOpen: boolean;
  receptionTab: ReceptionServiceTab;
  checkIn: string;
  checkOut: string;
  guests: number;

  // Actions
  setTimeProgress: (value: number, cancelGlide?: boolean) => void;
  snapToPhase: (phase: TimePhase) => void;
  clearTargetTime: () => void;
  selectVilla: (id: VillaId | null) => void;
  selectPavilion: () => void;
  cycleDestination: (direction: 1 | -1) => void;
  cycleVilla: (direction: 1 | -1) => void;
  enterSuitePov: (room?: AnyRoomId) => void;
  setActiveRoom: (room: AnyRoomId) => void;
  exitSuitePov: () => void;
  resetToAerial: () => void;
  setIsMobile: (mobile: boolean) => void;
  setQualityTier: (tier: QualityTier) => void;
  downgradeQualityTier: () => void;
  upgradeQualityTier: () => void;
  setBookingOpen: (open: boolean) => void;
  setSheetExpanded: (expanded: boolean) => void;
  openReceptionHub: (tab?: ReceptionServiceTab) => void;
  setReceptionTab: (tab: ReceptionServiceTab) => void;
  closeReceptionHub: () => void;
  setCheckIn: (dateStr: string) => void;
  setCheckOut: (dateStr: string) => void;
  setGuests: (count: number) => void;
}

const INITIAL_TIME = 0.48;
const DEFAULT_CHECK_IN = getOffsetDateString(1);
const DEFAULT_CHECK_OUT = getOffsetDateString(4);
const INITIAL_QUALITY_TIER: QualityTier = "high";

export const useResortStore = create<ResortState>((set, get) => ({
  timeProgress: INITIAL_TIME,
  targetTimeProgress: null,
  activePhase: getPhaseFromTime(INITIAL_TIME),
  hudTheme: getHudThemeFromTime(INITIAL_TIME),

  selectedDestination: null,
  selectedVillaId: null,
  viewMode: "aerial",
  activeRoom: "bedroom",
  isMobile: false,
  qualityTier: INITIAL_QUALITY_TIER,

  isBookingOpen: false,
  isSheetExpanded: false,
  isReceptionOpen: false,
  receptionTab: "reservation",
  checkIn: DEFAULT_CHECK_IN,
  checkOut: DEFAULT_CHECK_OUT,
  guests: 2,

  setTimeProgress: (value: number, cancelGlide = true) => {
    const clamped = Math.max(0, Math.min(1, value));
    const nextPhase = getPhaseFromTime(clamped);
    const nextTheme = getHudThemeFromTime(clamped);
    const state = get();

    const patch: Partial<ResortState> = {
      timeProgress: clamped,
    };

    if (cancelGlide && state.targetTimeProgress !== null) {
      patch.targetTimeProgress = null;
    }
    if (nextPhase !== state.activePhase) {
      patch.activePhase = nextPhase;
    }
    if (nextTheme !== state.hudTheme) {
      patch.hudTheme = nextTheme;
    }

    set(patch);
  },

  snapToPhase: (phase: TimePhase) => {
    const target = PHASE_SNAP_POINTS[phase];
    set({ targetTimeProgress: wrapTimeProgress(target) });
  },

  clearTargetTime: () => {
    if (get().targetTimeProgress !== null) {
      set({ targetTimeProgress: null });
    }
  },

  selectVilla: (id: VillaId | null) => {
    if (id === null) {
      get().resetToAerial();
      return;
    }

    const state = get();
    const nextVilla = getVillaById(id);
    const clampedGuests = nextVilla
      ? Math.min(nextVilla.maxGuests, Math.max(1, state.guests))
      : state.guests;

    set({
      selectedDestination: id,
      selectedVillaId: id,
      viewMode: "exterior",
      activeRoom: "bedroom",
      isReceptionOpen: false,
      guests: clampedGuests,
    });
  },

  selectPavilion: () => {
    set({
      selectedDestination: "grand-pavilion",
      selectedVillaId: null,
      viewMode: "exterior",
      activeRoom: "reception",
      isBookingOpen: false,
      isSheetExpanded: false,
      isReceptionOpen: false,
    });
  },

  cycleDestination: (direction: 1 | -1) => {
    const current = get().selectedDestination;
    const ids: Array<FocusId | null> = [
      null,
      "grand-pavilion",
      ...VILLAS.map((v) => v.id),
    ];
    const currentIndex = ids.indexOf(current);
    const nextIndex = (currentIndex + direction + ids.length) % ids.length;
    const next = ids[nextIndex];
    if (next === null) {
      get().resetToAerial();
    } else if (next === "grand-pavilion") {
      get().selectPavilion();
    } else {
      get().selectVilla(next);
    }
  },

  cycleVilla: (direction: 1 | -1) => {
    const current = get().selectedVillaId;
    const ids: VillaId[] = VILLAS.map((v) => v.id);
    const currentIndex = current ? ids.indexOf(current) : -1;
    const nextIndex =
      currentIndex < 0
        ? 0
        : (currentIndex + direction + ids.length) % ids.length;
    get().selectVilla(ids[nextIndex]);
  },

  enterSuitePov: (room?: AnyRoomId) => {
    const state = get();
    if (!state.selectedDestination) return;
    const defaultRoom: AnyRoomId =
      state.selectedDestination === "grand-pavilion" ? "reception" : "bedroom";
    set({
      viewMode: "pov",
      activeRoom: room ?? defaultRoom,
      isBookingOpen: false,
      isSheetExpanded: false,
    });
  },

  setActiveRoom: (room: AnyRoomId) => {
    const state = get();
    if (!state.selectedDestination) return;
    set({
      viewMode: "pov",
      activeRoom: room,
    });
  },

  exitSuitePov: () => {
    const state = get();
    set({
      viewMode: state.selectedDestination ? "exterior" : "aerial",
    });
  },

  resetToAerial: () => {
    set({
      selectedDestination: null,
      selectedVillaId: null,
      viewMode: "aerial",
      isBookingOpen: false,
      isSheetExpanded: false,
      isReceptionOpen: false,
    });
  },

  setIsMobile: (mobile: boolean) => {
    if (get().isMobile !== mobile) {
      set({ isMobile: mobile });
    }
  },

  setQualityTier: (_tier: QualityTier) => {
    set({ qualityTier: "high" });
  },

  downgradeQualityTier: () => {
    // Locked to full Phase 9 'high' quality (no auto-downgrade)
  },

  upgradeQualityTier: () => {
    if (get().qualityTier !== "high") {
      set({ qualityTier: "high" });
    }
  },

  setBookingOpen: (open: boolean) => {
    set({
      isBookingOpen: open,
      isSheetExpanded: open,
      ...(open ? { isReceptionOpen: false } : {}),
    });
  },

  setSheetExpanded: (expanded: boolean) => {
    set({
      isSheetExpanded: expanded,
      isBookingOpen: expanded,
      ...(expanded ? { isReceptionOpen: false } : {}),
    });
  },

  openReceptionHub: (tab?: ReceptionServiceTab) => {
    set((state) => ({
      isReceptionOpen: true,
      receptionTab: tab ?? state.receptionTab,
      isBookingOpen: false,
      isSheetExpanded: false,
    }));
  },

  setReceptionTab: (tab: ReceptionServiceTab) => {
    set({ receptionTab: tab });
  },

  closeReceptionHub: () => {
    set({ isReceptionOpen: false });
  },

  setCheckIn: (dateStr: string) => {
    if (!dateStr) return;
    const { checkOut } = get();
    const nights = calculateNights(dateStr, checkOut);
    const validCheckOut =
      checkOut <= dateStr || nights < 1
        ? addDaysToDateString(dateStr, 1)
        : checkOut;
    set({ checkIn: dateStr, checkOut: validCheckOut });
  },

  setCheckOut: (dateStr: string) => {
    if (!dateStr) return;
    const { checkIn } = get();
    const validCheckOut =
      dateStr <= checkIn ? addDaysToDateString(checkIn, 1) : dateStr;
    set({ checkOut: validCheckOut });
  },

  setGuests: (count: number) => {
    const villa = getVillaById(get().selectedVillaId);
    const max = villa ? villa.maxGuests : 6;
    const clamped = Math.max(1, Math.min(max, Math.round(count)));
    set({ guests: clamped });
  },
}));
