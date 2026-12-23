"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  GRAND_PAVILION,
  VILLAS,
  type FocusId,
} from "@/config/villas.config";
import { villaMarkerElements, type MarkerKey } from "@/lib/markerRegistry";
import { useResortStore } from "@/store/useResortStore";

interface MarkerEntry {
  id: FocusId;
  code: string;
  label: string;
  ariaLabel: string;
  position: [number, number, number];
  markerHeight: number;
}

const RECEPTION_MARKER_WORLD: [number, number, number] = [
  GRAND_PAVILION.position[0],
  3.15,
  GRAND_PAVILION.position[2] + 13.95,
];

const MARKERS: MarkerEntry[] = [
  {
    id: GRAND_PAVILION.id,
    code: GRAND_PAVILION.code,
    label: GRAND_PAVILION.shortName,
    ariaLabel: `Jelajahi ${GRAND_PAVILION.name}`,
    position: GRAND_PAVILION.position,
    markerHeight: GRAND_PAVILION.markerHeight,
  },
  ...VILLAS.map((v) => ({
    id: v.id as FocusId,
    code: v.code,
    label: v.shortName,
    ariaLabel: `Jelajahi ${v.name}`,
    position: v.position,
    markerHeight: v.markerHeight,
  })),
];

/**
 * Runs inside <Canvas> — projects the Grand Pavilion & 3 Hero Villa coordinates to viewport pixels
 * every frame via imperative DOM transform updates (zero React re-renders).
 * Automatically hides markers during First-Person POV interior exploration.
 */
export function VillaMarkerProjector() {
  const { camera, size } = useThree();
  const projVecRef = useRef(new THREE.Vector3());

  useFrame(() => {
    const { viewMode, selectedDestination, isReceptionOpen } =
      useResortStore.getState();
    const v = projVecRef.current;
    const width = size.width;
    const height = size.height;

    for (const marker of MARKERS) {
      const el = villaMarkerElements.get(marker.id);
      if (!el) continue;

      if (viewMode === "pov") {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        continue;
      }

      v.set(marker.position[0], marker.markerHeight * 0.62, marker.position[2]);
      v.project(camera);

      const isInFront = v.z > -1 && v.z < 1;
      if (!isInFront) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        continue;
      }

      const x = (v.x * 0.5 + 0.5) * width;
      const y = (-v.y * 0.5 + 0.5) * height;

      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.style.opacity = "1";
      el.style.pointerEvents = "auto";
    }

    // Interactive 3D Receptionist Desk Marker (visible when inspecting or exploring Paviliun Utama)
    const recEl = villaMarkerElements.get("reception-desk");
    if (recEl) {
      const showReceptionMarker =
        selectedDestination === "grand-pavilion" && !isReceptionOpen;

      if (!showReceptionMarker) {
        recEl.style.opacity = "0";
        recEl.style.pointerEvents = "none";
      } else {
        v.set(
          RECEPTION_MARKER_WORLD[0],
          RECEPTION_MARKER_WORLD[1],
          RECEPTION_MARKER_WORLD[2]
        );
        v.project(camera);
        const isInFront =
          v.z > -1 &&
          v.z < 1 &&
          v.x >= -0.92 &&
          v.x <= 0.92 &&
          v.y >= -0.82 &&
          v.y <= 0.88;

        if (!isInFront) {
          recEl.style.opacity = "0";
          recEl.style.pointerEvents = "none";
        } else {
          const x = (v.x * 0.5 + 0.5) * width;
          const y = (-v.y * 0.5 + 0.5) * height;
          recEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
          recEl.style.opacity = "1";
          recEl.style.pointerEvents = "auto";
        }
      }
    }
  });

  return null;
}

/**
 * Boxless Floating Editorial 3D Resort Labels (z-10, cleanly underneath HUD controls).
 * Uses floating typography + single vertical hairline stem & anchor dot — ZERO rectangular boxes.
 */
export function VillaMarkerOverlay() {
  const hudTheme = useResortStore((s) => s.hudTheme);
  const selectedDestination = useResortStore((s) => s.selectedDestination);
  const selectVilla = useResortStore((s) => s.selectVilla);
  const selectPavilion = useResortStore((s) => s.selectPavilion);
  const openReceptionHub = useResortStore((s) => s.openReceptionHub);

  const isDarkInk = hudTheme === "dark";
  const inkClass = isDarkInk
    ? "text-[#0C1219] [text-shadow:0_1px_10px_rgba(246,245,240,0.85)]"
    : "text-[#F6F4EC] [text-shadow:0_1px_12px_rgba(6,12,22,0.9)]";
  const stemClass = isDarkInk ? "bg-[#0C1219]" : "bg-[#F6F4EC]";

  const registerMarker = (key: MarkerKey) => (node: HTMLDivElement | null) => {
    if (node) {
      villaMarkerElements.set(key, node);
    } else {
      villaMarkerElements.delete(key);
    }
  };

  return (
    <div
      aria-label="Penanda Kawasan 3D"
      className="fixed inset-0 z-10 pointer-events-none overflow-hidden select-none"
    >
      {MARKERS.map((marker) => {
        const isSelected = selectedDestination === marker.id;

        return (
          <div
            key={marker.id}
            ref={registerMarker(marker.id)}
            style={{ opacity: 0, willChange: "transform" }}
            className="fixed top-0 left-0 flex flex-col items-center"
          >
            <button
              type="button"
              onClick={() => {
                if (marker.id === "grand-pavilion") {
                  selectPavilion();
                } else {
                  selectVilla(marker.id);
                }
              }}
              aria-label={marker.ariaLabel}
              className={`group flex items-center gap-1.5 pb-1.5 text-[10px] font-mono uppercase tracking-[0.18em] whitespace-nowrap transition-opacity duration-200 cursor-pointer ${inkClass} ${
                isSelected
                  ? "opacity-100 font-semibold"
                  : "opacity-85 hover:opacity-100"
              }`}
            >
              <span className="font-semibold">{marker.code}</span>
              <span className="opacity-45">·</span>
              <span>{marker.label}</span>
            </button>
            <div className={`w-px h-5 ${stemClass} opacity-75`} />
            <div className={`w-1.5 h-1.5 rounded-full ${stemClass}`} />
          </div>
        );
      })}

      {/* Interactive 3D Receptionist Desk Marker (opens 4-Service Receptionist Hub) */}
      <div
        ref={registerMarker("reception-desk")}
        style={{ opacity: 0, willChange: "transform" }}
        className="fixed top-0 left-0 flex flex-col items-center"
      >
        <button
          type="button"
          onClick={() => openReceptionHub("reservation")}
          aria-label="Buka Layanan Resepsionis (4 Menu)"
          className={`group flex items-center gap-1.5 pb-1.5 text-[10px] font-mono uppercase tracking-[0.18em] whitespace-nowrap transition-opacity duration-200 cursor-pointer opacity-95 hover:opacity-100 ${inkClass}`}
        >
          <span className="font-semibold">RESEPSIONIS</span>
          <span className="opacity-45">·</span>
          <span>LAYANAN TAMU →</span>
        </button>
        <div className={`w-px h-5 ${stemClass} opacity-75`} />
        <div className={`w-2 h-2 rounded-full ${stemClass}`} />
      </div>
    </div>
  );
}
