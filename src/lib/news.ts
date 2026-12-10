import { news } from "@/data/news";
import type { NewsItem, NewsKind } from "@/types/news";
import { todayISO } from "@/lib/format";

export const newsKindLabel: Record<NewsKind, string> = { noticia: "Notícia", promocao: "Promoção" };

/** Promoção cujo último dia válido já passou. */
export function isExpired(item: NewsItem, today: string = todayISO()): boolean {
  return item.kind === "promocao" && item.validUntil < today;
}

/** Já chegou o dia de publicar e, se for promoção, ainda vale. */
export function isPublished(item: NewsItem, today: string = todayISO()): boolean {
  return item.date <= today && !isExpired(item, today);
}

/** Novidades no ar, da mais recente para a mais antiga. */
export function getPublishedNews(today: string = todayISO(), items: NewsItem[] = news): NewsItem[] {
  return items
    .filter((i) => isPublished(i, today))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, "pt-BR"));
}

export function getNewsBySlug(slug: string, items: NewsItem[] = news): NewsItem | undefined {
  return items.find((i) => i.slug === slug);
}

/** Para onde o card leva: a página própria (se tem texto) ou o link do item. */
export function newsHref(item: NewsItem): string | undefined {
  if (item.body?.length) return `/novidades/${item.slug}`;
  return item.link?.href;
}

export function isExternal(href: string): boolean {
  return /^https?:\/\//.test(href);
}
