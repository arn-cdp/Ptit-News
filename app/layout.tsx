import type { Metadata, Viewport } from "next";
import { Fraunces, DM_Sans } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-fraunces",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
});

export const metadata: Metadata = {
  title: "P'tit News",
  description: "Le petit journal de la famille.",
  // Nom sous l'icône quand on ajoute l'appli à l'écran d'accueil de l'iPhone
  appleWebApp: { title: "P'tit News", capable: true, statusBarStyle: "default" },
};

// viewport-fit=cover : permet d'utiliser env(safe-area-inset-*) pour l'encoche de l'iPhone
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#FBF6EE",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${fraunces.variable} ${dmSans.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}