import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "./providers";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { SearchOverlay } from "@/components/layout/SearchOverlay";
import { CartDrawer } from "@/components/layout/CartDrawer";
import { BackToTop } from "@/components/layout/BackToTop";
import { Toasts } from "@/components/ui/Toasts";
import { SITE } from "@/lib/site";
import { heroFilm } from "@/data/media";

const archivo = localFont({
  src: "../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  style: "normal",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

const instrument = localFont({
  src: [
    { path: "../../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2", style: "normal", weight: "400" },
    { path: "../../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2", style: "italic", weight: "400" },
  ],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "DT Log — Armações em movimento", template: "%s · DT Log" },
  description: SITE.description,
  applicationName: "DT Log",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "DT Log",
    images: [{ url: heroFilm.poster, width: 1920, height: 1080, alt: "Armação ICON laranja e tartaruga flutuando no estúdio" }],
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${archivo.variable} ${instrument.variable}`} data-scroll-behavior="smooth">
      <body>
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-paper">
          Pular para o conteúdo
        </a>
        <Providers>
          <Header />
          <main id="conteudo">{children}</main>
          <Footer />
          <MobileMenu />
          <SearchOverlay />
          <CartDrawer />
          <BackToTop />
          <Toasts />
        </Providers>
      </body>
    </html>
  );
}
