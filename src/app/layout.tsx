import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { profile } from "@/data/content";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

const BOOT_SCRIPT = `try{var o=(location.search.match(/[?&]os=(\\w+)/)||[])[1];if(o?/^win/.test(o):JSON.parse(localStorage.getItem("portfolio-library:desktop")||"{}").os==="win98")document.documentElement.dataset.osBoot="win98"}catch(e){}`;

export const metadata: Metadata = {
  title: `${profile.name} · ${profile.title}`,
  description: profile.tagline,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#142c42",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <body>
        {/* Runs before the first paint: a visitor who left the site in Windows mode gets a blank
            teal lock screen (see globals.css) while the Windows code downloads, not a flash of Mac. */}
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
