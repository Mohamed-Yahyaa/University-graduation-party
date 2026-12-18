import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import { Caveat, Cinzel, Cormorant_Garamond, Manrope, Pinyon_Script } from "next/font/google";
import { graduationConfig as C } from "@/config/graduation.config";
import "./globals.css";

const serif = Cormorant_Garamond({
  variable: "--nf-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});
const caps = Cinzel({ variable: "--nf-caps", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const sans = Manrope({ variable: "--nf-sans", subsets: ["latin"], weight: ["300", "400", "500", "600"] });
const hand = Caveat({ variable: "--nf-hand", subsets: ["latin"], weight: ["500"] });
const script = Pinyon_Script({ variable: "--nf-script", subsets: ["latin"], weight: ["400"] });

export const metadata: Metadata = {
  title: `${C.graduate.fullName} · ${C.graduate.className}`,
  description: `A cinematic celebration of ${C.graduate.fullName}'s graduation from ${C.graduate.university}.`,
};

export const viewport: Viewport = {
  themeColor: C.theme.midnight,
  width: "device-width",
  initialScale: 1,
};

/** Config colours override the Tailwind theme tokens. */
const theme = {
  "--color-midnight": C.theme.midnight,
  "--color-academic": C.theme.academic,
  "--color-gold": C.theme.gold,
  "--color-ivory": C.theme.ivory,
  "--color-burgundy": C.theme.burgundy,
} as CSSProperties;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" style={theme} className={`${serif.variable} ${caps.variable} ${sans.variable} ${hand.variable} ${script.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
