import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://suntropic-resort.vercel.app"),
  title: "The Suntropic Resort — Labuan Bajo | 3D Procedural Overwater Showcase",
  description:
    "Arsitektur Maritim Nusantara terapung 100% prosedural 3D di perairan jernih Labuan Bajo, Flores. Jelajahi vila dalam tampilan 360° POV dan reservasi langsung via WhatsApp.",
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "The Suntropic Resort — Labuan Bajo | 3D Procedural Overwater Showcase",
    description:
      "100% procedural 3D overwater resort showcase in Labuan Bajo, Flores — zero external assets, 4-phase atmosphere engine, 360° POV & Satu Laman WhatsApp handoff.",
    url: "https://suntropic-resort.vercel.app",
    siteName: "The Suntropic Resort — Labuan Bajo",
    locale: "id_ID",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1016",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="h-dvh w-screen overflow-hidden antialiased">
        {children}
      </body>
    </html>
  );
}
