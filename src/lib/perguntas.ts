/**
 * Perguntas frequentes (/perguntas-frequentes).
 *
 * Cada resposta é montada só com informação oficial que já está no site: dados da empresa
 * (src/data/empresa.ts), marcas, coleções, fornecedores, contatos e o conteúdo enviado pela DT Log
 * (src/data/conteudo.ts). Quando falta o dado de uma resposta, a pergunta NÃO aparece (nem no site nem
 * nos dados estruturados para os buscadores) e entra na lista de pendências; aparece sozinha quando o
 * dado for preenchido. Assim nenhuma resposta é inventada nem fica pela metade.
 */
import { INFO, LEI, LOJA } from "@/data/empresa";
import { brands } from "@/data/brands";
import { suppliers } from "@/data/suppliers";
import { CONTEUDO, paginaPronta } from "@/data/conteudo";
import { colecoesPublicadas, colecaoHref } from "@/lib/colecoes";
import { getAllProducts } from "@/lib/catalog";
import { CONTACT, PAYMENT_METHODS } from "@/lib/site";

/** Um pedaço de texto ou um link interno. */
export type Trecho = string | { href: string; texto: string };
export type Paragrafo = Trecho[];

export const TEMAS = {
  compra: "Comprar na DT Log",
  marcas: "Marcas, coleções e lançamentos",
  lojistas: "Para óticas e lojistas",
  atendimento: "Atendimento e cuidados",
  outras: "Outras dúvidas",
} as const;

export type Tema = keyof typeof TEMAS;

export interface Pergunta {
  id: string;
  tema: Tema;
  pergunta: string;
  resposta: Paragrafo[];
}

interface Definicao {
  id: string;
  tema: Tema;
  pergunta: string;
  /** O que a DT Log precisa informar para a pergunta aparecer (quando depende de algo). */
  depende?: string;
  /** null = ainda falta informação oficial. */
  resposta: () => Paragrafo[] | null;
}

const v = (id: keyof typeof INFO) => INFO[id].valor;
const link = (href: string, texto: string) => ({ href, texto });
/** "a, b e c" */
export const juntar = (itens: readonly string[]) =>
  itens.length <= 1 ? (itens[0] ?? "") : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
const minusculaInicial = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const ponto = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

const catalogoVazio = () => getAllProducts().filter((p) => !p.demo).length === 0;
/** "telefone ou WhatsApp (11) …, de segunda a sexta…" */
const contato = () => `telefone ou WhatsApp ${CONTACT.phone}, ${minusculaInicial(CONTACT.hours)}`;

const DEFINICOES: Definicao[] = [
  // ── Comprar ─────────────────────────────────────────────────────────────────────────────────────
  {
    id: "comprar-pelo-site",
    tema: "compra",
    pergunta: "Já dá para comprar pelo site?",
    depende: "Como comprar pelo site, quando os pagamentos forem ativados",
    resposta: () =>
      LOJA.pagamentosAtivos
        ? null
        : [
            [
              catalogoVazio()
                ? "Ainda não. O catálogo da loja virtual está em preparação e o pagamento pelo site ainda não está ativo: nenhum pedido é criado e nenhuma cobrança é feita."
                : "Ainda não. O pagamento pelo site ainda não está ativo: nenhum pedido é criado e nenhuma cobrança é feita.",
            ],
            [`Enquanto isso, fale com a DT Log pelo ${contato()}.`],
          ],
  },
  {
    id: "quem-pode-comprar",
    tema: "lojistas",
    pergunta: "Quem pode comprar no site? Existe pedido mínimo?",
    depende: `${INFO.publico.rotulo}; ${INFO.pedidoMinimo.rotulo}`,
    resposta: () =>
      v("publico") && v("pedidoMinimo")
        ? [
            [`Vendemos para ${ponto(v("publico")!)}`],
            [`Pedido mínimo: ${ponto(v("pedidoMinimo")!)}`],
            ["O preço das peças aparece para a loja que entrou com o login dela."],
          ]
        : null,
  },
  {
    id: "formas-de-pagamento",
    tema: "compra",
    pergunta: "Quais são as formas de pagamento?",
    resposta: () => {
      const formas = PAYMENT_METHODS.map((f, i) => (i === 0 ? f : minusculaInicial(f)));
      const p: Paragrafo[] = [[`${juntar(formas)}.`]];
      if (v("parcelamento")) p.push([`Parcelamento no crédito: ${ponto(v("parcelamento")!)}`]);
      if (v("descontos")) p.push([`Descontos: ${ponto(v("descontos")!)}`]);
      if (!LOJA.pagamentosAtivos) p.push(["O pagamento pelo site ainda não está ativo."]);
      return p;
    },
  },
  {
    id: "prazo-de-entrega",
    tema: "compra",
    pergunta: "Qual é o prazo de entrega?",
    depende: `${INFO.prazoPostagem.rotulo}; ${INFO.areaEntrega.rotulo}`,
    resposta: () =>
      v("prazoPostagem") && v("areaEntrega")
        ? [
            [`Separação e envio: ${ponto(v("prazoPostagem")!)}`],
            [`Regiões atendidas: ${ponto(v("areaEntrega")!)}`],
            ["Os detalhes estão na ", link("/politica-de-entrega", "Política de Entrega"), "."],
          ]
        : null,
  },
  {
    id: "desistencia",
    tema: "compra",
    pergunta: "Posso desistir da compra?",
    // A resposta abaixo é a do consumidor (CDC). Como só lojas compram (2026-12-18), ela não aparece; a regra
    // de desistência e troca para lojas é o item AX do formulário da DT Log.
    depende: `${INFO.canalTrocas.rotulo}; regra de desistência e troca para lojas (compra para revenda)`,
    resposta: () =>
      LOJA.vendeAoConsumidor && v("canalTrocas") && v("publico")
        ? [
            [
              `Sim. Em compras feitas pela internet, o consumidor pode desistir em até ${LEI.arrependimentoDias} dias, contados do recebimento do produto (Código de Defesa do Consumidor, art. 49).`,
            ],
            [`Como pedir: ${ponto(v("canalTrocas")!)}`],
            ["Mais detalhes em ", link("/trocas-e-devolucoes", "Trocas e Devoluções"), "."],
          ]
        : null,
  },
  {
    id: "garantia",
    tema: "compra",
    pergunta: "Qual é a garantia das armações?",
    depende: `${INFO.garantiaContratual.rotulo}; ${INFO.acionarGarantia.rotulo}`,
    resposta: () =>
      v("garantiaContratual") && v("acionarGarantia")
        ? [
            [
              `Armações e óculos são produtos duráveis: o prazo para reclamar de um defeito é de ${LEI.garantiaLegalDuraveisDias} dias (Código de Defesa do Consumidor, art. 26, II).`,
            ],
            [`Garantia da DT Log ou do fabricante: ${ponto(v("garantiaContratual")!)}`],
            [`Como acionar: ${ponto(v("acionarGarantia")!)}`],
            ["Mais detalhes em ", link("/garantia", "Garantia"), "."],
          ]
        : null,
  },

  // ── Marcas, coleções e lançamentos ──────────────────────────────────────────────────────────────
  {
    id: "marcas",
    tema: "marcas",
    pergunta: "Quais marcas a DT Log tem?",
    resposta: () => [
      [`São ${brands.length} marcas: ${juntar(brands.map((b) => b.name))}.`],
      ["Cada uma tem a sua página, com fotografias reais de uma armação da linha: veja em ", link("/marcas", "Marcas"), "."],
    ],
  },
  {
    id: "colecao-fotossensivel",
    tema: "marcas",
    pergunta: "O que é a Coleção Fotossensível?",
    resposta: () => {
      const c = colecoesPublicadas().find((x) => x.slug === "fotossensivel");
      if (!c) return null;
      return [
        [c.resumo],
        ["Na ", link(colecaoHref(c), "página da coleção"), " há um teste virtual da lente, feito com quadros reais do filme da coleção."],
      ];
    },
  },
  {
    id: "tina",
    tema: "marcas",
    pergunta: "Quem é a Tina?",
    resposta: () => [
      ["A Tina é a embaixadora digital da DT Log: é ela quem apresenta os lançamentos, as notícias e as promoções da marca."],
      ["Os lançamentos ficam em ", link("/lancamentos", "Lançamentos"), " e as notícias e promoções em ", link("/novidades", "Novidades"), "."],
    ],
  },
  {
    id: "modelos-e-precos",
    tema: "marcas",
    pergunta: "Onde vejo os modelos e os preços?",
    resposta: () =>
      catalogoVazio()
        ? [
            ["Os modelos entram no catálogo com fotos, cores e preços reais à medida que são cadastrados. Por enquanto, o catálogo está em preparação."],
            ["Enquanto isso, veja as fotografias reais de cada linha em ", link("/marcas", "Marcas"), " e as ", link("/colecoes", "Coleções"), "."],
          ]
        : [["No ", link("/armacoes", "catálogo de armações"), ", com filtro por marca. Cada modelo tem a sua página, com fotos e ficha técnica; o preço aparece para a loja que entrou com o login dela."]],
  },

  // ── Óticas e lojistas ───────────────────────────────────────────────────────────────────────────
  {
    id: "fornecedores",
    tema: "lojistas",
    pergunta: "Como a minha ótica compra dos fornecedores homologados?",
    resposta: () => {
      const comPlataforma = suppliers.filter((s) => s.site).map((s) => s.name);
      const peloCatalogo = suppliers.filter((s) => !s.site).map((s) => s.name);
      const ambos = suppliers.filter((s) => s.site && s.whatsapp).map((s) => s.name);
      return [
        [`A DT Log trabalha com ${suppliers.length} fornecedores homologados: ${juntar(suppliers.map((s) => s.name))}.`],
        [
          `Na ${juntar(comPlataforma)}, a DT Log faz o cadastro da sua loja na plataforma do fornecedor (o pedido de cadastro é feito pelo WhatsApp) e, depois da liberação, os pedidos são feitos na plataforma. Na ${juntar(peloCatalogo)}, você solicita o catálogo à DT Log pelo WhatsApp e o pedido é feito por intermédio da DT Log.${
            ambos.length ? ` Na ${juntar(ambos)}, as grifes que não estão na plataforma também são pedidas pelo catálogo.` : ""
          }`,
        ],
        ["Grifes, pedido mínimo e pagamento de cada fornecedor estão em ", link("/fornecedores", "Fornecedores"), "."],
      ];
    },
  },

  // ── Atendimento e cuidados ──────────────────────────────────────────────────────────────────────
  {
    id: "contato",
    tema: "atendimento",
    pergunta: "Como falo com a DT Log?",
    resposta: () => [
      [`Pelo ${contato()}.`],
      ["Todos os canais e os dados da empresa estão em ", link("/atendimento", "Atendimento e contato"), "."],
    ],
  },
  {
    id: "cuidados",
    tema: "atendimento",
    pergunta: "Como cuidar da armação?",
    depende: CONTEUDO.cuidados.rotulo,
    resposta: () => {
      const c = CONTEUDO.cuidados.valor;
      if (!c?.length) return null;
      const p: Paragrafo[] = c.map((t) => [t]);
      if (paginaPronta("/materiais")) p.push(["Mais em ", link("/materiais#cuidados", "Materiais e características"), "."]);
      return p;
    },
  },
];

/** Perguntas enviadas pela DT Log (src/data/conteudo.ts → perguntasClientes), depois das montadas aqui. */
function perguntasDosClientes(): Pergunta[] {
  return (CONTEUDO.perguntasClientes.valor ?? []).map((t, i) => ({
    id: `duvida-${i + 1}`,
    tema: "outras",
    pergunta: t.titulo,
    resposta: t.texto.split(/\n\s*\n/).map((par) => [par.trim()]),
  }));
}

/** Perguntas com resposta completa (as que aparecem no site), na ordem dos temas. */
export function perguntasPublicadas(): Pergunta[] {
  const montadas = DEFINICOES.flatMap((d) => {
    const resposta = d.resposta();
    return resposta ? [{ id: d.id, tema: d.tema, pergunta: d.pergunta, resposta }] : [];
  });
  const todas = [...montadas, ...perguntasDosClientes()];
  const ordem = Object.keys(TEMAS) as Tema[];
  return todas.sort((a, b) => ordem.indexOf(a.tema) - ordem.indexOf(b.tema));
}

/** Perguntas que ainda esperam informação oficial (ficam fora do site). */
export function perguntasPendentes(): { id: string; pergunta: string; depende: string }[] {
  return DEFINICOES.filter((d) => d.resposta() === null).map((d) => ({ id: d.id, pergunta: d.pergunta, depende: d.depende ?? "informação oficial" }));
}

/** Texto corrido da resposta (para os dados estruturados FAQPage). */
export function respostaEmTexto(p: Pergunta): string {
  return p.resposta.map((par) => par.map((t) => (typeof t === "string" ? t : t.texto)).join("")).join(" ");
}
