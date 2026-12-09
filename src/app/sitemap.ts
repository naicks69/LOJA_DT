import type { MetadataRoute } from "next";
import { brands } from "@/data/brands";
import { getAllProducts } from "@/lib/catalog";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages = ["", "/armacoes", "/marcas", "/lancamentos", "/colecao-monocromatica"].map((p) => ({
    url: `${SITE.url}${p}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: p === "" ? 1 : 0.8,
  }));
  const brandPages = brands.map((b) => ({ url: `${SITE.url}/marcas/${b.slug}`, lastModified: now, priority: 0.7 }));
  const productPages = getAllProducts().map((p) => ({ url: `${SITE.url}/produto/${p.slug}`, lastModified: now, priority: 0.6 }));
  return [...pages, ...brandPages, ...productPages];
}
