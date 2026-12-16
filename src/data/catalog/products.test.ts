import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import rawProducts from "./products.json";
import { validateProducts } from "@/lib/validate";

/**
 * Conferência do cadastro REAL (src/data/catalog/products.json). Rode `npm test` antes de publicar um
 * catálogo novo: cada problema aparece com a posição do item e o que corrigir. Itens com problema não
 * derrubam o site (são ignorados), mas também não aparecem — por isso o teste falha.
 */
describe("cadastro de produtos (products.json)", () => {
  const { products, issues, alertas } = validateProducts(rawProducts);

  it("nenhum item com erro de cadastro", () => {
    expect(issues.map((i) => `item ${i.index}${i.id ? ` (${i.id})` : ""}: ${i.problem}`)).toEqual([]);
  });

  it("toda foto do próprio site existe em public/", () => {
    const fotos = products.flatMap((p) => [...p.images, ...p.colors.flatMap((c) => c.images ?? []), ...(p.tina ? [p.tina] : [])]);
    const faltando = fotos.filter((f) => f.src.startsWith("/media/") && !existsSync(`public${f.src}`)).map((f) => f.src);
    expect(faltando).toEqual([]);
  });

  it("alertas de cadastro ficam listados (não impedem a publicação)", () => {
    if (alertas.length) console.warn(alertas.map((a) => `item ${a.index}${a.id ? ` (${a.id})` : ""}: ${a.problem}`).join("\n"));
    expect(Array.isArray(alertas)).toBe(true);
  });

  it("fase 1: nenhum produto cadastrado (os itens de demonstração não entram aqui)", () => {
    // Quando o catálogo real chegar (fase 2), apague este teste.
    expect(products).toEqual([]);
  });
});
