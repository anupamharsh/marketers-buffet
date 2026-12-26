import type { Metadata, Viewport } from "next";
import { getSiteLayout } from "@/lib/server/pages";
import localFont from "next/font/local";
import "./globals.css";
import { site as siteDefaults } from "@/content/site";
import { getSite } from "@/lib/server/content";
import { CONSENT_DEFAULTS_SCRIPT } from "@/lib/consent";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CookieBanner } from "@/components/layout/CookieBanner";
import { Analytics } from "@/components/layout/Analytics";
import { Toaster } from "@/components/ui/Toaster";
import { BuffAI } from "@/components/buff/BuffAI";

// Manrope (SIL Open Font License), the client's file, self-hosted. The only font on the site.
const manrope = localFont({
  src: [{ path: "../fonts/Manrope-Variable.woff2", weight: "200 800", style: "normal" }],
  display: "swap",
  variable: "--font-manrope",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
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
  themeColor: "#FFC72C",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [site, siteLayout] = await Promise.all([getSite(), getSiteLayout()]);
  return (
    <html lang="en-IN" className={manrope.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: CONSENT_DEFAULTS_SCRIPT }} />
      </head>
      {/* Browser extensions add attributes to <body> before React loads; ignore only those. */}
      <body suppressHydrationWarning className="flex min-h-screen flex-col">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {process.env.NEXT_PUBLIC_TEST_COPY ? (
          <p className="fixed bottom-3 left-1/2 z-[95] -translate-x-1/2 rounded-full bg-orange px-4 py-1.5 text-sm font-extrabold text-indigo shadow-lg" role="note">
            Test copy. Changes here are not on the live site.
          </p>
        ) : null}
        <AuthProvider>
          <Header nav={siteLayout.nav} />
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </main>
          <Footer site={site} footer={siteLayout.footer} />
          <BuffAI />
          <CookieBanner />
          <Toaster />
          <Analytics />
        </AuthProvider>
      </body>
    </html>
  );
}
