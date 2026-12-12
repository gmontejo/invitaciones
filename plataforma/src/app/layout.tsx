import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";

import { BRAND } from "@/lib/brand";

import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans-face", display: "swap" });
const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display-face",
  display: "swap",
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: { default: `${BRAND} — Invitaciones web para tu fiesta`, template: `%s · ${BRAND}` },
  description:
    "Armá tu invitación web de casamiento, cumple, quince o bautismo, recibí las confirmaciones y mostrá en vivo las fotos que sacan tus invitados.",
  openGraph: { type: "website", locale: "es_AR", siteName: BRAND },
};

export const viewport: Viewport = { themeColor: "#f8f4ee", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${sans.variable} ${display.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
