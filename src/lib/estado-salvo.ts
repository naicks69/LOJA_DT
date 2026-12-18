/**
 * Conferência do que vem do armazenamento do navegador (sacola e favoritos).
 *
 * O que está gravado no aparelho pode estar quebrado: versão antiga do site, extensão do navegador,
 * edição manual, gravação interrompida. Antes desta conferência, uma sacola com `lines` que não era
 * lista derrubava o site inteiro (tela "Application error" em todas as páginas, porque a contagem da
 * sacola fica no cabeçalho). Agora o que não tem o formato certo é descartado, item por item, e o resto
 * continua funcionando.
 */

export const MAX_QTD_PADRAO = 10;
/** Limites de tamanho: uma sacola ou lista de favoritos gigantes também é sinal de dado quebrado. */
export const MAX_LINHAS = 50;
export const MAX_FAVORITOS = 200;

export interface LinhaSalva {
  key: string;
  productId: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  colorName?: string;
  colorHex?: string;
  image?: string;
  unitPrice: number | null;
  qty: number;
  demo?: boolean;
  maxQty?: number;
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/;
const COR = /^#[0-9a-f]{3,8}$/i;

const texto = (v: unknown, max = 200): string | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  return t && t.length <= max ? t : undefined;
};

/** Fotos das peças importadas da Tray: só este endereço, o mesmo que o site já libera para imagens. */
const IMAGEM_DA_TRAY = /^https:\/\/images\.tcdn\.com\.br\/[^\s"'<>\\]+$/;

/** Caminho de imagem do próprio site ou foto da Tray (nunca outro endereço externo nem `javascript:`). */
const imagemLocal = (v: unknown): string | undefined => {
  const t = texto(v, 300);
  if (!t) return undefined;
  if (t.startsWith("/") && !t.startsWith("//")) return t;
  return IMAGEM_DA_TRAY.test(t) ? t : undefined;
};

const inteiro = (v: unknown): number | undefined => (typeof v === "number" && Number.isInteger(v) ? v : undefined);

/** Confere uma linha da sacola; devolve `null` quando não dá para confiar nela. */
export function sanearLinha(v: unknown, maxPadrao = MAX_QTD_PADRAO): LinhaSalva | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const productId = texto(o.productId, 120);
  const sku = texto(o.sku, 120);
  const slug = texto(o.slug, 120);
  const name = texto(o.name);
  const brand = texto(o.brand, 120);
  if (!productId || !sku || !slug || !SLUG.test(slug) || !name || !brand) return null;

  // Preço: número finito e não negativo, ou "sem preço" (null). Texto, NaN ou negativo = linha descartada,
  // para nunca mostrar um total errado.
  let unitPrice: number | null;
  if (o.unitPrice === null || o.unitPrice === undefined) unitPrice = null;
  else if (typeof o.unitPrice === "number" && Number.isFinite(o.unitPrice) && o.unitPrice >= 0) unitPrice = o.unitPrice;
  else return null;

  const maxInformado = inteiro(o.maxQty);
  const maxQty = maxInformado !== undefined && maxInformado >= 1 ? Math.min(maxInformado, maxPadrao) : undefined;
  const qtd = inteiro(o.qty);
  if (qtd === undefined || qtd < 1) return null;
  const qty = Math.min(qtd, maxQty ?? maxPadrao, maxPadrao);

  const linha: LinhaSalva = { key: `${productId}::${sku}`, productId, slug, sku, name, brand, unitPrice, qty };
  const colorName = texto(o.colorName, 80);
  if (colorName) linha.colorName = colorName;
  const colorHex = texto(o.colorHex, 9);
  if (colorHex && COR.test(colorHex)) linha.colorHex = colorHex;
  const image = imagemLocal(o.image);
  if (image) linha.image = image;
  if (o.demo === true) linha.demo = true;
  if (maxQty !== undefined) linha.maxQty = maxQty;
  return linha;
}

/** Confere a sacola inteira: descarta o que está quebrado, junta repetidos e limita o tamanho. */
export function sanearLinhas(v: unknown, maxPadrao = MAX_QTD_PADRAO): LinhaSalva[] {
  if (!Array.isArray(v)) return [];
  const porChave = new Map<string, LinhaSalva>();
  for (const item of v.slice(0, MAX_LINHAS * 2)) {
    const l = sanearLinha(item, maxPadrao);
    if (!l) continue;
    const antes = porChave.get(l.key);
    if (antes) antes.qty = Math.min(antes.qty + l.qty, antes.maxQty ?? maxPadrao, maxPadrao);
    else porChave.set(l.key, l);
    if (porChave.size >= MAX_LINHAS) break;
  }
  return [...porChave.values()];
}

/** Confere a lista de favoritos: só endereços de produto válidos, sem repetição. */
export function sanearSlugs(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const vistos = new Set<string>();
  for (const s of v) {
    if (typeof s === "string" && SLUG.test(s)) vistos.add(s);
    if (vistos.size >= MAX_FAVORITOS) break;
  }
  return [...vistos];
}

/** Lê um campo de um estado salvo pelo zustand ({ lines } ou { slugs }) sem confiar no formato. */
export function campoSalvo(estado: unknown, campo: string): unknown {
  return estado && typeof estado === "object" && !Array.isArray(estado) ? (estado as Record<string, unknown>)[campo] : undefined;
}
