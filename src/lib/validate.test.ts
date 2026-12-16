import { describe, expect, it } from "vitest";
import type { Product } from "@/types/catalog";
import { validateProducts } from "./validate";

/** Produto de TESTE com todos os campos no formato certo (não faz parte da loja). */
const ok = (o: Partial<Product> = {}): Product => ({
  id: "t1",
  code: "REF1",
  slug: "modelo-teste",
  name: "Modelo de teste",
  category: "vdt",
  price: 100,
  colors: [{ id: "preto", name: "Preto", hex: "#111111", family: "preto" }],
  images: [{ src: "/media/x.webp", alt: "Foto de teste", width: 800, height: 600 }],
  variants: [{ sku: "SKU1", colorId: "preto", available: true, stock: 3 }],
  availability: "disponivel",
  ...o,
});

const problemas = (lista: unknown[]) => validateProducts(lista).issues.map((i) => i.problem);
const alertas = (lista: unknown[]) => validateProducts(lista).alertas.map((i) => i.problem);

describe("validação do cadastro", () => {
  it("aceita um produto completo e sem alertas", () => {
    const r = validateProducts([ok()]);
    expect(r.issues).toEqual([]);
    expect(r.alertas).toEqual([]);
    expect(r.products).toHaveLength(1);
  });

  it("aceita o formato que vem da Tray (sem cores, preço null, foto https)", () => {
    const tray = ok({ colors: [], images: [{ src: "https://cdn.exemplo.com/a.jpg", alt: "VDT 1" }], variants: [{ sku: "10075082", colorId: "unica", price: null, stock: null, available: false }], availability: "indisponivel", price: null });
    expect(problemas([tray])).toEqual([]);
  });

  it("recusa id e slug repetidos", () => {
    expect(problemas([ok(), ok({ slug: "outro" })])).toEqual(["id duplicado: t1"]);
    expect(problemas([ok(), ok({ id: "t2" })])).toEqual(["slug duplicado: modelo-teste"]);
  });

  it("recusa foto sem texto alternativo ou fora do site/https", () => {
    expect(problemas([ok({ images: [{ src: "/media/x.webp", alt: "" }] })])[0]).toMatch(/alt/);
    expect(problemas([ok({ images: [{ src: "http://site.com/x.jpg", alt: "a" }] })])[0]).toMatch(/src/);
    expect(problemas([ok({ tina: { src: "/media/t.webp", alt: " " } })])[0]).toMatch(/^tina: alt/);
  });

  it("recusa variação com cor inexistente, SKU repetido, estoque quebrado ou EAN inválido", () => {
    expect(problemas([ok({ variants: [{ sku: "A", colorId: "azul", available: true }] })])[0]).toMatch(/colorId/);
    expect(problemas([ok({ variants: [{ sku: "A", colorId: "preto", available: true }, { sku: "A", colorId: "preto", available: true }] })])[0]).toMatch(/sku repetido/);
    expect(problemas([ok({ variants: [{ sku: "A", colorId: "preto", available: true, stock: 1.5 }] })])[0]).toMatch(/stock/);
    expect(problemas([ok({ variants: [{ sku: "A", colorId: "preto", available: true, ean: "123" }] })])[0]).toMatch(/ean/);
    expect(problemas([ok({ variants: [{ sku: "A", colorId: "preto", available: true, ean: "7891234567895" }] })])).toEqual([]);
  });

  it("recusa cor com hex ou família inválidos", () => {
    expect(problemas([ok({ colors: [{ id: "p", name: "Preto", hex: "preto", family: "preto" }] })])[0]).toMatch(/hex/);
    expect(problemas([ok({ colors: [{ id: "p", name: "Preto", hex: "#000", family: "roxo" as never }] })])[0]).toMatch(/family/);
  });

  it("preço \"de\" só acima do preço atual; preço negativo recusado", () => {
    expect(problemas([ok({ price: 100, compareAtPrice: 90 })])[0]).toMatch(/compareAtPrice/);
    expect(problemas([ok({ price: null, compareAtPrice: 90 })])[0]).toMatch(/compareAtPrice/);
    expect(problemas([ok({ price: 100, compareAtPrice: 120 })])).toEqual([]);
    expect(problemas([ok({ price: -1 })])[0]).toMatch(/preço/);
  });

  it("recusa data de lançamento e medidas fora do formato", () => {
    expect(problemas([ok({ isLaunch: true, launchedAt: "01/12/2026" })])[0]).toMatch(/launchedAt/);
    expect(problemas([ok({ frame: { medidas: { lente: -52 } } })])[0]).toMatch(/medidas/);
  });

  it("aponta incoerências sem esconder o produto", () => {
    expect(alertas([ok({ variants: [{ sku: "A", colorId: "preto", available: false }] })])).toEqual(['availability "disponivel", mas nenhuma variação está disponível']);
    expect(alertas([ok({ variants: [{ sku: "A", colorId: "preto", available: true, stock: 0 }] })])[0]).toMatch(/estoque 0/);
    expect(alertas([ok({ images: [] })])).toEqual(["produto sem foto"]);
    expect(alertas([ok({ isLaunch: true })])).toEqual(["lançamento sem launchedAt (data de lançamento)"]);
    expect(validateProducts([ok({ images: [] })]).products).toHaveLength(1);
  });
});
