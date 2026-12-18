import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { ehRespostaBusca, ehRespostaProdutos, emPartes, lerSlugs, LIMITE_RESULTADOS_BUSCA, LIMITE_SLUGS } from "./catalogo-api";
import { GET as buscar } from "@/app/api/busca/route";
import { GET as produtos } from "@/app/api/catalogo/produtos/route";

describe("contrato das rotas do catálogo", () => {
  it("lê os endereços dos favoritos com segurança", () => {
    expect(lerSlugs(null)).toEqual([]);
    expect(lerSlugs("a,b,,a, c ")).toEqual(["a", "b", "c"]);
    expect(lerSlugs("ok,../segredo")).toBeNull();
    expect(lerSlugs("<script>")).toBeNull();
    expect(lerSlugs(Array.from({ length: LIMITE_SLUGS + 1 }, (_, i) => `p${i}`).join(","))).toBeNull();
  });

  it("divide listas longas em partes", () => {
    expect(emPartes([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(emPartes([])).toEqual([]);
  });

  it("recusa respostas fora do formato", () => {
    expect(ehRespostaBusca({ produtos: [], catalogoPublicado: false })).toBe(true);
    expect(ehRespostaBusca({ produtos: [{ slug: "a", nome: "A", categoria: "VDT" }], catalogoPublicado: true })).toBe(true);
    expect(ehRespostaBusca({ produtos: [{ slug: "A B", nome: "A", categoria: "VDT" }], catalogoPublicado: true })).toBe(false);
    expect(ehRespostaBusca({ produtos: "x" })).toBe(false);
    expect(ehRespostaProdutos({ produtos: [] })).toBe(true);
    expect(ehRespostaProdutos({ produtos: [{ id: "x" }] })).toBe(false);
    expect(ehRespostaProdutos(null)).toBe(false);
  });
});

describe("rotas /api/busca e /api/catalogo/produtos (catálogo da Tray)", () => {
  it("busca acha peças reais, no máximo o limite, e nunca manda preço", async () => {
    const r = buscar(new NextRequest("http://localhost/api/busca?q=vdt"));
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toMatch(/max-age=60/);
    const corpo = await r.json();
    expect(ehRespostaBusca(corpo)).toBe(true);
    expect(corpo.catalogoPublicado).toBe(true);
    expect(corpo.produtos.length).toBeGreaterThan(0);
    expect(corpo.produtos.length).toBeLessThanOrEqual(LIMITE_RESULTADOS_BUSCA);
    expect(JSON.stringify(corpo)).not.toMatch(/"price":\s*\d/);
  });

  it("busca aceita termo enorme sem erro (corta no limite)", async () => {
    const r = buscar(new NextRequest(`http://localhost/api/busca?q=${"a".repeat(5000)}`));
    expect(r.status).toBe(200);
  });

  it("produtos por endereço: lista válida → 200; endereço inválido → 400", async () => {
    const ok = produtos(new NextRequest("http://localhost/api/catalogo/produtos?slugs=modelo-a,modelo-b"));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ produtos: [] });
    const ruim = produtos(new NextRequest("http://localhost/api/catalogo/produtos?slugs=..%2Fx"));
    expect(ruim.status).toBe(400);
    expect(ruim.headers.get("cache-control")).toBe("no-store");
  });
});
