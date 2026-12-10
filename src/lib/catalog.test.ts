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
  serializeQuery,
  sortProducts,
} from "./catalog";
import { validateProducts } from "./validate";
import { brands } from "@/data/brands";
import { cartCount, cartHasUnpriced, cartSubtotal } from "./cart-math";

/** Fixtures de TESTE (não fazem parte da loja). */
const base = (o: Partial<Product>): Product => ({
  id: o.slug!,
  code: o.slug!.toUpperCase(),
  slug: o.slug!,
  name: o.slug!,
  brand: "vdt",
  categories: ["grau"],
  price: 100,
  colors: [{ id: "c", name: "Preto", hex: "#000", family: "preto" }],
  images: [],
  variants: [{ sku: "s", colorId: "c", available: true }],
  availability: "disponivel",
  ...o,
});

const fx: Product[] = [
  base({ slug: "a", name: "Armação Aurora", brand: "icon", price: 300, colors: [{ id: "t", name: "Havana", hex: "#432", family: "tartaruga" }] }),
  base({ slug: "b", name: "Solar Brisa", brand: "vdt-solar", categories: ["solar"], price: 150, isLaunch: true, launchedAt: "2026-11-01" }),
  base({ slug: "c", name: "Clip Cometa", brand: "icon-clipon", categories: ["clip-on", "grau"], price: null }),
  base({ slug: "d", name: "Kids Dália", brand: "vdt-kids", categories: ["infantil"], price: 90, availability: "indisponivel" }),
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

describe("catálogo", () => {
  it("fase 1: catálogo real vazio", () => {
    expect(getAllProducts()).toEqual([]);
  });
  it("filtra por marca, categoria, cor e preço", () => {
    expect(queryProducts(fx, { brands: ["icon"] }).map((p) => p.slug)).toEqual(["a"]);
    expect(queryProducts(fx, { categories: ["grau"] }).map((p) => p.slug)).toEqual(["a", "c"]);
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
    const f = computeFacets(fx, { brands: ["icon"] });
    expect(f.brands.find((b) => b.value === "vdt-solar")?.count).toBe(1);
    expect(f.categories.find((c) => c.value === "solar")?.count).toBe(0);
    expect(f.priceRange).toEqual({ min: 90, max: 300 });
  });
  it("URL ida e volta", () => {
    const q = parseQuery({ marca: "icon,xxx", categoria: "solar", cor: "preto", ordem: "menor-preco", q: "aurora", disponivel: "1", min: "10" });
    expect(q).toMatchObject({ brands: ["icon"], categories: ["solar"], colors: ["preto"], sort: "menor-preco", q: "aurora", onlyAvailable: true, priceMin: 10 });
    expect(activeFilterCount(q)).toBe(5);
    expect(parseQuery(Object.fromEntries(new URLSearchParams(serializeQuery(q).slice(1))))).toEqual(q);
  });
});

describe("validação", () => {
  it("descarta itens inválidos sem quebrar", () => {
    const { products, issues } = validateProducts([fx[0], { ...fx[1], brand: "xyz" }, { ...fx[0] }, { ...fx[2], demo: true }]);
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
