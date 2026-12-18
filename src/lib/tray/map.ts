import type { CategorySlug, Product, ProductImage } from "@/types/catalog";
import { normalizeText } from "../format.ts";
import type { TrayImage, TrayProduct } from "./types.ts";

/**
 * Converte uma peça da Tray no produto do site.
 *
 * - Identificação: a referência da Tray, que na DT Log é o sequencial do SavWin.
 * - Categoria: pela marca da Tray ou pelo começo do nome da peça ("VDT GOLD 55020 C5" → VDT GOLD).
 * - Estoque: com estoque e disponível → "disponivel"; senão → "indisponivel" (a peça continua no site).
 * - Preço: o da Tray, enquanto o SavWin não estiver ligado. Sem preço → null ("Preço para lojistas").
 * - Fotos: as da Tray, em https. Peça sem foto fica sem foto: nada de imagem genérica.
 * - Nada é inventado: cor, material e medidas só entram quando vierem de uma fonte real.
 */

export interface CategoryRef {
  slug: CategorySlug;
  name: string;
}

export type MapResult =
  | { ok: true; product: Product; warnings: string[] }
  | { ok: false; reason: string };

const keyOf = (s: string) =>
  normalizeText(s)
    .replace(/\+/g, " plus ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * Categoria do site cujo nome casa com algum dos textos (o texto todo ou o começo dele).
 * Testa os nomes mais longos primeiro: "VDT GOLD CLIPON 123" vira VDT GOLD CLIPON, não VDT GOLD nem VDT.
 */
export function matchCategory(texts: Array<string | undefined>, cats: CategoryRef[]): CategorySlug | null {
  const keys = texts.map((t) => keyOf(t ?? "")).filter(Boolean);
  const sorted = cats.map((c) => ({ slug: c.slug, key: keyOf(c.name) })).sort((a, b) => b.key.length - a.key.length);
  for (const c of sorted) {
    if (keys.some((k) => k === c.key || k.startsWith(`${c.key} `))) return c.slug;
  }
  return null;
}

export function slugify(s: string): string {
  return keyOf(s).replace(/ /g, "-");
}

/** "139.00" → 139; vazio, "0.00" com allowZero=false ou texto inválido → null. */
export function parseAmount(s: string | undefined, allowZero = false): number | null {
  if (s == null || String(s).trim() === "") return null;
  const n = Number(String(s).replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || (!allowZero && n === 0)) return null;
  return n;
}

const ACENTOS: Record<string, string> = { acute: "\u0301", grave: "\u0300", circ: "\u0302", tilde: "\u0303", uml: "\u0308", cedil: "\u0327" };
/** As entidades que o editor da Tray usa nas descrições: "G&ecirc;nero", "C&oacute;digo", "Pre&ccedil;o"... */
const ENTITIES: Record<string, string> = {
  nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'",
  ordm: "º", ordf: "ª", deg: "°", ndash: "–", mdash: "—", hellip: "…", middot: "·",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»",
  ...Object.fromEntries(
    [..."aeioucnyAEIOUCNY"].flatMap((l) => Object.entries(ACENTOS).map(([nome, marca]) => [`${l}${nome}`, `${l}${marca}`.normalize("NFC")])),
  ),
};

/** Descrição da Tray (HTML) em texto simples. O site nunca injeta o HTML da Tray na página. */
export function htmlToText(html: string | undefined): string {
  if (!html) return "";
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === "#") {
        const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return ENTITIES[e] ?? ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function httpsUrl(img: TrayImage): string | null {
  const url = img.https || img.http;
  if (!url) return null;
  return url.replace(/^http:\/\//i, "https://");
}

const isEmptyDate = (d: string | undefined) => !d || d.startsWith("0000");

/** Preço promocional válido hoje (datas no formato aaaa-mm-dd), ou null. */
export function activePromotion(p: TrayProduct, today: string): number | null {
  const promo = parseAmount(p.promotional_price);
  const price = parseAmount(p.price);
  if (promo == null || price == null || promo >= price) return null;
  if (!isEmptyDate(p.start_promotion) && p.start_promotion!.slice(0, 10) > today) return null;
  if (!isEmptyDate(p.end_promotion) && p.end_promotion!.slice(0, 10) < today) return null;
  return promo;
}

export function mapTrayProduct(p: TrayProduct, cats: CategoryRef[], today = new Date().toISOString().slice(0, 10)): MapResult {
  const name = p.name?.trim();
  const reference = p.reference?.trim();
  if (!p.id || !name) return { ok: false, reason: "sem id ou sem nome" };
  if (!reference) return { ok: false, reason: "sem referência (o sequencial do SavWin)" };
  if (p.available_in_store === "0") return { ok: false, reason: "escondida da loja na Tray" };

  const category = matchCategory([name, p.brand, p.category_name], cats);
  if (!category) return { ok: false, reason: `sem categoria no site para a marca "${p.brand?.trim() || "(vazia)"}"` };

  const stock = parseAmount(p.stock, true);
  const price = parseAmount(p.price);
  const promo = activePromotion(p, today);
  const available = p.available !== "0" && stock != null && stock > 0;

  const images: ProductImage[] = (p.ProductImage ?? [])
    .map(httpsUrl)
    .filter((u): u is string => !!u)
    .map((src, i) => ({ src, alt: i === 0 ? name : `${name}, foto ${i + 1}` }));

  const nameSlug = slugify(name);
  const refSlug = slugify(reference);
  const slug = nameSlug.split("-").includes(refSlug) ? nameSlug : `${nameSlug}-${refSlug}`;

  const warnings: string[] = [];
  if (!images.length) warnings.push("sem foto");
  if (price == null) warnings.push("sem preço");
  if (p.has_variation === "1") warnings.push("tem variações (estoque por variação ainda não lido)");

  const description = htmlToText(p.description) || htmlToText(p.description_small);

  return {
    ok: true,
    warnings,
    product: {
      id: `tray-${p.id}`,
      code: reference,
      slug,
      name,
      category,
      price: promo ?? price,
      compareAtPrice: promo != null ? price : null,
      ...(description ? { description } : {}),
      colors: [],
      images,
      variants: [{ sku: reference, colorId: "unica", price: null, stock, available }],
      availability: available ? "disponivel" : "indisponivel",
      stock,
    },
  };
}
