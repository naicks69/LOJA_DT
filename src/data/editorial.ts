/**
 * Conteúdo editorial da DT Log (área /editorial): artigos sobre cuidados com armações, tendências,
 * estilo, materiais e conservação.
 *
 * A lista de artigos começa VAZIA de propósito: nada é publicado automaticamente nem escrito sem a DT Log.
 * Enquanto não houver artigo publicado, a área fica fora dos menus, do sitemap e dos buscadores.
 * O primeiro artigo publicado liga tudo sozinho (link no rodapé, sitemap e indexação).
 *
 * Cada artigo precisa de: autor (quem escreveu), data de publicação (dá para agendar), resumo único (vira
 * a descrição para os buscadores), texto aprovado e uma capa própria ou licenciada — nada de foto de
 * banco de imagens genérica de óculos. `npm test` confere o formato (src/lib/editorial.ts).
 *
 * Formato (exemplo NÃO publicado — a prévia do modelo fica em /editorial/modelo-de-artigo):
 *   {
 *     slug: "como-limpar-a-armacao",
 *     categoria: "cuidados-com-armacoes",
 *     titulo: "Título aprovado pela DT Log",
 *     resumo: "Uma ou duas frases, entre 50 e 160 caracteres, que resumem o artigo.",
 *     data: "2027-02-10",
 *     autor: "Nome de quem escreveu",
 *     revisadoPor: "Nome de quem revisou (opcional)",
 *     capa: { src: "/media/editorial/capa-1a2b3c4d.webp", alt: "O que aparece na foto", width: 1600, height: 1000 },
 *     creditoCapa: "Foto: acervo DT Log",
 *     blocos: [
 *       { tipo: "paragrafo", texto: "Abertura do artigo." },
 *       { tipo: "subtitulo", texto: "Primeira parte" },
 *       { tipo: "lista", itens: ["Item um.", "Item dois."] },
 *       { tipo: "imagem", imagem: { src: "/media/editorial/detalhe-1a2b3c4d.webp", alt: "…", width: 1600, height: 1200 }, legenda: "…" },
 *       { tipo: "citacao", texto: "Frase de alguém da equipe.", autor: "Nome" },
 *     ],
 *     relacionados: { marcas: ["vdt-titanio"], colecoes: ["fotossensivel"] },
 *   }
 */
import type { BrandSlug } from "@/types/catalog";
import type { ImagemReal } from "./colecoes";

export const CATEGORIAS_EDITORIAIS = [
  {
    slug: "cuidados-com-armacoes",
    nome: "Cuidados com armações",
    descricao: "Limpeza, uso e ajustes do dia a dia para a armação durar mais.",
  },
  {
    slug: "tendencias",
    nome: "Tendências de eyewear",
    descricao: "Formatos, cores e acabamentos que estão chegando às coleções.",
  },
  {
    slug: "estilo",
    nome: "Estilo",
    descricao: "Como escolher a armação de acordo com o rosto, a rotina e o estilo de cada pessoa.",
  },
  {
    slug: "materiais",
    nome: "Materiais",
    descricao: "Do que as armações são feitas e o que cada material muda no uso.",
  },
  {
    slug: "conservacao",
    nome: "Dicas de conservação",
    descricao: "Como guardar, transportar e proteger os óculos entre um uso e outro.",
  },
] as const;

export type CategoriaEditorial = (typeof CATEGORIAS_EDITORIAIS)[number];
export type CategoriaEditorialSlug = CategoriaEditorial["slug"];

export type BlocoArtigo =
  | { tipo: "paragrafo"; texto: string }
  /** Intertítulo (h2). O título do artigo é o h1; não há outro nível, para a hierarquia ficar simples. */
  | { tipo: "subtitulo"; texto: string }
  | { tipo: "lista"; itens: string[]; numerada?: boolean }
  | { tipo: "imagem"; imagem: ImagemReal; legenda?: string }
  | { tipo: "citacao"; texto: string; autor?: string };

export interface Artigo {
  slug: string;
  categoria: CategoriaEditorialSlug;
  titulo: string;
  /** 50 a 160 caracteres; único entre os artigos. */
  resumo: string;
  /** Publicação (AAAA-MM-DD). Antes desse dia o artigo não aparece. */
  data: string;
  atualizadoEm?: string;
  autor: string;
  revisadoPor?: string;
  capa: ImagemReal;
  creditoCapa?: string;
  blocos: BlocoArtigo[];
  relacionados?: { marcas?: BrandSlug[]; colecoes?: string[]; artigos?: string[] };
}

export const artigos: Artigo[] = [];
