import type { Metadata } from "next";
import PreviewTextFix from "../components/site/PreviewTextFix";
import { EB_Garamond, Geist_Mono, Inter, Noto_Serif, Noto_Serif_Hebrew } from "next/font/google";
import "./globals.css";
import Cursor from "../components/motion/Cursor";
import ScrollProgress from "../components/motion/ScrollProgress";
import SmoothScroll from "../components/motion/SmoothScroll";
import ToneController from "../components/motion/ToneController";
import Footer from "../components/site/Footer";
import Header from "../components/site/Header";
import RouteGate from "../components/site/RouteGate";
import { getSettings } from "../sanity/lib/site";
import { draftMode } from "next/headers";
import { VisualEditing } from "next-sanity/visual-editing";
import { SanityLive } from "../sanity/lib/live";
import { getSiteText } from "../sanity/lib/siteText";

// Display serif with Greek support, for headings and scripture
const display = EB_Garamond({
  variable: "--font-display",
  subsets: ["latin", "latin-ext", "greek", "greek-ext"],
  style: ["normal", "italic"],
  display: "swap",
});

const ui = Inter({
  variable: "--font-ui",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Kept for the Greek reading tools under /bible
const greekSerif = Noto_Serif({
  variable: "--font-greek-serif",
  subsets: ["greek", "greek-ext"],
  weight: ["400"],
  display: "swap",
});

// Hebrew Bible text under /bible (with vowel points and accents)
const hebrewSerif = Noto_Serif_Hebrew({
  variable: "--font-hebrew",
  subsets: ["hebrew"],
  weight: ["400"],
  display: "swap",
});

const FULLSCREEN_APPS = ["/studio"];

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    metadataBase: new URL("https://bttbmovement.com"),
    title: { default: settings.siteTitle, template: `%s | ${settings.siteTitle}` },
    description: settings.seoDescription,
    applicationName: settings.siteTitle,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      url: "https://bttbmovement.com",
      siteName: settings.siteTitle,
      title: settings.siteTitle,
      description: settings.seoDescription,
      locale: "en_US",
    },
    twitter: { card: "summary_large_image", title: settings.siteTitle, description: settings.seoDescription },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [settings, text] = await Promise.all([getSettings(), getSiteText()]);
  const { isEnabled: preview } = await draftMode();

  return (
    <html
      lang="en"
      data-tone="ink"
      data-scroll-behavior="smooth"
      className={`${display.variable} ${ui.variable} ${geistMono.variable} ${greekSerif.variable} ${hebrewSerif.variable}`}
    >
      <body className="grain antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:bg-paper focus:px-4 focus:py-2 focus:text-ink">
          {text.skipToContent}
        </a>
        <SmoothScroll />
        <ToneController />
        <RouteGate hideOn={FULLSCREEN_APPS}>
          <ScrollProgress />
          <Cursor />
          <Header siteTitle={settings.siteTitle} navigation={settings.navigation} email={settings.email} text={text} />
        </RouteGate>
        <div id="main">{children}</div>
        <RouteGate hideOn={FULLSCREEN_APPS}>
          <Footer settings={settings} text={text} />
        </RouteGate>
        {/* Only inside the Studio's Preview: live drafts, and click-to-edit on the page */}
        {preview && (
          <>
            <SanityLive />
            <VisualEditing />
            <PreviewTextFix />
          </>
        )}
      </body>
    </html>
  );
}
