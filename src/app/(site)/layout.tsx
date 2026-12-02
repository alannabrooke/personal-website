import type { Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteMotion } from "@/components/site/SiteMotion";
import "./site.css";

// Loaded here and not in the root layout, so the desktop never downloads them.
// next/font hosts the files itself and sizes the fallback to match, so text does not jump when they arrive.
const sans = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap" });
// Small labels only, so it is not worth a preload.
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap", preload: false });

// Every page in this group is built ahead of time. The build fails if one starts to render per request.
export const ensureStatic = "navigation";

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0b" },
  ],
};

/** The plain pages beside the desktop: one shell, hand-written CSS (site.css), no Tailwind. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`site ${sans.variable} ${mono.variable}`}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
      <SiteMotion />
    </div>
  );
}
