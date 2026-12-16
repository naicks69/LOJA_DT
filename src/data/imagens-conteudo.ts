/**
 * Fotografias e quadros de filme reais (acervo DT Log) usados nas páginas de conteúdo. Nada de banco de
 * imagens nem imagem gerada. Os quadros são dos filmes de apresentação; cada texto alternativo descreve
 * só o que aparece.
 */
import type { ImagemReal } from "./colecoes";
import { tinaHalf } from "./media";
import { getBrand } from "./brands";

export const IMAGENS_CONTEUDO = {
  abertura: {
    src: "/media/apresentacao/hero-continuo-poster.webp",
    alt: "Armação ICON em acetato laranja e tartaruga, flutuando no estúdio, em quadro do filme de abertura da DT Log",
    width: 1920,
    height: 1080,
  },
  fornecedores: {
    src: "/media/apresentacao/bordo-pingente-coracao-poster.webp",
    alt: "Armação bordô translúcida com hastes douradas e pingente de coração, no estúdio",
    width: 1280,
    height: 720,
  },
  tina: {
    src: tinaHalf.src,
    alt: "Tina, a embaixadora digital da DT Log, acenando",
    width: tinaHalf.width,
    height: tinaHalf.height,
  },
} satisfies Record<string, ImagemReal>;

/** Foto real de uma armação da linha (src/data/brands.ts): foto quadrada (1:1) ou recorte do canto (4:5). As medidas são as da maioria dos arquivos; as páginas usam a imagem preenchendo o quadro. */
export function imagemDaMarca(slug: string, tipo: "photo" | "tile" = "photo"): ImagemReal | undefined {
  const b = getBrand(slug);
  if (!b) return undefined;
  return tipo === "photo"
    ? { src: b.photo, alt: b.photoAlt, width: 1400, height: 1400 }
    : { src: b.tile, alt: b.tileAlt, width: 666, height: 832 };
}
