import { describe, expect, it } from "vitest";
import { conferirMinimo, MINIMO_PRIMEIRA_COMPRA, minimoDePecas, primeiraCompra, totalDePecas } from "./minimo";
import { INFO } from "@/data/empresa";

const nova = { clienteAtual: false, pedidos: [] as const };

describe("pedido mínimo da primeira compra (decisão de 2026-12-18)", () => {
  it("loja nova na primeira compra: 20 peças", () => {
    expect(MINIMO_PRIMEIRA_COMPRA).toBe(20);
    expect(minimoDePecas(nova)).toBe(20);
  });

  it("cliente atual da DT Log não tem mínimo", () => {
    expect(minimoDePecas({ clienteAtual: true, pedidos: [] })).toBe(0);
  });

  it("depois de um pedido que valeu, a primeira compra já foi feita; cancelado ou recusado não conta", () => {
    expect(primeiraCompra({ clienteAtual: false, pedidos: ["cancelado", "pagamento-recusado"] })).toBe(true);
    expect(primeiraCompra({ clienteAtual: false, pedidos: ["aguardando-pagamento"] })).toBe(false);
    expect(minimoDePecas({ clienteAtual: false, pedidos: ["entregue"] })).toBe(0);
  });

  it("soma as unidades: pode repetir o mesmo modelo", () => {
    expect(totalDePecas([{ qty: 10 }, { qty: 10 }])).toBe(20);
    expect(totalDePecas([{ qty: 2 }, { qty: -1 }, { qty: 1.5 }])).toBe(2);
    expect(conferirMinimo([{ qty: 20 }], nova)).toEqual({ minimo: 20, pecas: 20, faltam: 0, ok: true });
    expect(conferirMinimo([{ qty: 5 }, { qty: 6 }], nova)).toEqual({ minimo: 20, pecas: 11, faltam: 9, ok: false });
  });

  it("sem mínimo, basta ter peça na sacola", () => {
    const cliente = { clienteAtual: true, pedidos: [] };
    expect(conferirMinimo([{ qty: 1 }], cliente).ok).toBe(true);
    expect(conferirMinimo([], cliente).ok).toBe(false);
  });

  it("o texto do site diz o mesmo número", () => {
    expect(INFO.pedidoMinimo.valor).toContain(`${MINIMO_PRIMEIRA_COMPRA} peças`);
    expect(INFO.publico.valor).toMatch(/CNPJ/);
  });
});
