import type { NextConfig } from "next";
import { cabecalhosDeSeguranca } from "./src/lib/seguranca/cabecalhos.ts";

/** Cabeçalhos de segurança de todas as respostas (CSP, HSTS, anti-clickjacking...). Veja docs/SEGURANCA.md. */
const SEGURANCA = cabecalhosDeSeguranca({
  desenvolvimento: process.env.NODE_ENV !== "production",
  ga4Id: process.env.NEXT_PUBLIC_GA4_ID,
  metaPixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID,
  logUrl: process.env.NEXT_PUBLIC_CONSENTIMENTO_LOG_URL,
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  /** Versão publicada (começo do commit que o Render publicou): entra nos relatos de falha. */
  env: { NEXT_PUBLIC_VERSAO: (process.env.RENDER_GIT_COMMIT ?? "local").slice(0, 7) },
  experimental: {
    /**
     * Sem internet, a troca de página espera a conexão voltar (e tenta de novo sozinha) em vez de
     * cair na tela de erro do navegador. Também liga o useOffline() usado no aviso de conexão.
     * Opção experimental do Next.js 16; o comportamento foi testado em docs/ESTABILIDADE.md.
     */
    useOffline: true,
  },
  /**
   * Fotos servidas como arquivos estáticos já prontos (WebP em várias larguras), sem
   * otimizar no servidor a cada pedido — no Render isso levava de 6 a 13 s por foto.
   * As larguras abaixo são as mesmas que scripts/gerar-variantes-imagens.py gera.
   */
  images: {
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    imageSizes: [96, 256, 384],
    deviceSizes: [640, 1080, 1600, 1920],
  },
  /** A coleção mudou de nome (Monocromática → Fotossensível): o endereço antigo leva ao novo. */
  async redirects() {
    return [
      { source: "/colecao-monocromatica", destination: "/colecao-fotossensivel", permanent: true },
      // Modelos da aba Fornecedores mostrados ao cliente; o escolhido (capítulos) virou a página
      { source: "/fornecedores/modelo-:n", destination: "/fornecedores", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: SEGURANCA },
      {
        source: "/media/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
