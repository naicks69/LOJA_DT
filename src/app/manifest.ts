import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/**
 * Manifesto do aplicativo web: permite "Adicionar à tela inicial" com o ícone oficial DT LOG, abrir em
 * tela cheia (sem a barra do navegador) e oferece atalhos no ícone (toque longo no Android).
 * `launch_handler` faz um link para o site, aberto de outro aplicativo, levar a janela já aberta
 * direto para o endereço do link (o destino é preservado).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "DT Log — Visão de Todos Distribuidora",
    short_name: "DT Log",
    description: SITE.description,
    lang: "pt-BR",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["shopping", "lifestyle"],
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icones/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Armações", short_name: "Armações", description: "Catálogo com filtros e busca", url: "/armacoes" },
      { name: "Marcas", short_name: "Marcas", description: "As 17 marcas da DT Log", url: "/marcas" },
      { name: "Sacola", short_name: "Sacola", description: "Itens que você separou", url: "/sacola" },
      { name: "Conta", short_name: "Conta", description: "Entrar ou criar conta", url: "/conta" },
    ],
  };
}
