import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import type { Product } from "@/types/catalog";
import {
  activeFilterCount,
  computeFacets,
  getAllProducts,
  parseQuery,
  queryProducts,
  searchBrands,
  searchCategories,
  serializeQuery,
  sortProducts,
} from "./catalog";
import { validateProducts } from "./validate";
import { brands } from "@/data/brands";
import { catalogoDaCategoria, categories, getCategory } from "@/data/categories";
import { cartCount, cartHasUnpriced, cartSubtotal } from "./cart-math";

/** Fixtures de TESTE (não fazem parte da loja). */
const base = (o: Partial<Product>): Product => ({
  id: o.slug!,
  code: o.slug!.toUpperCase(),
  slug: o.slug!,
  name: o.slug!,
  category: "vdt",
  price: 100,
  colors: [{ id: "c", name: "Preto", hex: "#000", family: "preto" }],
  images: [],
  variants: [{ sku: "s", colorId: "c", available: true }],
  availability: "disponivel",
  ...o,
});

const fx: Product[] = [
  base({ slug: "a", name: "Armação Aurora", category: "icon", price: 300, colors: [{ id: "t", name: "Havana", hex: "#432", family: "tartaruga" }], variants: [{ sku: "s", colorId: "t", available: true }] }),
  base({ slug: "b", name: "Solar Brisa", category: "vdt-solar", price: 150, isLaunch: true, launchedAt: "2026-11-01" }),
  base({ slug: "c", name: "Clip Cometa", category: "icon", price: null }),
  base({ slug: "d", name: "Kids Dália", category: "essencia", price: 90, availability: "indisponivel" }),
];

describe("marcas", () => {
  it("tem exatamente as 17 marcas, sem repetição e com imagens", () => {
    expect(brands).toHaveLength(17);
    expect(new Set(brands.map((b) => b.slug)).size).toBe(17);
    expect(brands.map((b) => b.name)).toEqual([
      "DT EYEWEAR", "VDT", "ICON", "VDT GOLD", "ICON CLIPON", "VDT GOLD CLIPON", "BEE", "VDT KIDS",
      "MAIARA E MAIARISA", "RIO", "VDT SOLAR", "VDT+", "VDT KIDS SOLAR", "DTRACK", "VDT TEENS",
      "VDT TITANIO", "ÓCULOS DE SEGURANÇA",
    ]);
    for (const b of brands) {
      expect(b.tile).toMatch(new RegExp(`^/media/marcas/cantos/${b.slug}-[0-9a-f]{8}\\.webp$`));
      expect(b.photo).toMatch(new RegExp(`^/media/marcas/${b.slug}-completa-[0-9a-f]{8}\\.webp$`));
      expect(existsSync(`public${b.tile}`)).toBe(true);
      expect(existsSync(`public${b.photo}`)).toBe(true);
    }
  });
  it("busca marca ignorando acentos", () => {
    expect(searchBrands("seguranca").map((b) => b.slug)).toEqual(["oculos-de-seguranca"]);
    expect(searchBrands("kids").map((b) => b.slug)).toEqual(["vdt-kids", "vdt-kids-solar"]);
  });
});

describe("categorias", () => {
  it("são as 17 marcas, na ordem da vitrine, e depois Essência, Acessórios, Elo e Vew", () => {
    expect(categories.map((c) => c.name)).toEqual([...brands.map((b) => b.name), "ESSÊNCIA", "ACESSÓRIOS", "ELO", "VEW"]);
    expect(new Set(categories.map((c) => c.slug)).size).toBe(categories.length);
    expect(categories.filter((c) => c.brand).map((c) => c.slug)).toEqual(brands.map((b) => b.slug));
    expect(getCategory("vew")?.brand).toBeUndefined();
  });
  it("nenhuma das categorias antigas sobrou", () => {
    for (const old of ["grau", "solar", "clip-on", "infantil", "teens", "esportivo", "leitura", "seguranca"]) {
      expect(getCategory(old)).toBeUndefined();
    }
  });
  it("busca de categoria mostra só as que não são marca (as marcas aparecem com foto)", () => {
    expect(searchCategories("essencia").map((c) => c.slug)).toEqual(["essencia"]);
    expect(searchCategories("acessorio").map((c) => c.slug)).toEqual(["acessorios"]);
    expect(searchCategories("vdt")).toEqual([]);
  });
});

describe("catálogo", () => {
  it("clicar numa marca abre o catálogo filtrado só por ela", () => {
    for (const b of brands) {
      const link = catalogoDaCategoria(b.slug);
      expect(link.startsWith("/armacoes?")).toBe(true);
      const q = parseQuery(Object.fromEntries(new URL(link, "https://x").searchParams));
      expect(q.categories).toEqual([b.slug]);
    }
  });
  it("catálogo real importado da Tray, sem preço público", () => {
    const todos = getAllProducts();
    expect(todos.length).toBeGreaterThan(0);
    expect(todos.every((p) => p.price == null && p.variants.every((v) => v.price == null))).toBe(true);
  });
  it("filtra por categoria, cor e preço", () => {
    expect(queryProducts(fx, { categories: ["icon"] }).map((p) => p.slug)).toEqual(["a", "c"]);
    expect(queryProducts(fx, { categories: ["icon", "essencia"] }).map((p) => p.slug)).toEqual(["a", "c", "d"]);
    expect(queryProducts(fx, { categories: ["vew"] })).toEqual([]);
    expect(queryProducts(fx, { colors: ["tartaruga"] }).map((p) => p.slug)).toEqual(["a"]);
    expect(queryProducts(fx, { priceMin: 100, priceMax: 200 }).map((p) => p.slug)).toEqual(["b"]);
    expect(queryProducts(fx, { onlyAvailable: true }).map((p) => p.slug)).toEqual(["a", "b"]);
  });
  it("busca textual sem acento", () => {
    expect(queryProducts(fx, { q: "dalia" }).map((p) => p.slug)).toEqual(["d"]);
    expect(queryProducts(fx, { q: "havana" }).map((p) => p.slug)).toEqual(["a"]);
  });
  it("ordena com itens sem preço no fim", () => {
    expect(sortProducts(fx, "menor-preco").map((p) => p.slug)).toEqual(["d", "b", "a", "c"]);
    expect(sortProducts(fx, "maior-preco").map((p) => p.slug)).toEqual(["a", "b", "d", "c"]);
    expect(sortProducts(fx, "lancamentos")[0].slug).toBe("b");
  });
  it("facetas ignoram o próprio filtro", () => {
    const f = computeFacets(fx, { categories: ["icon"], colors: ["preto"] });
    expect(f.categories.find((c) => c.value === "vdt-solar")?.count).toBe(1);
    expect(f.categories.find((c) => c.value === "icon")?.count).toBe(1);
    expect(f.colors.find((c) => c.value === "tartaruga")?.count).toBe(1);
    expect(f.priceRange).toEqual({ min: 90, max: 300 });
  });
  it("URL ida e volta", () => {
    const q = parseQuery({ categoria: "vdt-solar,solar,elo", cor: "preto", ordem: "menor-preco", q: "aurora", disponivel: "1", min: "10" });
    expect(q).toMatchObject({ categories: ["vdt-solar", "elo"], colors: ["preto"], sort: "menor-preco", q: "aurora", onlyAvailable: true, priceMin: 10 });
    expect(activeFilterCount(q)).toBe(5);
    expect(parseQuery(Object.fromEntries(new URLSearchParams(serializeQuery(q).slice(1))))).toEqual(q);
  });
  it("endereço antigo com ?marca= vira categoria", () => {
    expect(parseQuery({ marca: "icon,xxx" }).categories).toEqual(["icon"]);
    expect(parseQuery({ marca: "icon", categoria: "icon,vew" }).categories).toEqual(["icon", "vew"]);
  });
});

describe("validação", () => {
  it("descarta itens inválidos sem quebrar", () => {
    const { products, issues } = validateProducts([fx[0], { ...fx[1], category: "grau" as never }, { ...fx[0] }, { ...fx[2], demo: true }]);
    expect(products.map((p) => p.slug)).toEqual(["a"]);
    expect(issues).toHaveLength(3);
  });
});

describe("carrinho", () => {
  it("soma em centavos e conta itens", () => {
    const lines = [
      { unitPrice: 199.9, qty: 3 },
      { unitPrice: 0.1, qty: 2 },
      { unitPrice: null, qty: 1, demo: true },
    ];
    expect(cartCount(lines)).toBe(6);
    expect(cartSubtotal(lines)).toBe(599.9);
    expect(cartHasUnpriced(lines)).toBe(true);
  });
});
