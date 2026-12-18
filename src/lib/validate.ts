import type { Product } from "@/types/catalog";
import { categories, colorFamilies } from "../data/categories.ts";

const catSet = new Set<string>(categories.map((c) => c.slug));
const familias = new Set<string>(colorFamilies.map((c) => c.slug));

const listaDeTextos = (x: unknown): boolean => Array.isArray(x) && x.every((t) => typeof t === "string" && !!t.trim());
const texto = (x: unknown): x is string => typeof x === "string" && !!x.trim();
const numeroOuNulo = (x: unknown) => x === null || x === undefined || (typeof x === "number" && Number.isFinite(x) && x >= 0);
const inteiroOuNulo = (x: unknown) => x === null || x === undefined || (Number.isInteger(x) && (x as number) >= 0);
const dataIso = (x: unknown) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2})?)?$/.test(x) && !Number.isNaN(Date.parse(x));

export interface ValidationIssue {
  index: number;
  id?: string;
  problem: string;
}

/**
 * Foto do produto: arquivo do próprio site (/media/...) ou endereço https (fotos da Tray). Texto
 * alternativo obrigatório — quem não enxerga a foto precisa saber o que ela mostra.
 */
function problemaDaImagem(img: unknown, onde: string): string | null {
  const i = img as { src?: unknown; alt?: unknown; width?: unknown; height?: unknown; kind?: unknown };
  if (!i || typeof i !== "object") return `${onde}: não é um objeto`;
  if (!texto(i.src) || !/^(\/media\/|https:\/\/)/.test(i.src)) return `${onde}: src deve começar com /media/ ou https://`;
  if (!texto(i.alt)) return `${onde}: alt (texto alternativo) é obrigatório`;
  for (const k of ["width", "height"] as const) {
    if (i[k] !== undefined && !(Number.isInteger(i[k]) && (i[k] as number) > 0)) return `${onde}: ${k} deve ser inteiro positivo`;
  }
  if (i.kind !== undefined && !["packshot", "detalhe", "modelo"].includes(i.kind as string)) return `${onde}: kind inválido`;
  return null;
}

/**
 * Valida o JSON do catálogo. Itens com erro de estrutura são descartados (com aviso no servidor) em vez
 * de quebrar a loja — um erro de cadastro na fase 2 nunca derruba a página. Incoerências que não
 * impedem mostrar o produto (ex.: "disponível" sem nenhuma variação disponível) viram `alertas`.
 *
 * Para conferir o cadastro antes de publicar: `npm test` (src/data/catalog/products.test.ts falha e
 * lista cada problema do products.json).
 */
export function validateProducts(input: unknown): { products: Product[]; issues: ValidationIssue[]; alertas: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  const alertas: ValidationIssue[] = [];
  if (!Array.isArray(input)) return { products: [], issues: [{ index: -1, problem: "products.json deve ser uma lista" }], alertas };
  const slugs = new Set<string>();
  const ids = new Set<string>();
  const skusDoCatalogo = new Map<string, string>();
  const products: Product[] = [];
  input.forEach((raw, index) => {
    const p = raw as Partial<Product>;
    const id = typeof p?.id === "string" ? p.id : undefined;
    const fail = (problem: string) => issues.push({ index, id, problem });
    const alerta = (problem: string) => alertas.push({ index, id, problem });
    if (!p || typeof p !== "object") return fail("item não é um objeto");
    for (const k of ["id", "code", "slug", "name"] as const) {
      if (!texto(p[k])) return fail(`campo obrigatório ausente: ${k}`);
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug!)) return fail("slug deve conter apenas letras minúsculas, números e hífens");
    if (slugs.has(p.slug!)) return fail(`slug duplicado: ${p.slug}`);
    if (ids.has(p.id!)) return fail(`id duplicado: ${p.id}`);
    if (!p.category || !catSet.has(p.category)) return fail(`categoria desconhecida: ${String(p.category)}`);

    // Preço: número ≥ 0 ou null ("Preço para lojistas"). O preço "de" só faz sentido acima do preço atual.
    if (p.price !== null && (typeof p.price !== "number" || !Number.isFinite(p.price) || p.price < 0)) return fail("preço deve ser número ≥ 0 ou null");
    if (!numeroOuNulo(p.compareAtPrice)) return fail("compareAtPrice deve ser número ≥ 0 ou null");
    if (typeof p.compareAtPrice === "number" && (p.price == null || p.compareAtPrice <= p.price)) return fail("compareAtPrice (preço \"de\") deve ser maior que o preço atual");

    if (!Array.isArray(p.colors) || !Array.isArray(p.images) || !Array.isArray(p.variants)) return fail("colors, images e variants devem ser listas");
    if (!["disponivel", "sob-encomenda", "indisponivel"].includes(p.availability as string)) return fail("availability inválido");
    if (p.demo) return fail("itens de demonstração não podem ser cadastrados no catálogo real");
    if (!inteiroOuNulo(p.stock)) return fail("stock deve ser inteiro ≥ 0 ou null");
    if (p.gender !== undefined && !["feminino", "masculino", "unissex", "infantil"].includes(p.gender)) return fail("gender inválido");
    if (p.collection !== undefined && !(texto(p.collection) && /^[a-z0-9-]+$/.test(p.collection))) return fail("collection deve ser o endereço da coleção (ex.: fotossensivel)");
    if (p.tags !== undefined && !listaDeTextos(p.tags)) return fail("tags deve ser uma lista de textos");
    if (p.isLaunch !== undefined && typeof p.isLaunch !== "boolean") return fail("isLaunch deve ser true ou false");
    if (p.launchedAt !== undefined && !dataIso(p.launchedAt)) return fail("launchedAt deve ser uma data AAAA-MM-DD");

    // Fotos
    for (const [i, img] of p.images.entries()) {
      const prob = problemaDaImagem(img, `images[${i}]`);
      if (prob) return fail(prob);
    }
    if (p.tina !== undefined) {
      const prob = problemaDaImagem(p.tina, "tina");
      if (prob) return fail(prob);
    }

    // Cores
    const cores = new Set<string>();
    for (const [i, c] of p.colors.entries()) {
      if (!c || !texto(c.id) || !texto(c.name)) return fail(`colors[${i}]: id e name são obrigatórios`);
      if (cores.has(c.id)) return fail(`colors[${i}]: id de cor repetido (${c.id})`);
      if (!texto(c.hex) || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c.hex)) return fail(`colors[${i}]: hex deve ser uma cor como #1a1a1a`);
      if (!familias.has(c.family)) return fail(`colors[${i}]: family desconhecida (${String(c.family)})`);
      if (c.images !== undefined) {
        if (!Array.isArray(c.images)) return fail(`colors[${i}].images deve ser uma lista`);
        for (const [j, img] of c.images.entries()) {
          const prob = problemaDaImagem(img, `colors[${i}].images[${j}]`);
          if (prob) return fail(prob);
        }
      }
      cores.add(c.id);
    }

    // Variações (cor + tamanho): SKU único, cor existente, preço e estoque coerentes.
    const skus = new Set<string>();
    for (const [i, v] of p.variants.entries()) {
      if (!v || !texto(v.sku)) return fail(`variants[${i}]: sku é obrigatório`);
      if (skus.has(v.sku)) return fail(`variants[${i}]: sku repetido no produto (${v.sku})`);
      if (!texto(v.colorId) || (cores.size > 0 && !cores.has(v.colorId))) return fail(`variants[${i}]: colorId não corresponde a nenhuma cor do produto`);
      if (v.size !== undefined && !texto(v.size)) return fail(`variants[${i}]: size deve ser um texto`);
      if (!numeroOuNulo(v.price)) return fail(`variants[${i}]: price deve ser número ≥ 0 ou null`);
      if (!inteiroOuNulo(v.stock)) return fail(`variants[${i}]: stock deve ser inteiro ≥ 0 ou null`);
      if (typeof v.available !== "boolean") return fail(`variants[${i}]: available deve ser true ou false`);
      if (v.ean !== undefined && !/^(\d{8}|\d{12,14})$/.test(v.ean)) return fail(`variants[${i}]: ean deve ter 8, 12, 13 ou 14 dígitos`);
      if (v.available && v.stock === 0) alerta(`variants[${i}] (${v.sku}): marcada como disponível com estoque 0`);
      const outro = skusDoCatalogo.get(v.sku);
      if (outro && outro !== p.slug) alerta(`variants[${i}]: sku ${v.sku} também está em ${outro}`);
      skus.add(v.sku);
    }

    // Textos do modelo (descrição, destaques, características e cuidados): formato certo ou nada.
    if (p.description !== undefined && !texto(p.description)) return fail("description deve ser um texto");
    if (p.features !== undefined && !listaDeTextos(p.features)) return fail("features deve ser uma lista de textos");
    if (p.care !== undefined && !listaDeTextos(p.care)) return fail("care deve ser uma lista de textos");
    if (p.specs !== undefined && !(Array.isArray(p.specs) && p.specs.every((s) => s && texto(s.label) && texto(s.value))))
      return fail("specs deve ser uma lista de { label, value } com textos");
    const m = p.frame?.medidas;
    if (m && Object.values(m).some((x) => x !== undefined && !(typeof x === "number" && x > 0))) return fail("frame.medidas: cada medida deve ser número positivo (mm)");

    // Coerência (o produto aparece, mas o cadastro merece revisão).
    if (p.availability === "disponivel" && p.variants.length > 0 && !p.variants.some((v) => v.available)) alerta("availability \"disponivel\", mas nenhuma variação está disponível");
    if (p.availability === "disponivel" && p.variants.length === 0) alerta("availability \"disponivel\", mas o produto não tem variações (não dá para pôr na sacola)");
    if (!p.images.length && !p.colors.some((c) => c.images?.length)) alerta("produto sem foto");
    if (p.isLaunch && !p.launchedAt) alerta("lançamento sem launchedAt (data de lançamento)");

    for (const v of p.variants) if (!skusDoCatalogo.has(v.sku)) skusDoCatalogo.set(v.sku, p.slug!);
    slugs.add(p.slug!);
    ids.add(p.id!);
    products.push(p as Product);
  });
  return { products, issues, alertas };
}
