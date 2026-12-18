/**
 * Informações empresariais e comerciais usadas nas páginas institucionais, no rodapé e nos blocos de
 * transparência (produto, sacola, checkout).
 *
 * Regra: nada aqui é inventado. `valor: null` quer dizer que a DT Log ainda precisa informar; o site mostra
 * no lugar um marcador "A preencher" bem visível (componente `Campo`). Para preencher, troque o `null`
 * pelo texto definitivo. A lista completa do que falta sai com `npm run pendencias`.
 *
 * Importa com extensão `.ts` para também rodar no script de pendências (Node, sem o bundler).
 */
import { CONTACT } from "../lib/site.ts";

export type Grupo = "empresa" | "privacidade" | "pagamento" | "entrega" | "trocas" | "garantia" | "termos";

export const GRUPOS: Record<Grupo, string> = {
  empresa: "Identificação da empresa e atendimento",
  privacidade: "Privacidade e dados pessoais (LGPD)",
  pagamento: "Preços e pagamento",
  entrega: "Entrega",
  trocas: "Cancelamento, trocas, devoluções e reembolso",
  garantia: "Garantia",
  termos: "Termos de uso e regras de compra",
};

export interface InfoCampo {
  grupo: Grupo;
  rotulo: string;
  /** null = a DT Log ainda precisa informar. */
  valor: string | null;
  /** Por que o campo é pedido: exigência legal ou onde aparece no site. */
  motivo: string;
}

const campo = (grupo: Grupo, rotulo: string, motivo: string, valor: string | null = null): InfoCampo => ({ grupo, rotulo, valor, motivo });

export const INFO = {
  // ── Empresa e atendimento ───────────────────────────────────────────────────────────────────────
  nomeLoja: campo("empresa", "Nome da loja", "Identificação em todas as páginas.", "DT Log"),
  razaoSocial: campo(
    "empresa",
    "Razão social",
    "Lojas virtuais precisam mostrar o nome empresarial (Decreto 7.962/2013, art. 2º, I). É também quem responde pelos dados (controlador, LGPD). Atenção: o rodapé ainda mostra \"Visão de Todos Distribuidora\"; confirmar qual é a razão social correta da DT Log.",
  ),
  cnpj: campo("empresa", "CNPJ", "Decreto 7.962/2013, art. 2º, I.", "46.366.685/0001-95"),
  endereco: campo(
    "empresa",
    "Endereço completo (rua, número, bairro, cidade, UF e CEP)",
    "Endereço físico para localização e contato (Decreto 7.962/2013, art. 2º, II).",
    "Rua São Benedito, 2498, São Paulo – SP, CEP 04735-005",
  ),
  telefone: campo("empresa", "Telefone", "Atendimento.", CONTACT.phone),
  whatsapp: campo("empresa", "WhatsApp", "Atendimento.", CONTACT.whatsapp),
  email: campo("empresa", "E-mail de atendimento", "Atendimento.", CONTACT.email),
  horario: campo("empresa", "Horário de atendimento", "Atendimento.", CONTACT.hours),
  prazoResposta: campo("empresa", "Prazo de resposta do atendimento", "Atendimento eficaz em meio eletrônico (Decreto 7.962/2013, art. 4º, V).", "em até 20 minutos"),

  // ── Privacidade (LGPD) ──────────────────────────────────────────────────────────────────────────
  encarregado: campo(
    "privacidade",
    "Encarregado pelo tratamento de dados (nome) e seu contato",
    "A identidade e o contato do encarregado devem ser divulgados (LGPD, art. 41, §1º). Empresas de pequeno porte podem ser dispensadas de indicar um, mas precisam manter um canal de comunicação: confirmar com o jurídico.",
  ),
  canalPrivacidade: campo(
    "privacidade",
    "Canal para pedidos sobre dados pessoais (e-mail ou formulário)",
    "Para o titular exercer os direitos do art. 18 da LGPD.",
    `WhatsApp ${CONTACT.whatsapp}`,
  ),
  plataforma: campo(
    "privacidade",
    "Plataforma de e-commerce que vai guardar cadastros e pedidos",
    "Quem trata dados em nome da DT Log (operador) e onde os dados ficam.",
    "Render (serviço de hospedagem do site e do banco de dados da DT Log)",
  ),
  gateway: campo("privacidade", "Empresa de pagamento (gateway)", "Recebe os dados de pagamento; precisa constar na Política de Privacidade."),
  transportadorasDados: campo("privacidade", "Transportadoras que recebem nome, telefone e endereço", "Compartilhamento de dados para a entrega.", "Correios"),
  servidores: campo("privacidade", "País ou região dos servidores de hospedagem e da plataforma", "Transferência internacional de dados (LGPD, art. 33)."),
  retencaoCadastro: campo(
    "privacidade",
    "Por quanto tempo guardar o cadastro de clientes sem compras",
    "Término do tratamento e eliminação (LGPD, arts. 15 e 16).",
    "apagado depois de 2 anos sem acesso",
  ),
  retencaoPedidos: campo("privacidade", "Por quanto tempo guardar pedidos e notas fiscais", "Prazo das obrigações fiscais: confirmar com a contabilidade.", "5 anos"),
  segurancaInterna: campo("privacidade", "Medidas internas de segurança (quem acessa os dados, controle de acesso, cópias de segurança)", "Segurança dos dados (LGPD, art. 46)."),
  comunicacoes: campo(
    "privacidade",
    "Se a DT Log vai enviar e-mail ou WhatsApp de marketing (e como a pessoa se descadastra)",
    "Comunicação de marketing depende de consentimento ou outra base legal válida.",
    "Consentimento (inciso I), dado ao criar a conta: a pessoa marca se quer receber notificações e promoções por e-mail e WhatsApp. A opção vem desmarcada",
  ),

  // ── Preços e pagamento ──────────────────────────────────────────────────────────────────────────
  formasPagamento: campo("pagamento", "Formas de pagamento", "Condições integrais da oferta (Decreto 7.962/2013, art. 2º, V).", "boleto da DT Log, enviado para a loja depois do pedido"),
  parcelamento: campo("pagamento", "Parcelamento no crédito (número de parcelas, valor mínimo da parcela e juros)", "Condições de pagamento visíveis antes da compra."),
  boleto: campo("pagamento", "Boleto: vencimento e quando o pedido é confirmado", "Condições de pagamento."),
  descontos: campo("pagamento", "Descontos por forma de pagamento (se houver)", "Só aparece se a DT Log oferecer."),
  precoErro: campo("pagamento", "O que acontece em caso de erro evidente de preço ou falta de estoque", "Regra de oferta nos Termos de Uso; revisar com o jurídico."),

  // ── Entrega ─────────────────────────────────────────────────────────────────────────────────────
  areaEntrega: campo("entrega", "Regiões atendidas", "Disponibilidade da entrega (Decreto 7.962/2013, art. 2º, V).", "Todo o Brasil"),
  prazoPostagem: campo(
    "entrega",
    "Prazo para separar e enviar o pedido (dias úteis após a confirmação do pagamento)",
    "Prazo de entrega = preparação + transporte.",
    "2 dias úteis após a confirmação do pagamento",
  ),
  transportadoras: campo("entrega", "Transportadoras ou Correios", "Política de Entrega.", "Correios"),
  freteGratis: campo("entrega", "Regra de frete grátis (se houver)", "Só aparece se a DT Log oferecer."),
  retirada: campo("entrega", "Retirada no local (se houver): endereço e horário", "Só aparece se a DT Log oferecer."),
  rastreamento: campo("entrega", "Como o cliente acompanha a entrega", "Política de Entrega.", "por mensagem no WhatsApp e no e-mail"),
  ausencia: campo(
    "entrega",
    "O que acontece se ninguém receber ou o endereço estiver errado",
    "Política de Entrega.",
    "o pedido volta para a agência dos Correios da cidade e, se mais uma tentativa não der certo, retorna para a DT Log",
  ),
  avaria: campo("entrega", "O que fazer se a embalagem chegar violada ou o produto danificado", "Política de Entrega."),

  // ── Cancelamento, trocas e reembolso ────────────────────────────────────────────────────────────
  canalTrocas: campo("trocas", "Como pedir cancelamento, troca ou devolução (canal e passo a passo)", "Meio claro para o direito de arrependimento (Decreto 7.962/2013, art. 5º)."),
  logisticaReversa: campo("trocas", "Como o produto volta (código de postagem, coleta) e quem paga esse frete em cada caso", "Política de Trocas e Devoluções."),
  condicaoProduto: campo("trocas", "Como o produto deve ser devolvido (embalagem, acessórios, nota fiscal)", "Revisar com o jurídico: não pode impedir o direito de arrependimento."),
  trocaOutrosMotivos: campo("trocas", "Troca por modelo, cor ou tamanho depois dos 7 dias (se a DT Log oferecer) e o prazo", "Política própria da DT Log."),
  cancelamentoPedido: campo("trocas", "Como cancelar um pedido antes do envio e o que acontece depois do envio", "Regras de cancelamento."),
  formaReembolso: campo("trocas", "Forma de reembolso em cada forma de pagamento (estorno no cartão, depósito etc.)", "Regras de reembolso."),
  prazoReembolso: campo("trocas", "Prazo para o reembolso", "Regras de reembolso."),
  personalizados: campo("trocas", "Se haverá produtos personalizados (por exemplo, com lentes de grau montadas) e as regras para eles", "Revisar com o jurídico."),

  // ── Garantia ────────────────────────────────────────────────────────────────────────────────────
  garantiaContratual: campo("garantia", "Garantia além da legal: prazo e quem oferece (DT Log ou fabricante de cada marca)", "Garantia contratual complementa a legal (CDC, art. 50)."),
  coberturaGarantia: campo("garantia", "O que a garantia cobre e o que não cobre", "Garantia."),
  acionarGarantia: campo("garantia", "Como acionar a garantia e quais documentos enviar", "Garantia."),

  // ── Termos e regras de compra ───────────────────────────────────────────────────────────────────
  publico: campo(
    "termos",
    "Quem compra na loja: consumidor final, óticas/franqueados (revenda) ou os dois",
    "Muda as regras aplicáveis: o Código de Defesa do Consumidor protege o consumidor final; compras para revenda seguem o contrato comercial.",
    // Resposta da DT Log (2026-12-18): qualquer loja compra, da rede ou de fora; o consumidor final não.
    "lojas e óticas (pessoa jurídica, com CNPJ), para revenda; o consumidor final não compra no site",
  ),
  pedidoMinimo: campo(
    "termos",
    "Pedido mínimo",
    "Regra de compra que aparece antes de finalizar o pedido.",
    // Decisão da DT Log (2026-12-18): mínimo só na primeira compra de loja nova, somando as unidades.
    "na primeira compra, a loja nova leva no mínimo 20 peças, somando as unidades (pode repetir o mesmo modelo). Lojas que já são clientes da DT Log não têm esse mínimo",
  ),
  confirmacaoPedido: campo("termos", "Como o cliente recebe a confirmação do pedido (e-mail, WhatsApp)", "Confirmação imediata do pedido (Decreto 7.962/2013, art. 4º, III)."),
  idadeMinima: campo("termos", "Idade mínima para criar conta e comprar", "Termos de Uso."),
  foro: campo("termos", "Cidade e UF do foro (para quem não é consumidor)", "Termos de Uso; para consumidores vale o domicílio deles (CDC, art. 101, I)."),
  dataPublicacao: campo("termos", "Data de publicação das políticas (depois da revisão jurídica)", "Aparece no topo de cada política."),
} satisfies Record<string, InfoCampo>;

export type InfoId = keyof typeof INFO;

/**
 * O que a loja faz hoje. Os textos "hoje" das políticas e dos blocos de transparência saem daqui, para
 * nunca afirmar que algo funciona antes de funcionar.
 */
export const LOJA: {
  /** A DT Log vende produtos; não há assinatura nem serviço recorrente. Com `false`, nada de renovação aparece. */
  assinaturas: boolean;
  pagamentosAtivos: boolean;
  freteAtivo: boolean;
  contaAtiva: boolean;
  /** Consumidor final compra no site? Resposta da DT Log (2026-12-18): não, só lojas com CNPJ. */
  vendeAoConsumidor: boolean;
} = {
  assinaturas: false,
  pagamentosAtivos: false,
  freteAtivo: false,
  contaAtiva: false,
  vendeAoConsumidor: false,
};

/** Prazos que vêm da lei (não são condição comercial da DT Log). */
export const LEI = {
  arrependimentoDias: 7, // CDC, art. 49
  garantiaLegalDuraveisDias: 90, // CDC, art. 26, II
  respostaTitularDias: 15, // LGPD, art. 19, II
  registrosAcessoMeses: 6, // Marco Civil da Internet, art. 15
} as const;

export function pendencias(): { id: InfoId; campo: InfoCampo }[] {
  return (Object.keys(INFO) as InfoId[]).filter((id) => INFO[id].valor == null).map((id) => ({ id, campo: INFO[id] }));
}
