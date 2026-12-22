"use client";

import { useCallback, useEffect } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import type { VillaId } from "@/config/villas.config";
import { useResortStore } from "@/store/useResortStore";

/**
 * Shared 3D interactive pointer handlers for villa groups:
 * - Click focuses the camera on the clicked villa (ignored while already inside POV look-around)
 * - Hover toggles pointer cursor cleanly and restores default on unmount
 */
export function useVillaInteraction(villaId: VillaId) {
  useEffect(() => {
    return () => {
      if (typeof document !== "undefined") {
        document.body.style.cursor = "auto";
      }
    };
  }, []);

  const onClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      const store = useResortStore.getState();
      if (store.viewMode === "pov") return;
      e.stopPropagation();
      store.selectVilla(villaId);
    },
    [villaId]
  );

  const onPointerOver = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (useResortStore.getState().viewMode === "pov") return;
    e.stopPropagation();
    if (typeof document !== "undefined") {
      document.body.style.cursor = "pointer";
    }
  }, []);

  const onPointerOut = useCallback(() => {
    if (typeof document !== "undefined") {
      document.body.style.cursor = "auto";
    }
  }, []);

  return { onClick, onPointerOver, onPointerOut };
}
