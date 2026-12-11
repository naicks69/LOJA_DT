import type { MetadataRoute } from "next";
import { brands } from "@/data/brands";
import { getAllProducts } from "@/lib/catalog";
import { getPublishedNews } from "@/lib/news";
import { SITE } from "@/lib/site";

/** Regera a cada hora, junto com as Novidades. */
export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages = ["", "/armacoes", "/marcas", "/lancamentos", "/colecao-fotossensivel", "/novidades", "/fornecedores"].map((p) => ({
    url: `${SITE.url}${p}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: p === "" ? 1 : 0.8,
  }));
  const brandPages = brands.map((b) => ({ url: `${SITE.url}/marcas/${b.slug}`, lastModified: now, priority: 0.7 }));
  const productPages = getAllProducts().map((p) => ({ url: `${SITE.url}/produto/${p.slug}`, lastModified: now, priority: 0.6 }));
  const newsPages = getPublishedNews()
    .filter((n) => n.body?.length)
    .map((n) => ({ url: `${SITE.url}/novidades/${n.slug}`, lastModified: new Date(`${n.date}T12:00:00Z`), priority: 0.6 }));
  return [...pages, ...brandPages, ...productPages, ...newsPages];
}
