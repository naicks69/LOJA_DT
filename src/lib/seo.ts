import type { Metadata } from "next";
import { ogFiles } from "@/data/og-files";

export const BRAND = "DT Log";
export const DEFAULT_TITLE = "DT Log — Visão de Todos Distribuidora";

/** Imagem de compartilhamento: as 1200×630 geradas por scripts/gerar-og.ts ou uma foto real (produto, notícia). */
export interface ShareImage {
  url: string;
  width?: number;
  height?: number;
  alt: string;
}

export function ogImage(key: string, alt: string): ShareImage {
  return { url: ogFiles[key] ?? ogFiles.inicio, width: 1200, height: 630, alt };
}

export const DEFAULT_SHARE_IMAGE = ogImage("inicio", "Tina, a embaixadora digital da DT Log, acenando: novidades da DT Log");

/**
 * Metadados completos de uma página: título, descrição comercial, URL canônica e Open Graph / Twitter
 * com nome da marca, endereço, idioma e imagem. O Next substitui o bloco `openGraph` inteiro quando a
 * página define um (não mescla com o do layout), por isso tudo é repetido aqui.
 */
export function pageMetadata({
  title,
  description,
  path,
  image = DEFAULT_SHARE_IMAGE,
  type = "website",
  noindex = false,
}: {
  /** Sem título = página inicial (usa o título padrão da marca). */
  title?: string;
  description: string;
  /** Caminho canônico, sem domínio (o layout define metadataBase). */
  path: string;
  image?: ShareImage;
  type?: "website" | "article";
  noindex?: boolean;
}): Metadata {
  const full = title ? `${title} · ${BRAND}` : DEFAULT_TITLE;
  return {
    title: title ?? { absolute: DEFAULT_TITLE },
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      locale: "pt_BR",
      siteName: BRAND,
      url: path,
      title: full,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: full,
      description,
      images: [{ url: image.url, alt: image.alt }],
    },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
  };
}
