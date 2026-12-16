/**
 * Coleções da DT Log: a lista de /colecoes e a página de cada uma.
 *
 * Regra: só entra coleção que a DT Log lançou de verdade, com o texto e as imagens enviados por ela.
 * A `capa` é sempre uma fotografia ou um quadro de filme real da coleção (nada gerado nem de banco de
 * imagens). O `slug` é o mesmo valor de `collection` nos produtos (src/types/catalog.ts), então os
 * modelos aparecem sozinhos na página da coleção quando forem cadastrados com esse campo.
 *
 * Uma coleção pode ter página própria, com experiência especial (`href`, como a Fotossensível). Sem
 * `href`, ela usa o modelo comum /colecoes/<slug> (src/app/colecoes/[slug]/page.tsx).
 *
 * Formato (exemplo NÃO publicado):
 *   {
 *     slug: "nome-da-colecao",
 *     nome: "Nome da coleção",
 *     chamada: "Lançamento",
 *     resumo: "Uma ou duas frases enviadas pela DT Log (também vira a descrição para os buscadores).",
 *     descricao: ["Parágrafo aprovado.", "Outro parágrafo."],
 *     capa: { src: "/media/colecoes/nome-1a2b3c4d.webp", alt: "O que aparece na foto", width: 1920, height: 1080 },
 *     marcas: ["vdt"],
 *     lancadaEm: "2027-03-01",
 *   }
 * Imagens novas em public/media/colecoes/, com nome novo a cada troca (/media tem cache de um ano), e
 * depois `npm run media:imagens` para gerar as versões leves.
 */
import type { BrandSlug } from "@/types/catalog";
import { monoColors } from "./media";

export interface ImagemReal {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface Colecao {
  slug: string;
  nome: string;
  /** Rótulo curto acima do nome ("Lançamento especial"). */
  chamada?: string;
  /** Uma ou duas frases: aparecem na lista e na descrição para os buscadores. */
  resumo: string;
  /** Parágrafos da página da coleção (modelo comum). */
  descricao?: string[];
  capa: ImagemReal;
  /** Página própria da coleção; sem isso, /colecoes/<slug>. */
  href?: string;
  marcas?: BrandSlug[];
  /** Data do lançamento (AAAA-MM-DD). A coleção só aparece a partir desse dia. */
  lancadaEm?: string;
}

export const colecoes: Colecao[] = [
  {
    slug: "fotossensivel",
    nome: "Coleção Fotossensível",
    chamada: "Lançamento especial",
    // Informado pela DT Log em 2026-12-10 (ver src/data/media.ts).
    resumo: "Armações sem aro com lentes fotocromáticas, que escurecem com os raios UV e clareiam de volta em ambientes fechados. Nas cores creme, dourada e marrom.",
    capa: {
      src: monoColors[0].poster,
      alt: "Armação sem aro da Coleção Fotossensível, hastes creme com emblema, em quadro do filme da coleção",
      width: 1920,
      height: 1080,
    },
    href: "/colecao-fotossensivel",
  },
];
