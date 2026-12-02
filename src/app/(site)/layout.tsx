import type { Viewport } from "next";
import { Instrument_Serif } from "next/font/google";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import "./site.css";

// Headlines only, so it loads here and not in the root layout: the desktop never downloads it.
const display = Instrument_Serif({ variable: "--font-display", weight: "400", style: ["normal", "italic"], subsets: ["latin"], display: "swap" });

// Every page in this group is built ahead of time. The build fails if one starts to render per request.
export const ensureStatic = "navigation";

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f1ec" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0f10" },
  ],
};

/** The plain pages beside the desktop: one shell, hand-written CSS (site.css), no Tailwind. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`site ${display.variable}`}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
