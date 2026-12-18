import { describe, expect, it } from "vitest";
import { emCentavos, historicoValido, itensDaSacola, podeMudarStatus, ROTULO_STATUS, STATUS_FINAIS, TRANSICOES, totaisDoPedido } from "./regras";
import { PAYMENT_METHODS } from "@/lib/site";

/** Valores de TESTE (não são preços da loja). */
describe("regras dos pedidos", () => {
  it("todo status tem rótulo e transições que apontam para status existentes", () => {
    for (const [de, paras] of Object.entries(TRANSICOES)) {
      expect(ROTULO_STATUS[de as keyof typeof ROTULO_STATUS]).toBeTruthy();
      for (const p of paras) expect(p in TRANSICOES).toBe(true);
    }
    expect([...STATUS_FINAIS].sort()).toEqual(["cancelado", "devolvido"]);
  });

  it("pedido não volta no tempo nem sai de status final", () => {
    expect(podeMudarStatus("aguardando-pagamento", "pago")).toBe(true);
    expect(podeMudarStatus("enviado", "pago")).toBe(false);
    expect(podeMudarStatus("cancelado", "pago")).toBe(false);
    expect(podeMudarStatus("entregue", "cancelado")).toBe(false);
  });

  it("confere o histórico inteiro", () => {
    const t = (status: keyof typeof TRANSICOES, em: string) => ({ status, em });
    expect(historicoValido([t("aguardando-pagamento", "2026-01-01T10:00:00Z"), t("pago", "2026-01-01T10:05:00Z"), t("em-separacao", "2026-01-02T09:00:00Z")])).toBe(true);
    expect(historicoValido([t("pago", "2026-01-01T10:00:00Z")])).toBe(false);
    expect(historicoValido([t("aguardando-pagamento", "2026-01-02T10:00:00Z"), t("pago", "2026-01-01T10:00:00Z")])).toBe(false);
    expect(historicoValido([])).toBe(false);
  });

  it("converte reais em centavos sem erro de arredondamento", () => {
    expect(emCentavos(139.9)).toBe(13990);
    expect(emCentavos(0.1 + 0.2)).toBe(30);
    expect(() => emCentavos(-1)).toThrow();
    expect(() => emCentavos(Number.NaN)).toThrow();
  });

  it("soma o pedido e recusa valores fora do formato", () => {
    expect(totaisDoPedido([{ quantidade: 2, precoUnitario: 1000 }, { quantidade: 1, precoUnitario: 550 }], 1500, 500)).toEqual({ subtotal: 2550, total: 3550 });
    expect(() => totaisDoPedido([], 0)).toThrow(/sem itens/);
    expect(() => totaisDoPedido([{ quantidade: 0, precoUnitario: 1 }], 0)).toThrow(/quantidade/);
    expect(() => totaisDoPedido([{ quantidade: 1, precoUnitario: 10.5 }], 0)).toThrow(/centavos/);
    expect(() => totaisDoPedido([{ quantidade: 1, precoUnitario: 100 }], 0, 200)).toThrow(/desconto/);
  });

  it("a sacola só vira pedido sem item de demonstração e sem item sem preço", () => {
    const linha = { productId: "p", slug: "p", sku: "S", name: "Modelo", brand: "VDT", unitPrice: 99.9, qty: 2 };
    expect(itensDaSacola([])).toEqual({ ok: false, motivo: "A sacola está vazia." });
    expect(itensDaSacola([{ ...linha, demo: true }]).ok).toBe(false);
    expect(itensDaSacola([{ ...linha, unitPrice: null }]).ok).toBe(false);
    expect(itensDaSacola([linha])).toEqual({ ok: true, itens: [{ productId: "p", slug: "p", sku: "S", nome: "Modelo", marca: "VDT", quantidade: 2, precoUnitario: 9990 }] });
  });

  it("as formas de pagamento do contrato são as informadas pela DT Log (só boleto da DT Log, 2026-12-18)", () => {
    expect(PAYMENT_METHODS).toEqual(["Boleto"]);
  });
});
