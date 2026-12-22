"use client";

import dynamic from "next/dynamic";
import { ResortHUD } from "@/components/hud/ResortHUD";

const ResortCanvas = dynamic(
  () =>
    import("@/components/canvas/ResortCanvas").then((mod) => mod.ResortCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 h-dvh w-screen bg-[#0B1016] flex items-center justify-center">
        <div className="border border-[#F6F5F0] px-5 py-3 text-[11px] font-mono uppercase tracking-[0.2em] text-[#F6F5F0]">
          Initializing Procedural Lagoon...
        </div>
      </div>
    ),
  }
);

export function ResortExperience() {
  return (
    <main className="relative h-dvh w-screen overflow-hidden">
      <ResortCanvas />
      <ResortHUD />
    </main>
  );
}
