/** Imagem de uma novidade (arquivo em public/media/novidades/). */
export interface NewsImage {
  src: string;
  alt: string;
  width: number;
  height: number;
}

interface NewsBase {
  /** Identificador na URL: /novidades/[slug]. */
  slug: string;
  /** Dia em que passa a aparecer no site (AAAA-MM-DD, horário de Brasília). */
  date: string;
  title: string;
  /** Uma ou duas frases: aparece no card. */
  summary: string;
  /** Fala curta da Tina apresentando o item. */
  tinaSays?: string;
  /** Texto completo, um parágrafo por item. Com texto, o card abre a página própria. */
  body?: string[];
  image?: NewsImage;
  /** Link opcional (ex.: /marcas/vdt ou um site externo). */
  link?: { href: string; label: string };
}

export type NewsItem =
  | (NewsBase & { kind: "noticia" })
  /** Promoção: `validUntil` é o último dia válido (AAAA-MM-DD). No dia seguinte ela sai do site sozinha. */
  | (NewsBase & { kind: "promocao"; validUntil: string });

export type NewsKind = NewsItem["kind"];
