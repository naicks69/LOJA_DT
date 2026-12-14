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
import { DEFAULT_SHARE_IMAGE, DEFAULT_TITLE } from "@/lib/seo";
import { PullToRefresh } from "@/components/layout/PullToRefresh";
import { ConsentBanner } from "@/components/consent/ConsentBanner";
import { CookiePreferences } from "@/components/consent/CookiePreferences";
import { ConsentScripts } from "@/components/consent/ConsentScripts";

/**
 * O site inteiro usa só a Archivo, sem itálico (pedido da DT Log, 2026-12-11). Os destaques ("história.",
 * "Tina") usavam a serifada Instrument Serif, com cara de revista, e depois a Archivo itálica.
 */
const archivo = localFont({
  src: [{ path: "../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2", style: "normal", weight: "100 900" }],
  variable: "--font-archivo",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: DEFAULT_TITLE, template: "%s · DT Log" },
  description: SITE.description,
  applicationName: "DT Log",
  // Valores padrão para páginas sem metadados próprios; as principais usam pageMetadata (src/lib/seo.ts).
  openGraph: { type: "website", locale: "pt_BR", siteName: "DT Log", images: [DEFAULT_SHARE_IMAGE] },
  twitter: { card: "summary_large_image", images: [{ url: DEFAULT_SHARE_IMAGE.url, alt: DEFAULT_SHARE_IMAGE.alt }] },
  // Ícone na tela inicial do iPhone abre em tela cheia, com a barra de status normal (sem cobrir o cabeçalho).
  appleWebApp: { capable: true, title: "DT Log", statusBarStyle: "default" },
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
    <html lang="pt-BR" className={archivo.variable} data-scroll-behavior="smooth">
      <body>
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-paper">
          Pular para o conteúdo
        </a>
        <Providers>
          {/* Aviso de cookies logo no começo da ordem de leitura: quem usa teclado chega nele cedo. */}
          <ConsentBanner />
          <Header />
          <PullToRefresh />
          <main id="conteudo">{children}</main>
          <Footer />
          <MobileMenu />
          <SearchOverlay />
          <CartDrawer />
          <BackToTop />
          <Toasts />
          <CookiePreferences />
          <ConsentScripts />
        </Providers>
      </body>
    </html>
  );
}
