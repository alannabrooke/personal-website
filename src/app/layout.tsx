import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { profile } from "@/data/content";
import { siteKeywords } from "@/lib/content";
import { absoluteUrl, isDraft, siteUrl } from "@/lib/site";

// Both sit behind the system fonts in the stacks, so neither is worth a preload.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], preload: false });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], preload: false });

const title = `${profile.name} · ${profile.title}`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: `%s · ${profile.name}` },
  description: profile.description,
  applicationName: profile.name,
  authors: [{ name: profile.name, url: absoluteUrl("/about") }],
  creator: profile.name,
  keywords: siteKeywords,
  // Defaults for the screens with no metadata of their own (404, errors). A page that sets
  // openGraph or twitter replaces the whole object, so pages build theirs with pageMeta().
  openGraph: { title, description: profile.description, siteName: profile.name, locale: "en_GB", type: "website" },
  twitter: { card: "summary_large_image", title, description: profile.description },
  // Stops phones from turning years and figures in the copy into phone links.
  formatDetection: { telephone: false, address: false, email: false },
  robots: isDraft ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // The grey of the desktop wallpaper, so the browser's own chrome blends into it.
  // The pages under (site) set their own paper and ink colours.
  themeColor: "#8f938f",
  colorScheme: "light",
};

/**
 * Two worlds share this shell: the desktop in (desktop) and the plain pages in (site).
 * Each brings its own styles from its own layout. Links between the two are ordinary
 * <a> links (a full page load), so one world's styles never leak into the other.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
