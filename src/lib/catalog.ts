import type {
  BrandSlug,
  CatalogQuery,
  CategorySlug,
  ColorFamily,
  FacetCount,
  Product,
  SortKey,
} from "@/types/catalog";
import rawProducts from "@/data/catalog/products.json";
import { brands, brandName } from "@/data/brands";
import { categories, colorFamilies } from "@/data/categories";
import { normalizeText } from "./format";
import { validateProducts } from "./validate";

const { products: catalog, issues } = validateProducts(rawProducts);
if (issues.length && typeof window === "undefined") {
  console.warn(`[catálogo] ${issues.length} item(ns) ignorado(s):`, issues);
}

/** Produtos reais cadastrados (fase 2). Na fase 1 a lista é vazia. */
export function getAllProducts(): Product[] {
  return catalog;
}

export function getProductBySlug(slug: string): Product | undefined {
  return catalog.find((p) => p.slug === slug);
}

export function getProductsByBrand(brand: BrandSlug): Product[] {
  return catalog.filter((p) => p.brand === brand);
}

export function getLaunches(): Product[] {
  return sortProducts(catalog.filter((p) => p.isLaunch), "lancamentos");
}

export function getRelated(product: Product, list: Product[] = catalog, limit = 4): Product[] {
  return list
    .filter((p) => p.slug !== product.slug)
    .map((p) => ({
      p,
      score:
        (p.brand === product.brand ? 2 : 0) +
        p.categories.filter((c) => product.categories.includes(c)).length,
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.p);
}

/** Preço efetivo (menor preço entre variações, se houver). */
export function effectivePrice(p: Product): number | null {
  const prices = p.variants.map((v) => v.price).filter((x): x is number => typeof x === "number");
  if (prices.length) return Math.min(...prices);
  return p.price;
}

export function isPurchasable(p: Product): boolean {
  return !p.demo && p.availability !== "indisponivel" && effectivePrice(p) != null && p.variants.some((v) => v.available);
}

function haystack(p: Product): string {
  return normalizeText(
    [p.name, p.code, brandName(p.brand), p.description ?? "", ...(p.tags ?? []), ...p.colors.map((c) => c.name)].join(" "),
  );
}

export function matchesQuery(p: Product, q: string): boolean {
  const terms = normalizeText(q).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const h = haystack(p);
  return terms.every((t) => h.includes(t));
}

export function sortProducts(list: Product[], sort: SortKey = "relevancia"): Product[] {
  const arr = [...list];
  const priceAsc = (a: Product, b: Product) => {
    const pa = effectivePrice(a);
    const pb = effectivePrice(b);
    if (pa == null && pb == null) return 0;
    if (pa == null) return 1; // sem preço sempre no fim
    if (pb == null) return -1;
    return pa - pb;
  };
  switch (sort) {
    case "menor-preco":
      return arr.sort(priceAsc);
    case "maior-preco":
      return arr.sort((a, b) => {
        const pa = effectivePrice(a);
        const pb = effectivePrice(b);
        if (pa == null && pb == null) return 0;
        if (pa == null) return 1;
        if (pb == null) return -1;
        return pb - pa;
      });
    case "nome":
      return arr.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    case "lancamentos":
      return arr.sort((a, b) => {
        if (!!b.isLaunch !== !!a.isLaunch) return b.isLaunch ? 1 : -1;
        return (b.launchedAt ?? "").localeCompare(a.launchedAt ?? "");
      });
    default:
      return arr;
  }
}

type Dim = "brands" | "categories" | "colors" | "price" | "available" | "q";

function passes(p: Product, query: CatalogQuery, skip?: Dim): boolean {
  if (skip !== "q" && query.q && !matchesQuery(p, query.q)) return false;
  if (skip !== "brands" && query.brands?.length && !query.brands.includes(p.brand)) return false;
  if (skip !== "categories" && query.categories?.length && !p.categories.some((c) => query.categories!.includes(c))) return false;
  if (skip !== "colors" && query.colors?.length && !p.colors.some((c) => query.colors!.includes(c.family))) return false;
  if (skip !== "price" && (query.priceMin != null || query.priceMax != null)) {
    const price = effectivePrice(p);
    if (price == null) return false;
    if (query.priceMin != null && price < query.priceMin) return false;
    if (query.priceMax != null && price > query.priceMax) return false;
  }
  if (skip !== "available" && query.onlyAvailable && !isPurchasable(p)) return false;
  return true;
}

export function queryProducts(list: Product[], query: CatalogQuery): Product[] {
  return sortProducts(list.filter((p) => passes(p, query)), query.sort);
}

export interface Facets {
  brands: FacetCount<BrandSlug>[];
  categories: FacetCount<CategorySlug>[];
  colors: FacetCount<ColorFamily>[];
  priceRange: { min: number; max: number } | null;
}

/** Contagens por faceta considerando os demais filtros ativos (padrão de e-commerce). */
export function computeFacets(list: Product[], query: CatalogQuery): Facets {
  const forBrands = list.filter((p) => passes(p, query, "brands"));
  const forCats = list.filter((p) => passes(p, query, "categories"));
  const forColors = list.filter((p) => passes(p, query, "colors"));
  const prices = list.map(effectivePrice).filter((x): x is number => x != null);
  return {
    brands: brands.map((b) => ({ value: b.slug, count: forBrands.filter((p) => p.brand === b.slug).length })),
    categories: categories.map((c) => ({ value: c.slug, count: forCats.filter((p) => p.categories.includes(c.slug)).length })),
    colors: colorFamilies.map((c) => ({ value: c.slug, count: forColors.filter((p) => p.colors.some((x) => x.family === c.slug)).length })),
    priceRange: prices.length ? { min: Math.floor(Math.min(...prices)), max: Math.ceil(Math.max(...prices)) } : null,
  };
}

/* ───────── URL <-> consulta ───────── */

const SORTS: SortKey[] = ["relevancia", "lancamentos", "menor-preco", "maior-preco", "nome"];

function list(v: string | string[] | undefined | null): string[] {
  if (!v) return [];
  const s = Array.isArray(v) ? v.join(",") : v;
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}

export type SearchParamsLike = Record<string, string | string[] | undefined>;

export function parseQuery(sp: SearchParamsLike): CatalogQuery {
  const brandSet = new Set<string>(brands.map((b) => b.slug));
  const catSet = new Set<string>(categories.map((c) => c.slug));
  const colorSet = new Set<string>(colorFamilies.map((c) => c.slug));
  const num = (v: unknown) => {
    const n = Number(Array.isArray(v) ? v[0] : v);
    return Number.isFinite(n) && String(v ?? "") !== "" ? n : undefined;
  };
  const sort = (Array.isArray(sp.ordem) ? sp.ordem[0] : sp.ordem) as SortKey | undefined;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.slice(0, 80);
  return {
    q: q || undefined,
    brands: list(sp.marca).filter((x) => brandSet.has(x)) as BrandSlug[],
    categories: list(sp.categoria).filter((x) => catSet.has(x)) as CategorySlug[],
    colors: list(sp.cor).filter((x) => colorSet.has(x)) as ColorFamily[],
    priceMin: num(sp.min),
    priceMax: num(sp.max),
    onlyAvailable: sp.disponivel === "1",
    sort: sort && SORTS.includes(sort) ? sort : "relevancia",
  };
}

export function serializeQuery(query: CatalogQuery, extra: Record<string, string | undefined> = {}): string {
  const sp = new URLSearchParams();
  if (query.q) sp.set("q", query.q);
  if (query.brands?.length) sp.set("marca", query.brands.join(","));
  if (query.categories?.length) sp.set("categoria", query.categories.join(","));
  if (query.colors?.length) sp.set("cor", query.colors.join(","));
  if (query.priceMin != null) sp.set("min", String(query.priceMin));
  if (query.priceMax != null) sp.set("max", String(query.priceMax));
  if (query.onlyAvailable) sp.set("disponivel", "1");
  if (query.sort && query.sort !== "relevancia") sp.set("ordem", query.sort);
  for (const [k, v] of Object.entries(extra)) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export function activeFilterCount(q: CatalogQuery): number {
  return (
    (q.brands?.length ?? 0) +
    (q.categories?.length ?? 0) +
    (q.colors?.length ?? 0) +
    (q.priceMin != null || q.priceMax != null ? 1 : 0) +
    (q.onlyAvailable ? 1 : 0)
  );
}

/* ───────── Busca global (cabeçalho) ───────── */

export function searchBrands(q: string) {
  const t = normalizeText(q);
  if (!t) return [];
  return brands.filter((b) => normalizeText(b.name).includes(t) || b.slug.includes(t.replace(/\s+/g, "-")));
}

export function searchCategories(q: string) {
  const t = normalizeText(q);
  if (!t) return [];
  return categories.filter((c) => normalizeText(c.name).includes(t));
}
