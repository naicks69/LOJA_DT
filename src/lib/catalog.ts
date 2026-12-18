import type { BrandSlug, Product } from "@/types/catalog";
import rawProducts from "@/data/catalog/products.json";
import { getRelated as relacionados, sortProducts } from "./catalog-rules";
import { validateProducts } from "./validate";

/**
 * Dados do catálogo — SÓ PARA O SERVIDOR (páginas, rotas de API, sitemap).
 *
 * Lê e valida src/data/catalog/products.json. Os componentes do navegador usam src/lib/catalog-rules.ts
 * e recebem os produtos por propriedade ou pelas rotas /api/busca e /api/catalogo/produtos: assim o
 * catálogo inteiro nunca vai junto no JavaScript de todas as páginas. Quando a integração com a Tray
 * for ligada, é aqui que a fonte dos dados muda (ver docs/AUDITORIA-GERAL.md, "Catálogo real").
 */

const { products: catalog, issues, alertas } = validateProducts(rawProducts);
if (typeof window === "undefined") {
  if (issues.length) console.warn(`[catálogo] ${issues.length} item(ns) ignorado(s):`, issues);
  if (alertas.length) console.warn(`[catálogo] ${alertas.length} alerta(s) de cadastro:`, alertas);
}

/** Regras puras (preço, filtros, busca, URL) continuam disponíveis por aqui para o código do servidor. */
export * from "./catalog-rules";

/** Produtos reais cadastrados (importados da Tray: npm run tray:importar). */
export function getAllProducts(): Product[] {
  return catalog;
}

/**
 * Só o que a lista usa (busca, filtros e cartão): a ficha técnica fica na página da peça. Com centenas de
 * peças da Tray, isso deixa o HTML do catálogo bem menor (os dados vão junto para o navegador).
 */
export function resumoParaLista(p: Product): Product {
  const { specs: _specs, care: _care, frame: _frame, lens: _lens, ...resto } = p;
  return { ...resto, images: p.images.slice(0, 2) };
}

export function getProductBySlug(slug: string): Product | undefined {
  return catalog.find((p) => p.slug === slug);
}

export function getProductsBySlugs(slugs: string[]): Product[] {
  const porSlug = new Map(catalog.map((p) => [p.slug, p]));
  return slugs.map((s) => porSlug.get(s)).filter((p): p is Product => !!p);
}

export function getProductsByBrand(brand: BrandSlug): Product[] {
  return catalog.filter((p) => p.category === brand);
}

export function getLaunches(): Product[] {
  return sortProducts(catalog.filter((p) => p.isLaunch), "lancamentos");
}

/** Parecidos com o produto, dentro do catálogo (ou da lista informada). */
export function getRelated(product: Product, list: Product[] = catalog, limit = 4): Product[] {
  return relacionados(product, list, limit);
}
