/**
 * Dados estruturados (schema.org, JSON-LD) das páginas de conteúdo: trilha de navegação, perguntas
 * frequentes, artigos e coleções. Só descrevem o que a página mostra (nada a mais para os buscadores).
 * O <script> sai pelo componente JsonLd, que escapa o texto (jsonLdSeguro).
 */
import { SITE } from "@/lib/site";

export interface ItemTrilha {
  href?: string;
  label: string;
}

const absoluta = (href: string) => (/^https?:\/\//.test(href) ? href : `${SITE.url}${href === "/" ? "" : href}`);

/** Trilha de navegação (BreadcrumbList). O último item é a página atual e pode vir sem endereço. */
export function trilhaJsonLd(itens: ItemTrilha[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: itens.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      ...(c.href ? { item: absoluta(c.href) } : {}),
    })),
  };
}

/** Perguntas frequentes (FAQPage): só as perguntas que aparecem na página, com a resposta em texto. */
export function perguntasJsonLd(itens: { pergunta: string; resposta: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: itens.map((p) => ({
      "@type": "Question",
      name: p.pergunta,
      acceptedAnswer: { "@type": "Answer", text: p.resposta },
    })),
  };
}

/** Artigo editorial (Article). */
export function artigoJsonLd(a: {
  titulo: string;
  resumo: string;
  path: string;
  data: string;
  atualizadoEm?: string;
  autor: string;
  imagem: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: a.titulo,
    description: a.resumo,
    mainEntityOfPage: absoluta(a.path),
    datePublished: a.data,
    dateModified: a.atualizadoEm ?? a.data,
    author: { "@type": "Person", name: a.autor },
    image: absoluta(a.imagem),
    inLanguage: "pt-BR",
    publisher: { "@type": "Organization", "@id": `${SITE.url}/#org`, name: SITE.name },
  };
}

/** Lista de páginas (ItemList), para índices como /colecoes e /editorial. */
export function listaJsonLd(itens: { nome: string; href: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: itens.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.nome, url: absoluta(it.href) })),
  };
}
