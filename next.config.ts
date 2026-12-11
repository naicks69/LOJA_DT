import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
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
      {
        source: "/media/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
