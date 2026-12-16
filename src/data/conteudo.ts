/**
 * Conteúdo institucional e editorial da DT Log: história, identidade, posicionamento, diferenciais,
 * materiais, lentes, cuidados e a descrição de cada marca.
 *
 * Regra: nada aqui é inventado. `valor: null` quer dizer que a DT Log ainda precisa enviar o texto
 * oficial. Enquanto falta o essencial de uma página, ela fica fora dos buscadores e dos menus e mostra,
 * no lugar do texto, o marcador "A preencher" (veja `paginaPronta` e docs/CONTEUDO-E-SEO.md). Para
 * publicar, troque o `null` pelo texto aprovado (cada item da lista vira um parágrafo).
 *
 * A lista do que falta sai com `npm run pendencias`, junto com as informações da empresa.
 * Importa sem "@/" e com extensão `.ts` para rodar também no script de pendências (Node, sem o bundler).
 */

export type GrupoConteudo = "marca" | "produtos" | "marcas" | "perguntas" | "editorial";

export const GRUPOS_CONTEUDO: Record<GrupoConteudo, string> = {
  marca: "Apresentação da DT Log (página Sobre)",
  produtos: "Materiais, lentes e cuidados (página Materiais e características)",
  marcas: "Descrição das marcas",
  perguntas: "Perguntas frequentes",
  editorial: "Conteúdo editorial",
};

/** Um tópico com título e texto (diferenciais, materiais, lentes). */
export interface Topico {
  titulo: string;
  texto: string;
}

export interface BlocoOficial<T> {
  grupo: GrupoConteudo;
  rotulo: string;
  /** Onde aparece no site e o que a DT Log precisa mandar. */
  motivo: string;
  /** Página (e âncora) em que o texto entra. */
  pagina: string;
  /** null = a DT Log ainda precisa enviar. */
  valor: T | null;
}

const bloco = <T>(grupo: GrupoConteudo, rotulo: string, pagina: string, motivo: string, valor: T | null = null): BlocoOficial<T> => ({
  grupo,
  rotulo,
  pagina,
  motivo,
  valor,
});

export const CONTEUDO = {
  // ── Página Sobre (/sobre) ───────────────────────────────────────────────────────────────────────
  historia: bloco<string[]>(
    "marca",
    "História da DT Log",
    "/sobre#historia",
    "Como a DT Log começou, a trajetória e os marcos (ano de fundação, cidades, crescimento), em um a quatro parágrafos. Só fatos confirmados pela empresa.",
  ),
  identidade: bloco<string[]>(
    "marca",
    "Identidade: quem é a DT Log e o que a orienta",
    "/sobre#identidade",
    "Missão, propósito ou valores, se a empresa tiver definidos, em um ou dois parágrafos.",
  ),
  posicionamento: bloco<string[]>(
    "marca",
    "Posicionamento: para quem a DT Log trabalha e como quer ser vista",
    "/sobre#identidade",
    "Por exemplo: distribuidora de armações para óticas e franquias de uma rede, venda ao consumidor final ou os dois. Ajuda a escrever títulos e descrições para os buscadores.",
  ),
  diferenciais: bloco<Topico[]>(
    "marca",
    "Diferenciais da DT Log",
    "/sobre#diferenciais",
    "De três a seis diferenciais reais, cada um com título curto e uma ou duas frases (por exemplo: prazo, atendimento, variedade, garantia). Nenhum diferencial é escrito sem confirmação.",
  ),

  // ── Materiais e características (/materiais) ────────────────────────────────────────────────────
  materiais: bloco<Topico[]>(
    "produtos",
    "Materiais das armações",
    "/materiais#armacoes",
    "Quais materiais as linhas usam (acetato, metal, titânio, TR90 etc.) e o que muda no uso, conforme os fabricantes. Só materiais realmente usados nas marcas da DT Log.",
  ),
  lentes: bloco<Topico[]>(
    "produtos",
    "Lentes e tratamentos",
    "/materiais#lentes",
    "Tipos de lente e tratamentos oferecidos (proteção UV, polarizada, antirreflexo etc.), com o que cada um faz, conforme os fabricantes. A lente fotossensível da Coleção Fotossensível já aparece na página.",
  ),
  cuidados: bloco<string[]>(
    "produtos",
    "Cuidados e conservação das armações",
    "/materiais#cuidados",
    "Orientações de limpeza, uso e armazenamento aprovadas pela DT Log ou pelos fabricantes. Também respondem à pergunta frequente sobre cuidados.",
  ),

  // ── Perguntas frequentes e editorial ────────────────────────────────────────────────────────────
  perguntasClientes: bloco<Topico[]>(
    "perguntas",
    "Outras perguntas que os clientes fazem, com as respostas oficiais",
    "/perguntas-frequentes",
    "As dúvidas que chegam ao atendimento (WhatsApp, telefone, e-mail). Cada uma entra na página com a resposta aprovada.",
  ),
  editorial: bloco<string[]>(
    "editorial",
    "Quem escreve e revisa os conteúdos editoriais, e quais temas a DT Log aprova",
    "/editorial",
    "A área editorial (cuidados, tendências, estilo, materiais e conservação) só aparece com o primeiro artigo publicado. Cada artigo precisa de autor, data, texto aprovado e fotos próprias ou licenciadas.",
  ),
} satisfies Record<string, BlocoOficial<unknown>>;

export type ConteudoId = keyof typeof CONTEUDO;

/**
 * Descrição oficial de cada marca, na página da marca (/marcas/<slug>). A chave é o slug da marca
 * (src/data/brands.ts). Sem descrição, a página mostra só a fotografia real e os modelos, como hoje.
 *
 * Formato (exemplo NÃO publicado):
 *   "vdt-titanio": { paragrafos: ["Texto aprovado pela DT Log."], destaques: ["Titânio", "Leveza"] },
 */
export interface DescricaoMarca {
  paragrafos: string[];
  /** Palavras-chave curtas da linha (material, público, estilo), se a DT Log quiser destacar. */
  destaques?: string[];
}

export const descricoesMarcas: Record<string, DescricaoMarca> = {};

/** As 17 marcas (mesma ordem de src/data/brands.ts), para a lista de pendências sem depender do bundler. */
export const TOTAL_MARCAS = 17;

/** true quando o bloco já tem conteúdo. */
export const temConteudo = (id: ConteudoId): boolean => {
  const v = CONTEUDO[id].valor;
  return Array.isArray(v) ? v.length > 0 : v != null;
};

/**
 * Páginas novas que só vão ao ar (buscadores, menus e sitemap) com o conteúdo essencial.
 * Antes disso, o endereço abre uma prévia marcada como tal, fora dos buscadores.
 */
export const REQUISITOS_PAGINA = {
  "/sobre": ["historia", "posicionamento"],
  "/materiais": ["materiais"],
} as const satisfies Record<string, readonly ConteudoId[]>;

export type PaginaComRequisito = keyof typeof REQUISITOS_PAGINA;

export function paginaPronta(pagina: PaginaComRequisito): boolean {
  return REQUISITOS_PAGINA[pagina].every((id) => temConteudo(id));
}

const NOME_CURTO: Partial<Record<ConteudoId, string>> = {
  historia: "história",
  posicionamento: "posicionamento",
  materiais: "materiais das armações",
};

/** O que ainda falta para a página ir ao ar (nomes curtos, para o aviso de prévia). */
export function faltamParaPagina(pagina: PaginaComRequisito): string[] {
  return REQUISITOS_PAGINA[pagina].filter((id) => !temConteudo(id)).map((id) => NOME_CURTO[id] ?? CONTEUDO[id].rotulo);
}

export function pendenciasDeConteudo(): { id: string; bloco: BlocoOficial<unknown> }[] {
  const lista: { id: string; bloco: BlocoOficial<unknown> }[] = (Object.keys(CONTEUDO) as ConteudoId[])
    .filter((id) => !temConteudo(id))
    .map((id) => ({ id, bloco: CONTEUDO[id] }));
  const semDescricao = TOTAL_MARCAS - Object.keys(descricoesMarcas).length;
  if (semDescricao > 0) {
    lista.push({
      id: "descricoesMarcas",
      bloco: bloco(
        "marcas",
        `Descrição das marcas (${semDescricao} de ${TOTAL_MARCAS} sem texto)`,
        "/marcas/<marca>",
        "Um ou dois parágrafos por marca: proposta da linha, público, materiais e estilo, conforme a DT Log ou o fabricante. O primeiro parágrafo vira também a descrição da marca para os buscadores.",
      ),
    });
  }
  return lista;
}
