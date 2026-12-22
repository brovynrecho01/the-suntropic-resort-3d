# The Suntropic Resort — 100% Procedural 3D Overwater Resort

> An interactive, **zero-external-asset (0 KB `.glb` / `.jpg` / `.png` / `.hdr`)** procedural 3D architectural web experience set in the crystal-clear turquoise waters of **Labuan Bajo, Flores** — featuring a continuous 4-phase solar/lunar atmosphere engine, 10 floating overwater villas, a monumental open-air Grand Central Pavilion, underwater coral reefs, a docked Jet Ski marina, 360° first-person interior POV exploration, and a frictionless **Satu Laman** WhatsApp reservation flow.

[![Live Demo](https://img.shields.io/badge/Live_Demo-suntropic--resort.vercel.app-0D1B2A?style=flat-square&logo=vercel&logoColor=white)](https://suntropic-resort.vercel.app)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React Three Fiber](https://img.shields.io/badge/React_Three_Fiber-v9-111827?style=flat-square&logo=threedotjs&logoColor=white)](https://r3f.docs.pmnd.rs/)
[![Three.js](https://img.shields.io/badge/Three.js-r174-049EF4?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![GLSL Shaders](https://img.shields.io/badge/GLSL-Custom_Shaders-E89D3C?style=flat-square)](https://www.khronos.org/opengl/wiki/OpenGL_Shading_Language)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Zustand](https://img.shields.io/badge/Zustand-5.0-443E38?style=flat-square)](https://zustand.docs.pmnd.rs/)
[![MIT License](https://img.shields.io/badge/License-MIT-2EC4B6?style=flat-square)](./LICENSE)

**Live Production Showcase:** [https://suntropic-resort.vercel.app](https://suntropic-resort.vercel.app)

> **Concept Demo / Portfolio Showcase:** Built under the **Satu Laman** single-page conversion architecture (zero backend or payment gateway required — concluding in a structured client-side WhatsApp concierge handoff). *The Suntropic Resort — Labuan Bajo* is a fictional hospitality brand created for creative engineering & real-time WebGL architectural visualization.

---

## Core Highlights (Zero External Assets — 0 KB `.glb` / `.jpg` / `.hdr`)

Every mesh, material, PBR texture map, normal/bump map, foliage shader, volumetric spotlight beam, and UI emblem in this project is **100% procedurally generated in code** via Three.js primitives, lofted `BufferGeometry`, `LatheGeometry`, `TubeGeometry`, `@react-three/csg`, GLSL shaders, and singleton-cached offscreen HTML5 `<canvas>` textures (`src/lib/proceduralTextures.ts`).

- **Tropical Brutalist Overwater Villas & Floating Clusters (10 Units Total):**
  - **3 Interactive Hero Suites** with complete walkable interiors, exterior inspection cameras, 360° room-by-room POV tours, and WhatsApp booking:
    - **`01. Vila Dermaga Laguna`** *(85 m² · 2 Dewasa)* — Overwater catamaran hammock net, brushed-steel sea ladder (`TubeGeometry`), and natural-stone en-suite shower.
    - **`02. Residensi Cakrawala`** *(145 m² · 2–3 Dewasa)* — CSG L-plan concrete shell, glass-edge CSG infinity pool with cyan underwater LED glow, and 15-louver matte-black steel pergola.
    - **`03. Paviliun Karang`** *(240 m² · 4–6 Dewasa)* — Split-level two-story suite, floating cantilever teak staircase, and rooftop stargazing deck with CSG circular sunken firepit, flickering flames, and rising embers.
  - **7 Cloned Cluster Villas** radiating across **West Lagoon**, **Center Horizon**, and **East Reef** wings — sharing singleton interior geometries and full Dusk/Night lighting (`interiorWarmth`, `poolGlow`, `firepitActive`, and deck corner bollards), all connected by a batched branching `<InstancedMesh>` teak boardwalk network.
- **Grand Central Overwater Pavilion (`Paviliun Utama` — 64m × 42m Open-Air Hub):**
  - Sweeping concave Nusantara-modern timber roof canopy with **zero solid perimeter walls** for 360° ocean sightlines and a wide-open North jetty arrival promenade.
  - **Reception & Official Lobby:** Monolithic travertine & fluted-teak reception counter with dual beveled PMS check-in monitors (`CanvasTexture` `emissiveMap`), organized desk props, sculpted ribbed ceramic orchid vase, flanking stone floor planters, backlit brushed-brass `THE SUNTROPIC` slat screen, concierge desk, brass luggage trolley, and sculpted bouclé/rattan welcome lounges.
  - **Signature Overwater Bar & Live Kitchen:** 12m L-shaped travertine bar, 12 sculpted bar stools, 36 instanced tinted liquor bottles, warm brass pendants, stainless-steel culinary island, glowing grill hearth, and suspended matte-black overhead exhaust range hood.
  - **Grand Restaurant Dining Grid:** 20 beveled solid-teak dining tables on turned pedestals, 96 ergonomic sculpted chairs (splayed teak legs, curved 194° wrap-around rattan backrests, vertex-puffed bouclé cushions), stemmed crystal wine glasses, ceramic plates, and cordless brass table lanterns — all batched in `<InstancedMesh>`.
  - **East-Wing Ocean-Facing Live Music Stage:** Elevated dark-teak stage facing diners with the bay behind the band, complete procedural drum kit, electric piano, acoustic guitar, vocal mic stands, floor monitors, PA stacks, overhead matte-black box-truss, and **8 custom GLSL Fresnel volumetric spotlight cones** (`src/shaders/volumetricBeam.ts`) active at Dusk/Night.
- **4-Phase Continuous Time-of-Day Engine (`Malam` · `Fajar` · `Siang` · `Senja`):**
  - Zero-allocation cyclic atmosphere sampler (`sampleAtmosphere()`) driven via **Zustand transient updates** (`useResortStore.getState()` inside R3F `useFrame`) — **zero React re-renders** during slider scrubbing or smooth solar/lunar glides.
  - Synchronizes Preetham `<Sky>`, calibrated tropical zenith dome, 2,000-star twinkling starfield, lunar disc, dynamic IBL intensity, directional shadows, ocean reflections, cloud tinting, and staggered architectural Dusk/Night lighting.
- **Procedural Labuan Bajo & Komodo Bay Environment:**
  - **Custom Ocean Shader (`ocean.vert.ts` / `ocean.frag.ts`):** Shared deterministic TS/GLSL lagoon bathymetry (`bathymetry.ts`), 4-train Gerstner waves, anti-aliased micro-ripples, Beer-Lambert optical absorption, dual-layer animated Voronoi caustics, Schlick Fresnel reflections, solar/lunar glitter, and crystal-clear shallow water transparency (`0.36–0.58` alpha over shallow reefs ramping to `0.94–0.96` in deep outer water).
  - **Underwater Coral Reef Ecosystem (`CoralReef.tsx`):** 4 instanced coral archetypes (displaced reef limestone boulders, scalloped *Acropora* table corals, meandering-groove brain domes, multi-forked staghorn/sea fans) with porous coral limestone bump maps plus 42 animated orbiting miniature tropical reef fish.
  - **Iconic Flores Horizon:** Sculpted volcanic savanna ridge islands (Padar/Komodo/Rinca silhouettes), two lofted 22m two-tone **Indonesian Phinisi Schooners** with billowing wind-bellied canvas sails, rigging, portholes, and night mast lanterns, plus drifting procedural cumulus clouds (`<Clouds>` backed by an in-memory canvas sprite).
  - **Docked Water Sports Jet Ski Marina (`JetSkiDock.tsx`):** Sloped brushed-steel & teak boarding gangway descending to a modular dark-slate floating pontoon with 4 drive-on roller cradles, cleats, life-vest rack, coiled rope, bollards, and **4 glossy clearcoat procedural Jet Skis** moored with sagging catenary ropes and buoyant wave bobbing.
- **Botanical & Interior Realism + 360° First-Person POV:**
  - Ring-scarred coconut palms (`1024×1024` fibrous bark PBR, husk crownshafts, V-folded venation leaflets with `three-custom-shader-material` wind sway & subsurface scattering) and velvety multi-petal *Kamboja* & *Bougainvillea* blooms.
  - Full suite interiors featuring sculpted non-boxy pillows & draped linen duvets, puffed bouclé lounge sofas, mid-century curved rattan chairs, Flores Ikat rugs, sheer breeze-swaying curtains, and en-suite spa bathrooms with 48-segment carved travertine soaking tubs & brushed-brass gooseneck fillers.
  - **360° First-Person POV Exploration:** Step inside any of the 3 Hero Villas (`Kamar Tidur`, `Ruang Santai`, `Kamar Mandi`, `Teras`) or the Grand Pavilion (`Resepsionis`, `Bar & Live Kitchen`, `Area Restoran`, `Panggung Musik`) with natural drag/swipe head-turn look-around (`camera.near = 0.05`).
- **Seamless Swiss Minimalist Boxless HUD & WhatsApp Conversion Layer:**
  - Zero glassmorphism (`backdrop-blur` forbidden), adaptive solid contrast (`hudTheme` dark ink for Dawn/Noon, light ink for Dusk/Night), semantic sun-tropical SVG logo (`SuntropicLogo.tsx`), Framer Motion editorial typography, imperative zero-re-render 3D label projection (`VillaMarker3D.tsx`), and an on-demand Desktop slide-over / Mobile bottom sheet generating a structured Indonesian **WhatsApp Handoff URL** (`whatsapp.config.ts`).

---

## Architecture Overview

```mermaid
flowchart TD
    UI["Swiss Minimalist Boxless HUD<br/>(TopBar · TimeSlider · ResortHUD · BookingDrawer)"]
    Store["useResortStore (Zustand)<br/>timeProgress · selectedDestination · viewMode · activeRoom · booking"]
    Atmo["sampleAtmosphere(timeProgress)<br/>Zero-Allocation Cyclic 4-Phase Engine"]
    Tex["proceduralTextures.ts & proceduralFurniture.ts<br/>Singleton Offscreen Canvas PBR & Shared GPU Buffers"]
    Canvas["R3F Canvas & SceneManager<br/>60 FPS useFrame Transient Reads · Camera Fly-To & 360° POV"]
    Env["Environment & Shaders<br/>OceanWater (GLSL) · CoralReef · SeabedSand · TropicalClouds · Phinisi"]
    Arch["Procedural Architecture (InstancedMesh + CSG)<br/>GrandPavilionHub (GLSL Beams) · JettyDock · JetSkiDock · 10 Villas"]
    WA["WhatsApp Handoff URL<br/>https://wa.me/6288217872159?text=..."]

    UI -->|"User scrub / nav / room / dates"| Store
    Store -->|"hudTheme / activePhase / viewMode"| UI
    Store -->|"getState() in useFrame (0 re-renders)"| Canvas
    Canvas --> Atmo
    Atmo --> Env
    Atmo --> Arch
    Tex --> Env
    Tex --> Arch
    Store -->|"Structured stay payload"| WA
```

---

## Project Directory Structure

```text
.
├── LICENSE
├── README.md
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── tsconfig.json
├── public/
│   └── favicon.svg
└── src/
    ├── app/
    │   ├── globals.css
    │   ├── icon.svg
    │   ├── layout.tsx
    │   └── page.tsx
    ├── components/
    │   ├── ResortExperience.tsx
    │   ├── canvas/
    │   │   ├── ResortCanvas.tsx
    │   │   ├── SceneManager.tsx
    │   │   ├── architecture/
    │   │   │   ├── GrandPavilionHub.tsx
    │   │   │   ├── JetSkiDock.tsx
    │   │   │   ├── JettyDock.tsx
    │   │   │   ├── primitives/
    │   │   │   │   ├── BollardLight.tsx
    │   │   │   │   ├── ConcreteWall.tsx
    │   │   │   │   ├── SunLounger.tsx
    │   │   │   │   ├── TeakDeck.tsx
    │   │   │   │   └── VillaInterior.tsx
    │   │   │   └── villas/
    │   │   │       ├── CoralPavilionVilla.tsx
    │   │   │       ├── HorizonPoolVilla.tsx
    │   │   │       ├── LagoonDeckVilla.tsx
    │   │   │       └── useVillaInteraction.ts
    │   │   ├── effects/
    │   │   │   └── PostEffects.tsx
    │   │   ├── environment/
    │   │   │   ├── AtmosphereController.tsx
    │   │   │   ├── CoralReef.tsx
    │   │   │   ├── LabuanBajoBackdrop.tsx
    │   │   │   ├── LagoonSiteBeacons.tsx
    │   │   │   ├── OceanWater.tsx
    │   │   │   ├── PhinisiSchooner.tsx
    │   │   │   ├── SeabedSand.tsx
    │   │   │   └── TropicalClouds.tsx
    │   │   └── vegetation/
    │   │       ├── PalmTree.tsx
    │   │       └── TropicalBush.tsx
    │   └── hud/
    │       ├── BookingDrawer.tsx
    │       ├── ResortHUD.tsx
    │       ├── SuntropicLogo.tsx
    │       ├── TimeSlider.tsx
    │       ├── TopBar.tsx
    │       └── VillaMarker3D.tsx
    ├── config/
    │   ├── villas.config.ts
    │   └── whatsapp.config.ts
    ├── lib/
    │   ├── atmosphere.ts
    │   ├── bathymetry.ts
    │   ├── markerRegistry.ts
    │   ├── proceduralFurniture.ts
    │   └── proceduralTextures.ts
    ├── shaders/
    │   ├── foliageSSS.ts
    │   ├── ocean.frag.ts
    │   ├── ocean.vert.ts
    │   └── volumetricBeam.ts
    └── store/
        └── useResortStore.ts
```

---

## Tech Stack

| Category | Package / Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Framework** | `next` / `react` / `react-dom` | `15.2+` / `19.0` | App Router, static prerendering & client WebGL hydration |
| **Language** | `typescript` | `5.7.3` | Strict typing across 3D configs, shaders, and UI state |
| **3D Engine** | `three` / `@react-three/fiber` / `@react-three/drei` | `0.174` / `9.0` / `10.0` | Procedural geometry, instancing, sky, clouds & camera controls |
| **Procedural Modeling & Shaders** | `@react-three/csg` / `three-custom-shader-material` | `4.0` / `6.4` | CSG boolean architecture/pools & PBR wind/SSS foliage shaders |
| **Post-Processing** | `@react-three/postprocessing` / `postprocessing` / `n8ao` | `3.2.2` / `6.39.6` / `2.1.2` | Adaptive desktop N8AO, selective HDR bloom & ACES Filmic tone mapping |
| **State Management** | `zustand` | `5.0.3` | Transient `useFrame` 3D state reads + reactive HUD/booking state |
| **Styling & Motion** | `tailwindcss` (`@tailwindcss/postcss`) / `framer-motion` / `lucide-react` | `4.0` / `15.0.3` / `0.475` | Seamless Swiss Minimalist HUD, editorial motion & crisp icons |

---

## Getting Started

### Prerequisites
- **Node.js** `18.18+` (or `20+` LTS recommended)
- **npm** `9+`

### Installation & Local Development

```bash
# 1. Clone the repository
git clone https://github.com/brovynrecho01/the-suntropic-resort-3d.git
cd the-suntropic-resort-3d

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to explore the resort.

### Production Build

```bash
# Compile, lint, type-check, and prerender static assets
npm run build

# Serve the optimized production bundle locally
npm run start
```

---

## License & Author

- **License:** Distributed under the [MIT License](./LICENSE).
- **Author:** **Ahmad Syafii** ([@brovynrecho01](https://github.com/brovynrecho01)) — *AI System Architect & Creative Engineer · Satu Laman Studio*.
- **Disclaimer:** *The Suntropic Resort — Labuan Bajo* is a fictional hospitality brand created strictly as a procedural WebGL & real-time 3D web engineering portfolio showcase.
