import type { MetadataRoute } from "next";
import { enderecosDoSitemap } from "@/lib/sitemap-enderecos";
import { SITE } from "@/lib/site";

/** Regera a cada hora, junto com as Novidades, os artigos e as coleções agendados. */
export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return enderecosDoSitemap().map((e) => ({
    url: `${SITE.url}${e.path}`,
    lastModified: e.data ? new Date(`${e.data}T12:00:00Z`) : now,
    priority: e.prioridade,
    ...(e.prioridade >= 0.8 ? { changeFrequency: "weekly" as const } : {}),
  }));
}
