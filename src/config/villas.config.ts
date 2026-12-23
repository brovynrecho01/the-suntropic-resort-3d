export type VillaId = "lagoon-deck" | "horizon-pool" | "coral-pavilion";
export type HubId = "grand-pavilion";
export type FocusId = VillaId | HubId;

export type RoomId = "bedroom" | "living" | "bathroom" | "terrace";
export type PavilionRoomId =
  | "reception"
  | "bar-kitchen"
  | "restaurant"
  | "stage";
export type AnyRoomId = RoomId | PavilionRoomId;

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export interface RoomPovPreset {
  position: [number, number, number];
  lookAt: [number, number, number];
  label: string;
}

export interface VillaConfig {
  id: VillaId;
  code: string;
  name: string;
  shortName: string;
  narrative: string;
  areaSqm: number;
  capacity: string;
  maxGuests: number;
  defaultGuests: number;
  pricePerNightIdr: number;
  priceFormatted: string;
  position: [number, number, number];
  platformSize: [number, number];
  markerHeight: number;
  features: string[];
  cameraDesktop: CameraPreset;
  cameraMobile: CameraPreset;
  povRooms: Record<RoomId, RoomPovPreset>;
}

export interface GrandPavilionConfig {
  id: HubId;
  code: string;
  name: string;
  shortName: string;
  areaLabel: string;
  narrative: string;
  position: [number, number, number];
  markerHeight: number;
  cameraDesktop: CameraPreset;
  cameraMobile: CameraPreset;
  povRooms: Record<PavilionRoomId, RoomPovPreset>;
}

export interface ClusterCloneSpec {
  key: string;
  tier: VillaId;
  wing: "west" | "center" | "east";
  position: [number, number, number];
  rotationY: number;
  platformSize: [number, number];
}

export const ROOM_ORDER: RoomId[] = [
  "bedroom",
  "living",
  "bathroom",
  "terrace",
];

export const PAVILION_ROOM_ORDER: PavilionRoomId[] = [
  "reception",
  "bar-kitchen",
  "restaurant",
  "stage",
];

export const RESORT_META = {
  name: "THE SUNTROPIC RESORT",
  wordmark: "THE SUNTROPIC",
  location: "LABUAN BAJO, FLORES — 08°29'S 119°53'E · CONCEPT DEMO",
  locationShort: "LABUAN BAJO · FLORES — 08°29'S 119°53'E",
  eyebrow: "ARSITEKTUR MARITIM NUSANTARA",
  headline:
    "Di Antara Biru Laut Flores dan Siluet Bukit Savana, Waktu Melambat dengan Sendirinya.",
  subcopy:
    "Jelajahi Paviliun Utama terbuka tanpa sekat dan gugusan vila terapung di atas perairan jernih Labuan Bajo, melangkah ke ruang dalamnya, dan rasakan peralihan cahaya dari fajar hingga malam.",
} as const;

export const OVERVIEW_CAMERA: {
  desktop: CameraPreset;
  mobile: CameraPreset;
} = {
  desktop: {
    position: [36, 25, 48],
    target: [-4, 1.5, -5],
  },
  mobile: {
    position: [44, 34, 65],
    target: [-4, 1.5, -5],
  },
};

export const GRAND_PAVILION: GrandPavilionConfig = {
  id: "grand-pavilion",
  code: "HUB",
  name: "Paviliun Utama The Suntropic",
  shortName: "Paviliun Utama",
  areaLabel: "2.310 M² · KANOPI KERANG 360°",
  narrative:
    "Landmark elips terapung beratap kanopi kerang asimetris dengan siluet jerami alang-alang dan struktur kantilever terbuka—memadukan resepsionis layanan penuh, bar, live kitchen, restoran tepi laut, dan panggung musik senja.",
  position: [-22, 0, 30],
  markerHeight: 19.2,
  cameraDesktop: {
    position: [22, 18.5, 62],
    target: [-21, 3.2, 29],
  },
  cameraMobile: {
    position: [30, 24.0, 72],
    target: [-21, 2.4, 29],
  },
  povRooms: {
    reception: {
      position: [-23.4, 2.55, 39.8],
      lookAt: [-21.6, 2.18, 44.2],
      label: "Resepsionis",
    },
    "bar-kitchen": {
      position: [-33.6, 2.55, 31.6],
      lookAt: [-41.2, 2.35, 27.6],
      label: "Bar & Live Kitchen",
    },
    restaurant: {
      position: [-22.0, 2.55, 35.6],
      lookAt: [-11.5, 2.45, 27.8],
      label: "Area Restoran",
    },
    stage: {
      position: [-10.2, 2.55, 28.4],
      lookAt: [-0.2, 2.65, 28.4],
      label: "Panggung Musik",
    },
  },
};

export const VILLAS: VillaConfig[] = [
  {
    id: "lagoon-deck",
    code: "01",
    name: "Vila Dermaga Laguna",
    shortName: "Dermaga Laguna",
    narrative:
      "Mengapung tepat di atas karang dangkal berair toska. Dilengkapi jaring santai di atas ombak, tangga baja langsung menuju laut, serta kamar mandi batu alam yang terbuka pada angin Flores.",
    areaSqm: 85,
    capacity: "2 Dewasa",
    maxGuests: 2,
    defaultGuests: 2,
    pricePerNightIdr: 6_200_000,
    priceFormatted: "Rp 6.200.000",
    position: [-18, 0, -4],
    platformSize: [6.8, 5.8],
    markerHeight: 8.6,
    features: [
      "Jaring santai terapung di atas laguna",
      "Tangga baja brushed steel langsung ke laut",
      "Kamar mandi privat batu alam & bak rendam travertine",
    ],
    cameraDesktop: {
      position: [-27.4, 5.8, 8.8],
      target: [-17.6, 2.2, -4.0],
    },
    cameraMobile: {
      position: [-29.2, 7.2, 11.8],
      target: [-18.0, 0.9, -4.0],
    },
    povRooms: {
      bedroom: {
        position: [-16.45, 2.8, -3.95],
        lookAt: [-18.0, 2.28, -5.25],
        label: "Kamar Tidur",
      },
      living: {
        position: [-16.25, 2.8, -3.5],
        lookAt: [-18.4, 2.18, -3.6],
        label: "Ruang Santai",
      },
      bathroom: {
        position: [-19.25, 2.8, -3.95],
        lookAt: [-20.15, 2.35, -5.35],
        label: "Kamar Mandi",
      },
      terrace: {
        position: [-17.55, 2.8, -1.75],
        lookAt: [-17.8, 1.75, 1.2],
        label: "Teras",
      },
    },
  },
  {
    id: "horizon-pool",
    code: "02",
    name: "Residensi Cakrawala",
    shortName: "Cakrawala",
    narrative:
      "Kolam renang tanpa batas bertepi kaca yang menyatu dengan garis laut Labuan Bajo. Kisi-kisi pergola meneduhkan teras kayu jati di siang hari, sebelum lampu kolam menyala hangat menyambut senja.",
    areaSqm: 145,
    capacity: "2–3 Dewasa",
    maxGuests: 3,
    defaultGuests: 2,
    pricePerNightIdr: 9_800_000,
    priceFormatted: "Rp 9.800.000",
    position: [0, 0, -14],
    platformSize: [9.2, 7.6],
    markerHeight: 9.0,
    features: [
      "Denah L beton ekspos & kisi-kisi pergola baja",
      "Kolam infinity bertepi kaca dengan LED malam",
      "Kamar mandi spa & bak rendam batu alam",
    ],
    cameraDesktop: {
      position: [-10.8, 6.8, -0.2],
      target: [0.4, 2.2, -14.2],
    },
    cameraMobile: {
      position: [-12.2, 8.6, 3.8],
      target: [0.0, 0.8, -14.0],
    },
    povRooms: {
      bedroom: {
        position: [1.04, 2.8, -14.98],
        lookAt: [0.55, 2.32, -16.45],
        label: "Kamar Tidur",
      },
      living: {
        position: [-2.15, 2.8, -13.65],
        lookAt: [-0.65, 2.32, -15.75],
        label: "Ruang Santai",
      },
      bathroom: {
        position: [2.76, 2.8, -15.55],
        lookAt: [3.65, 2.42, -16.15],
        label: "Kamar Mandi",
      },
      terrace: {
        position: [-1.55, 2.8, -11.8],
        lookAt: [2.2, 1.92, -12.8],
        label: "Teras & Kolam",
      },
    },
  },
  {
    id: "coral-pavilion",
    code: "03",
    name: "Paviliun Karang",
    shortName: "Paviliun Karang",
    narrative:
      "Hunian dua lantai di ujung paling luar dermaga menghadap jalur layar Phinisi. Nikmati dek atap terbuka dengan perapian malam untuk menatap langit berbintang Nusa Tenggara.",
    areaSqm: 240,
    capacity: "4–6 Dewasa",
    maxGuests: 6,
    defaultGuests: 4,
    pricePerNightIdr: 16_500_000,
    priceFormatted: "Rp 16.500.000",
    position: [20, 0, -6],
    platformSize: [8.6, 7.4],
    markerHeight: 13.0,
    features: [
      "Arsitektur dua lantai split-level & tangga melayang",
      "Dek atap stargazing dengan perapian malam",
      "Kamar mandi panorama laut & bak rendam batu alam",
    ],
    cameraDesktop: {
      position: [31.8, 8.4, 9.2],
      target: [20.2, 3.6, -6.0],
    },
    cameraMobile: {
      position: [34.2, 10.2, 13.2],
      target: [20.0, 1.6, -6.0],
    },
    povRooms: {
      bedroom: {
        position: [22.68, 6.02, -8.02],
        lookAt: [20.6, 5.45, -6.1],
        label: "Kamar Tidur",
      },
      living: {
        position: [20.45, 2.8, -4.95],
        lookAt: [20.85, 2.95, -8.15],
        label: "Ruang Santai",
      },
      bathroom: {
        position: [22.42, 6.02, -6.95],
        lookAt: [23.35, 5.58, -5.95],
        label: "Kamar Mandi",
      },
      terrace: {
        position: [18.35, 6.02, -4.45],
        lookAt: [18.35, 4.95, -9.6],
        label: "Teras Atap",
      },
    },
  },
];

/**
 * 7 Cloned Cluster Villas radiating organically into West Lagoon, Center Horizon, and East Reef wings
 * (Total 10 overwater villas across the Labuan Bajo bay).
 */
export const CLUSTER_CLONES: ClusterCloneSpec[] = [
  // West Lagoon Wing (3 Lagoon Deck clones fanning over shallow turquoise water)
  {
    key: "west-lagoon-1",
    tier: "lagoon-deck",
    wing: "west",
    position: [-36, 0, -10],
    rotationY: 0.24,
    platformSize: [6.8, 5.8],
  },
  {
    key: "west-lagoon-2",
    tier: "lagoon-deck",
    wing: "west",
    position: [-52, 0, -18],
    rotationY: 0.42,
    platformSize: [6.8, 5.8],
  },
  {
    key: "west-lagoon-3",
    tier: "lagoon-deck",
    wing: "west",
    position: [-28, 0, -24],
    rotationY: 0.16,
    platformSize: [6.8, 5.8],
  },
  // Center Horizon Wing (2 Horizon Pool clones flanking the northern bay view)
  {
    key: "center-horizon-1",
    tier: "horizon-pool",
    wing: "center",
    position: [-16, 0, -32],
    rotationY: 0.14,
    platformSize: [9.2, 7.6],
  },
  {
    key: "center-horizon-2",
    tier: "horizon-pool",
    wing: "center",
    position: [16, 0, -32],
    rotationY: -0.14,
    platformSize: [9.2, 7.6],
  },
  // East Reef Wing (2 Coral Pavilion clones facing the Phinisi sailing channel)
  {
    key: "east-reef-1",
    tier: "coral-pavilion",
    wing: "east",
    position: [38, 0, -14],
    rotationY: -0.24,
    platformSize: [8.6, 7.4],
  },
  {
    key: "east-reef-2",
    tier: "coral-pavilion",
    wing: "east",
    position: [52, 0, -24],
    rotationY: -0.4,
    platformSize: [8.6, 7.4],
  },
];

export function getVillaById(id: VillaId | null): VillaConfig | null {
  if (!id) return null;
  return VILLAS.find((v) => v.id === id) ?? null;
}
