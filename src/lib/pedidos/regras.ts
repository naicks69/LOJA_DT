import type { Centavos, EventoDoPedido, ItemDoPedido, StatusDoPedido } from "../../types/pedido.ts";

/**
 * Regras puras dos pedidos (sem rede, sem banco, sem cobrança). Valem para quando a venda for ligada;
 * hoje nenhuma tela cria pedido. Ver o contrato em src/types/pedido.ts.
 */

export const ROTULO_STATUS: Record<StatusDoPedido, string> = {
  "aguardando-pagamento": "Aguardando pagamento",
  "pagamento-recusado": "Pagamento recusado",
  pago: "Pagamento aprovado",
  "em-separacao": "Em separação",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
  devolvido: "Devolvido",
};

/**
 * Caminhos permitidos entre os status. Um pedido nunca "volta no tempo" (enviado → pago) nem sai de um
 * status final. Conferir com a plataforma que processar os pedidos antes de ligar a venda.
 */
export const TRANSICOES: Record<StatusDoPedido, readonly StatusDoPedido[]> = {
  "aguardando-pagamento": ["pago", "pagamento-recusado", "cancelado"],
  "pagamento-recusado": ["aguardando-pagamento", "cancelado"],
  pago: ["em-separacao", "cancelado"],
  "em-separacao": ["enviado", "cancelado"],
  enviado: ["entregue", "devolvido"],
  entregue: ["devolvido"],
  cancelado: [],
  devolvido: [],
};

export const STATUS_FINAIS: readonly StatusDoPedido[] = (Object.keys(TRANSICOES) as StatusDoPedido[]).filter((s) => TRANSICOES[s].length === 0);

export function podeMudarStatus(de: StatusDoPedido, para: StatusDoPedido): boolean {
  return TRANSICOES[de].includes(para);
}

/** O histórico começa aguardando pagamento, segue só caminhos permitidos e anda para a frente no tempo. */
export function historicoValido(eventos: EventoDoPedido[]): boolean {
  if (!eventos.length || eventos[0].status !== "aguardando-pagamento") return false;
  for (let i = 1; i < eventos.length; i++) {
    if (!podeMudarStatus(eventos[i - 1].status, eventos[i].status)) return false;
    if (Date.parse(eventos[i].em) < Date.parse(eventos[i - 1].em)) return false;
  }
  return true;
}

/** R$ em centavos inteiros (139.9 → 13990), sem erro de ponto flutuante. */
export function emCentavos(reais: number): Centavos {
  if (!Number.isFinite(reais) || reais < 0) throw new RangeError("valor em reais deve ser um número ≥ 0");
  return Math.round(reais * 100);
}

const centavosValidos = (n: number) => Number.isInteger(n) && n >= 0;

/** Soma do pedido. Recusa quantidade, preço, frete ou desconto fora do formato, e desconto maior que a compra. */
export function totaisDoPedido(itens: Pick<ItemDoPedido, "quantidade" | "precoUnitario">[], frete: Centavos, desconto: Centavos = 0): { subtotal: Centavos; total: Centavos } {
  if (!itens.length) throw new RangeError("pedido sem itens");
  for (const i of itens) {
    if (!Number.isInteger(i.quantidade) || i.quantidade < 1) throw new RangeError("quantidade deve ser inteiro ≥ 1");
    if (!centavosValidos(i.precoUnitario)) throw new RangeError("precoUnitario deve ser centavos inteiros ≥ 0");
  }
  if (!centavosValidos(frete) || !centavosValidos(desconto)) throw new RangeError("frete e desconto devem ser centavos inteiros ≥ 0");
  const subtotal = itens.reduce((s, i) => s + i.quantidade * i.precoUnitario, 0);
  if (desconto > subtotal + frete) throw new RangeError("desconto maior que o valor do pedido");
  return { subtotal, total: subtotal + frete - desconto };
}

/** O que a sacola guarda de cada item (src/store/cart.ts), sem depender do zustand. */
export interface LinhaDaSacola {
  productId: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  colorName?: string;
  unitPrice: number | null;
  qty: number;
  demo?: boolean;
}

/**
 * Converte a sacola nos itens do pedido. Recusa sacola vazia, item de demonstração e item sem preço:
 * esses nunca podem virar pedido. O preço da sacola é só uma cópia — antes de criar o pedido de verdade, o
 * servidor precisa conferir preço e estoque de cada SKU na fonte (Tray/SavWin) e usar o valor de lá.
 */
export function itensDaSacola(linhas: LinhaDaSacola[]): { ok: true; itens: ItemDoPedido[] } | { ok: false; motivo: string } {
  if (!linhas.length) return { ok: false, motivo: "A sacola está vazia." };
  if (linhas.some((l) => l.demo)) return { ok: false, motivo: "Itens de demonstração não podem ser comprados." };
  if (linhas.some((l) => l.unitPrice == null)) return { ok: false, motivo: "Há itens sem preço definido." };
  return {
    ok: true,
    itens: linhas.map((l) => ({
      productId: l.productId,
      slug: l.slug,
      sku: l.sku,
      nome: l.name,
      marca: l.brand,
      ...(l.colorName ? { cor: l.colorName } : {}),
      quantidade: l.qty,
      precoUnitario: emCentavos(l.unitPrice as number),
    })),
  };
}
