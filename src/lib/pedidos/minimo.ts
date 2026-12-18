import type { StatusDoPedido } from "../../types/pedido.ts";

/**
 * Pedido mínimo (decisão da DT Log, 2026-12-18): na primeira compra, a loja nova leva no mínimo 20 peças,
 * somando as unidades (pode repetir o mesmo modelo). Lojas que já são clientes da DT Log não têm esse mínimo.
 * Quem compra: só lojas e óticas, com CNPJ, da rede ou de fora dela.
 *
 * A sacola só avisa; quem decide é o servidor, na hora de criar o pedido, com a conta da loja e os pedidos dela.
 * "Primeira compra" = a loja ainda não tem pedido que valeu (pedido cancelado ou recusado não conta).
 */
export const MINIMO_PRIMEIRA_COMPRA = 20;

/** Pedidos que não contam como compra feita. */
const NAO_CONTA: readonly StatusDoPedido[] = ["cancelado", "pagamento-recusado"];

export interface SituacaoDaLoja {
  /** Já é cliente da DT Log fora do site (lista de clientes atuais). */
  clienteAtual: boolean;
  /** Status dos pedidos que a loja já fez no site. */
  pedidos: readonly StatusDoPedido[];
}

export const primeiraCompra = (loja: SituacaoDaLoja) => !loja.pedidos.some((s) => !NAO_CONTA.includes(s));

/** Peças exigidas neste pedido: 20 para loja nova na primeira compra; nenhum mínimo nos outros casos. */
export function minimoDePecas(loja: SituacaoDaLoja): number {
  return !loja.clienteAtual && primeiraCompra(loja) ? MINIMO_PRIMEIRA_COMPRA : 0;
}

/** Soma das unidades (quantidade inválida não conta). */
export const totalDePecas = (linhas: readonly { qty: number }[]) =>
  linhas.reduce((t, l) => t + (Number.isInteger(l.qty) && l.qty > 0 ? l.qty : 0), 0);

export interface ConferenciaDoMinimo {
  minimo: number;
  pecas: number;
  faltam: number;
  ok: boolean;
}

export function conferirMinimo(linhas: readonly { qty: number }[], loja: SituacaoDaLoja): ConferenciaDoMinimo {
  const minimo = minimoDePecas(loja);
  const pecas = totalDePecas(linhas);
  return { minimo, pecas, faltam: Math.max(0, minimo - pecas), ok: pecas > 0 && pecas >= minimo };
}
