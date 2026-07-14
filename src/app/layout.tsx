import type { Metadata } from "next";
import { Anton, Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const anton = Anton({
  variable: "--font-anton",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "PlantMedic — AI Plant Disease Detection & Remedy",
  description:
    "PlantMedic uses AI vision trained on PlantVillage, PlantDoc & Plant Pathology 2021 to detect plant diseases from a single leaf photo and prescribe a precise remedy. Scan. Detect. Heal.",
  keywords: [
    "PlantMedic",
    "plant disease detection",
    "AI plant diagnosis",
    "PlantVillage",
    "PlantDoc",
    "leaf disease",
    "plant pathology",
    "agriculture AI",
  ],
  authors: [{ name: "PlantMedic" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "PlantMedic — AI Plant Disease Detection & Remedy",
    description:
      "Scan a leaf. Get an instant AI diagnosis and a precise remedy.",
    siteName: "PlantMedic",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${anton.variable} ${inter.variable} antialiased bg-cream text-forest font-sans selection:bg-forest selection:text-cream`}
      >
        {/* Persistent SVG noise overlay — the 'analog' feel */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[100] mix-blend-overlay"
          style={{ opacity: 0.04 }}
          dangerouslySetInnerHTML={{
            __html: `<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%'><filter id='pm-noise'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#pm-noise)'/></svg>`,
          }}
        />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
