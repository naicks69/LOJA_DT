import type { Category, ColorFamilyInfo } from "@/types/catalog";

/** Categorias de navegação do catálogo (estrutura — produtos chegam na fase 2). */
export const categories: Category[] = [
  { slug: "grau", name: "Armações de grau" },
  { slug: "solar", name: "Óculos de sol" },
  { slug: "clip-on", name: "Clip-on" },
  { slug: "infantil", name: "Infantil" },
  { slug: "teens", name: "Teens" },
  { slug: "esportivo", name: "Esportivo" },
  { slug: "leitura", name: "Leitura" },
  { slug: "seguranca", name: "Segurança" },
];

/** Famílias de cor usadas no filtro. A amostra é apenas referência visual. */
export const colorFamilies: ColorFamilyInfo[] = [
  { slug: "preto", name: "Preto", swatch: "#111111" },
  { slug: "cristal", name: "Cristal", swatch: "#e9eef0" },
  { slug: "cinza", name: "Cinza", swatch: "#8d8f91" },
  { slug: "tartaruga", name: "Tartaruga", swatch: "linear-gradient(135deg,#3b2414 0%,#8a5a2b 45%,#2a170c 70%,#b07a3c 100%)" },
  { slug: "marrom", name: "Marrom", swatch: "#5a3825" },
  { slug: "dourado", name: "Dourado", swatch: "linear-gradient(135deg,#a78a4c,#e8d39a,#a3843f)" },
  { slug: "prateado", name: "Prateado", swatch: "linear-gradient(135deg,#9aa0a6,#eef0f2,#8e949a)" },
  { slug: "bordo", name: "Bordô", swatch: "#6b1a2a" },
  { slug: "vermelho", name: "Vermelho", swatch: "#c4161c" },
  { slug: "rosa", name: "Rosa", swatch: "#e7a1b8" },
  { slug: "lilas", name: "Lilás", swatch: "#b7a3d9" },
  { slug: "azul", name: "Azul", swatch: "#2f4b8a" },
  { slug: "verde", name: "Verde", swatch: "#5f7a63" },
  { slug: "nude", name: "Nude", swatch: "#d7c2ad" },
  { slug: "multicolor", name: "Multicolor", swatch: "conic-gradient(#c4161c,#e8d39a,#2f4b8a,#5f7a63,#c4161c)" },
];
