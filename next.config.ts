import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85, 90],
    deviceSizes: [390, 640, 828, 1080, 1280, 1600, 1920],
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
