import type { Category, CategorySlug, ColorFamilyInfo } from "@/types/catalog";
import { brands } from "./brands.ts";

/**
 * Categorias do catálogo (pedido da DT Log, 2026-12-11): as 17 marcas, na ordem da vitrine,
 * e depois Essência, Acessórios, Elo e Vew. Essas quatro ainda não têm fotos nem produtos;
 * para cadastrar um produto nelas, use `"category": "essencia"` (ou "acessorios", "elo", "vew")
 * em src/data/catalog/products.json.
 */
export const categories: Category[] = [
  ...brands.map((b) => ({ slug: b.slug, name: b.name, brand: b.slug })),
  { slug: "essencia", name: "ESSÊNCIA" },
  { slug: "acessorios", name: "ACESSÓRIOS" },
  { slug: "elo", name: "ELO" },
  { slug: "vew", name: "VEW" },
];

const bySlug = new Map(categories.map((c) => [c.slug, c]));

export function getCategory(slug: string): Category | undefined {
  return bySlug.get(slug as CategorySlug);
}

export function categoryName(slug: CategorySlug): string {
  return bySlug.get(slug)?.name ?? slug;
}

/**
 * Catálogo já filtrado por uma categoria. Clicar numa marca (vitrine "Compre por marca", menus, busca, trilha da
 * peça) leva direto para cá, com todas as peças e cores da marca (pedido de 2026-12-17). A página da marca
 * (/marcas/<marca>) continua existindo para quem quer conhecer a história dela: é aberta pela página "Marcas".
 */
export function catalogoDaCategoria(slug: CategorySlug): string {
  return `/armacoes?categoria=${slug}`;
}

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
