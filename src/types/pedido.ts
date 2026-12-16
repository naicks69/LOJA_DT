/**
 * Pedidos e clientes — CONTRATO para a fase de vendas.
 *
 * Nada aqui cria pedido, cobra, envia ou guarda dado: são os formatos que as telas (conta, acompanhamento
 * do pedido) e as integrações (Tray, empresa de pagamento, frete) vão usar quando forem ligadas. Hoje o
 * site não tem pedidos nem clientes cadastrados, e o checkout mostra que os pagamentos não estão ativos.
 *
 * Regras do contrato:
 * - Valores em CENTAVOS (inteiros), para não haver erro de arredondamento (R$ 139,90 = 13990).
 * - O item do pedido guarda uma cópia do nome, da cor e do preço NO MOMENTO da compra: se o produto mudar
 *   depois, o pedido continua mostrando o que foi comprado.
 * - Dados pessoais (nome, e-mail, telefone, CPF, endereço) só existem no servidor e na empresa de
 *   pagamento — nunca no armazenamento do navegador, em registros (logs) ou no monitoramento.
 * - Os status e as transições estão em src/lib/pedidos/regras.ts e precisam ser conferidos com a
 *   plataforma que vai processar os pedidos (Tray ou outra) antes de entrar no ar.
 */

/** Valor em centavos (inteiro ≥ 0). */
export type Centavos = number;

export type StatusDoPedido =
  | "aguardando-pagamento"
  | "pagamento-recusado"
  | "pago"
  | "em-separacao"
  | "enviado"
  | "entregue"
  | "cancelado"
  | "devolvido";

/** As formas de pagamento informadas pela DT Log (PAYMENT_METHODS em src/lib/site.ts). */
export type FormaDePagamento = "credito" | "debito" | "boleto";

export type StatusDoPagamento = "pendente" | "aprovado" | "recusado" | "estornado";

export interface ItemDoPedido {
  productId: string;
  slug: string;
  /** A variação comprada (cor + tamanho). */
  sku: string;
  nome: string;
  marca: string;
  cor?: string;
  tamanho?: string;
  quantidade: number;
  /** Preço de uma unidade no momento da compra. */
  precoUnitario: Centavos;
}

export interface Endereco {
  destinatario: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  /** Sigla do estado (UF). */
  uf: string;
}

export interface Pagamento {
  forma: FormaDePagamento;
  status: StatusDoPagamento;
  /** Só no crédito. */
  parcelas?: number;
  /** Identificador da transação na empresa de pagamento (nunca dados do cartão). */
  transacao?: string;
}

export interface Entrega {
  endereco: Endereco;
  /** Nome do serviço de entrega, como a transportadora informar. */
  servico?: string;
  /** Prazo informado pela transportadora no momento da compra, em dias úteis. */
  prazoDiasUteis?: number;
  valor: Centavos;
  codigoDeRastreio?: string;
}

export interface EventoDoPedido {
  status: StatusDoPedido;
  /** Data e hora (ISO 8601). */
  em: string;
  observacao?: string;
}

export interface Pedido {
  id: string;
  /** Número mostrado ao cliente. */
  numero: string;
  criadoEm: string;
  status: StatusDoPedido;
  clienteId: string;
  itens: ItemDoPedido[];
  subtotal: Centavos;
  frete: Centavos;
  desconto: Centavos;
  total: Centavos;
  entrega: Entrega;
  pagamento: Pagamento;
  /** Cada mudança de status, em ordem. */
  historico: EventoDoPedido[];
}

export interface Cliente {
  id: string;
  nome: string;
  email: string;
  telefone?: string;
  /** CPF só quando a nota fiscal ou a empresa de pagamento exigir. */
  cpf?: string;
  enderecos: Endereco[];
  criadoEm: string;
  /** Versões dos Termos de Uso e da Política de Privacidade aceitas no cadastro, e quando. */
  aceites: { termos: string; privacidade: string; em: string };
  /** Só com consentimento explícito, que pode ser retirado a qualquer momento. */
  aceitaComunicacoes: boolean;
}
