import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import { site as siteDefaults } from "@/content/site";
import { getSite } from "@/lib/server/content";
import { CONSENT_DEFAULTS_SCRIPT } from "@/lib/consent";
import { THEME_SCRIPT } from "@/lib/theme";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CookieBanner } from "@/components/layout/CookieBanner";
import { Analytics } from "@/components/layout/Analytics";
import { Toaster } from "@/components/ui/Toaster";
import { Fades } from "@/components/ui/Fades";

// Manrope (SIL Open Font License), self-hosted by Next.js at build time. One font for everything.
const manrope = Manrope({
  subsets: ["latin", "latin-ext"], // latin-ext carries the rupee sign
  display: "swap",
  variable: "--font-manrope",
});

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    metadataBase: new URL(siteDefaults.url),
    title: { default: "Marketers Buffet · The work behind the work", template: "%s · Marketers Buffet" },
    description: site.description,
    applicationName: siteDefaults.name,
    authors: [{ name: site.owner }],
    manifest: "/site.webmanifest",
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "48x48" },
        { url: "/favicon.svg", type: "image/svg+xml" },
      ],
      apple: "/apple-touch-icon.png",
    },
    openGraph: { type: "website", siteName: siteDefaults.name, images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Marketers Buffet" }] },
    twitter: { card: "summary_large_image", images: ["/og-image.png"] },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1A0B4B" },
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite();
  return (
    <html lang="en-IN" className={manrope.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + CONSENT_DEFAULTS_SCRIPT }} />
      </head>
      {/* Browser extensions add attributes to <body> before React loads; ignore only those. */}
      <body suppressHydrationWarning className="flex min-h-screen flex-col">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <AuthProvider>
          <Header site={site} />
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </main>
          <Footer site={site} />
          <CookieBanner />
          <Toaster />
          <Analytics />
          <Fades />
        </AuthProvider>
      </body>
    </html>
  );
}
