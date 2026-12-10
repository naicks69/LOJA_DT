import type { NewsItem } from "@/types/news";

/**
 * Novidades com a Tina — notícias e promoções da DT Log.
 *
 * A lista começa VAZIA de propósito: nada aqui é inventado. Cada item entra com
 * o conteúdo enviado pela DT Log (título, texto, imagem e, nas promoções, o que
 * vale e até quando). Enquanto estiver vazia, a home e /novidades mostram um
 * aviso da Tina dizendo que ainda não há novidades.
 *
 * - `date`: o item só aparece a partir desse dia (dá para agendar).
 * - Promoções exigem `validUntil`; depois desse dia saem da home e da lista, e a
 *   página delas passa a dizer "Promoção encerrada".
 * - Imagens em public/media/novidades/, sempre com nome novo a cada troca
 *   (/media é servido com cache de 1 ano).
 *
 * Formato (exemplo NÃO publicado):
 *   {
 *     slug: "titulo-da-novidade",
 *     kind: "promocao",
 *     date: "2027-01-15",
 *     validUntil: "2027-01-31",
 *     title: "Título enviado pela DT Log",
 *     summary: "Resumo de uma ou duas frases.",
 *     tinaSays: "Fala curta da Tina.",
 *     body: ["Primeiro parágrafo.", "Segundo parágrafo."],
 *     image: { src: "/media/novidades/titulo-1a2b3c4d.webp", alt: "Descrição", width: 1600, height: 1200 },
 *     link: { href: "/marcas/vdt", label: "Ver a linha VDT" },
 *   }
 */
export const news: NewsItem[] = [];
