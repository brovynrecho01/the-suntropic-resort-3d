import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Suntropic Resort — Labuan Bajo | 3D Procedural Overwater Showcase",
  description:
    "Arsitektur Maritim Nusantara terapung 100% prosedural 3D di perairan jernih Labuan Bajo, Flores. Jelajahi vila dalam tampilan 360° POV dan reservasi langsung via WhatsApp.",
  icons: {
    icon: "/favicon.svg",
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
