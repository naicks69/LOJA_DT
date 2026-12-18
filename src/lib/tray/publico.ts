import type { CategorySlug, Product, ProductImage, ProductSpec } from "@/types/catalog";
import { normalizeText } from "../format.ts";
import { htmlToText, slugify } from "./map.ts";
import type { TrayImage, TrayProduct } from "./types.ts";

/**
 * Catálogo a partir da consulta PÚBLICA da Tray (GET sem chave), conferida em 2026-12-18:
 * GET {loja}/web_api/products?available=1 e GET {loja}/web_api/products/:id respondem sem access_token.
 *
 * Regras (pedido da DT Log, 2026-12-18):
 * - Preço: NUNCA entra aqui. A DT Log decidiu mostrar o preço só para a loja que fez login, como na loja
 *   Tray (a vitrine de lá exige login). O products.json vai para o repositório público e para o HTML de
 *   qualquer visitante, então nenhuma peça leva preço, preço de custo nem o "Preço Cliente Final" da
 *   descrição. O preço para lojistas logados virá do servidor (fase seguinte).
 * - Estoque: a consulta pública não traz quantidade; a disponibilidade é a da própria Tray
 *   (available_for_purchase), no dia da importação.
 * - Nada é inventado: medidas, cor, material e formato só entram como a Tray os escreve.
 */

export interface TrayCategoryRef {
  id: string;
  name: string;
}

/** Produto da listagem pública: alguns campos a mais que o TrayProduct. */
export interface TrayProdutoPublico extends TrayProduct {
  available_for_purchase?: string;
  Properties?: Record<string, string[]> | [];
  url?: { https?: string; http?: string };
}

const chave = (s: string) =>
  normalizeText(s)
    .replace(/&amp;/g, "&")
    .replace(/\+/g, " mais ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const comeca = (nome: string, prefixo: string) => nome === prefixo || nome.startsWith(`${prefixo} `);

/**
 * Categoria do site de uma peça da Tray. Na Tray, duas marcas dividem a mesma categoria
 * ("ICON / VDT GOLD", "RIO / VDT SOLAR"...), e o começo do nome da peça diz qual é a marca
 * ("VDT GOLD 55020 C5", "ICON RHAR-H2434 C6"). Sem regra para a categoria → null (a peça fica de fora
 * e aparece no relatório da importação).
 */
export function categoriaDaPeca(categoryId: string | undefined, nomeDaPeca: string): CategorySlug | null {
  const n = chave(nomeDaPeca);
  switch (categoryId) {
    case "7": // DT EYEWEAR / VDT
      return comeca(n, "dt eyewear") ? "dt-eyewear" : comeca(n, "vdt") ? "vdt" : null;
    case "9": // ICON / VDT GOLD
      return comeca(n, "vdt gold") ? "vdt-gold" : comeca(n, "icon") ? "icon" : null;
    case "15": // ICON CLIPON / VDT GOLD CLIP
      return comeca(n, "vdt gold") ? "vdt-gold-clipon" : comeca(n, "icon") ? "icon-clipon" : null;
    case "17": // BEE / VDT KIDS
    case "79": // VDT KIDS (dentro de BEE / VDT KIDS)
      return comeca(n, "bee") ? "bee" : comeca(n, "vdt kids") ? "vdt-kids" : null;
    case "63": // BEE SOLAR / VDT KIDS SOLAR
      return comeca(n, "vdt kids") ? "vdt-kids-solar" : null;
    case "13": // RIO / VDT SOLAR
      return comeca(n, "rio") ? "rio" : comeca(n, "vdt") ? "vdt-solar" : null;
    case "67": // VEW / VDT+ (as peças se chamam "VDT MAIS ...")
      return comeca(n, "vdt mais") ? "vdt-plus" : comeca(n, "vew") ? "vew" : null;
    case "11":
      return "elo";
    case "19":
      return "dtrack";
    case "21":
      return "maiara-e-maiarisa";
    case "71":
      return "acessorios";
    case "77":
      return "vdt-teens";
    case "83":
      return "vdt-titanio";
    case "97":
      return "essencia";
    case "99": // Óculos de segurança
    case "101": // Óculos de segurança (EPI)
      return "oculos-de-seguranca";
    default:
      return null;
  }
}

/** O nome "Visão de Todos" não aparece no site, só no rodapé (pedido de 2026-12-14). */
export const citaVisaoDeTodos = (s: string | undefined) => !!s && /\bvis[aã]o\b/i.test(normalizeText(s).replace(/&atilde;/g, "a"));

/** Linhas que falam de preço (ex.: "Preço Cliente Final: 399,99") nunca saem da importação. */
const falaDePreco = (s: string) => /pre[cç]o|r\$|\bvalor\b/i.test(normalizeText(s)) || /pre[cç]o/i.test(s);

export interface FichaDaTray {
  material?: string;
  formato?: string;
  genero?: string;
  rx?: string;
  lente?: string;
  ponte?: string;
  haste?: string;
  tamanho?: string;
  codigoDaCor?: string;
  nomeDaCor?: string;
  /** Texto livre da descrição (peças sem ficha, como as correntinhas), sem linhas de preço. */
  texto?: string;
}

const ROTULOS: Record<string, keyof FichaDaTray> = {
  material: "material",
  formato: "formato",
  genero: "genero",
  rx: "rx",
  "tamanho da lente": "lente",
  "tamanho da ponte": "ponte",
  "tamanho da haste": "haste",
  tamanho: "tamanho",
  "codigo da cor": "codigoDaCor",
  "nome da cor": "nomeDaCor",
};

const limpar = (v: string) => v.replace(/\s+/g, " ").replace(/^[\s:]+|[\s:]+$/g, "").trim();

/**
 * Lê a ficha que a DT Log escreve na descrição da Tray ("Material: Acetato", "Tamanho da lente: 48"...).
 * Só rótulos conhecidos; o resto da descrição vira `texto` (sem linhas de preço e sem citar a Visão de Todos).
 */
export function lerFicha(descricaoHtml: string | undefined): FichaDaTray {
  const ficha: FichaDaTray = {};
  const linhas = htmlToText(descricaoHtml).split("\n").map((l) => l.trim()).filter(Boolean);
  const livres: string[] = [];
  for (const linha of linhas) {
    const m = /^([^:]{2,40}):(.*)$/.exec(linha);
    const rotulo = m ? ROTULOS[chave(m[1])] : undefined;
    if (m && rotulo) {
      const valor = limpar(m[2]);
      if (valor && !falaDePreco(valor) && rotulo !== "texto") ficha[rotulo] = valor;
      continue;
    }
    if (m && falaDePreco(m[1])) continue;
    if (falaDePreco(linha) || citaVisaoDeTodos(linha)) continue;
    livres.push(linha);
  }
  if (livres.length) ficha.texto = livres.join("\n\n");
  return ficha;
}

/** "36", " 40 mm", "46mm" → "36 mm" / "40 mm" / "46 mm". Outro formato fica como veio. */
export function medida(v: string | undefined): string | undefined {
  if (!v) return undefined;
  const m = /^(\d{1,3}(?:[.,]\d)?)\s*(mm)?$/i.exec(v.trim());
  return m ? `${m[1].replace(".", ",")} mm` : v.trim();
}

function genero(...valores: Array<string | undefined>): Product["gender"] {
  for (const v of valores) {
    const g = chave(v ?? "");
    if (g.startsWith("femin")) return "feminino";
    if (g.startsWith("mascul")) return "masculino";
    if (g.startsWith("unissex") || g.startsWith("unisex")) return "unissex";
    if (g.startsWith("infantil") || g.startsWith("kids")) return "infantil";
  }
  return undefined;
}

const propriedade = (p: TrayProdutoPublico, nome: string): string | undefined => {
  const props = p.Properties;
  if (!props || Array.isArray(props)) return undefined;
  const k = Object.keys(props).find((x) => chave(x).replace(/^\d+ /, "") === nome);
  const v = k ? props[k]?.[0] : undefined;
  return v?.trim() || undefined;
};

function urlHttps(img: TrayImage): string | null {
  const url = img.https || img.http;
  return url ? url.replace(/^http:\/\//i, "https://") : null;
}

/** "ICON RHAR-H2434 C6" com modelo "RHAR-H2434" → "RHAR-H2434 C6" (o que a equipe procura na Tray). */
export function referenciaDaPeca(p: Pick<TrayProdutoPublico, "id" | "name" | "model">): string {
  const nome = (p.name ?? "").replace(/&amp;/g, "&").trim();
  const modelo = p.model?.trim();
  if (modelo) {
    const i = nome.toUpperCase().indexOf(modelo.toUpperCase());
    if (i >= 0) return nome.slice(i).trim();
  }
  return `TRAY-${p.id}`;
}

export type ResultadoDaPeca = { ok: true; produto: Product } | { ok: false; motivo: string };

/**
 * Converte uma peça da consulta pública da Tray no produto do site, sem preço.
 * `detalhe` é a resposta de GET /products/:id (traz a descrição com a ficha técnica).
 */
export function pecaPublicaParaProduto(p: TrayProdutoPublico, detalhe?: Pick<TrayProduct, "description">): ResultadoDaPeca {
  const nome = p.name?.replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  if (!p.id || !nome) return { ok: false, motivo: "sem id ou sem nome" };
  if (p.available_in_store === "0") return { ok: false, motivo: "escondida da loja na Tray" };
  if (citaVisaoDeTodos(nome)) return { ok: false, motivo: "o nome cita a Visão de Todos (fica fora do site)" };
  const categoria = categoriaDaPeca(p.category_id, nome);
  if (!categoria) return { ok: false, motivo: `sem categoria no site (categoria ${p.category_id ?? "?"} da Tray)` };

  const imagens: ProductImage[] = (p.ProductImage ?? [])
    .map(urlHttps)
    .filter((u): u is string => !!u && /^https:\/\/images\.tcdn\.com\.br\//.test(u))
    .map((src, i) => ({ src, alt: i === 0 ? nome : `${nome}, foto ${i + 1}` }));

  const ficha = lerFicha(detalhe?.description);
  const material = ficha.material ?? propriedade(p, "material");
  const formato = ficha.formato ?? propriedade(p, "caracteristica");
  const specs: ProductSpec[] = [];
  const add = (label: string, value: string | undefined) => value && specs.push({ label, value });
  add("Nome da cor", ficha.nomeDaCor);
  add("Código da cor", ficha.codigoDaCor);
  add("Tamanho da lente", medida(ficha.lente));
  add("Tamanho da ponte", medida(ficha.ponte));
  add("Tamanho da haste", medida(ficha.haste));
  add("Tamanho", ficha.tamanho); // como a Tray escreve: às vezes número, às vezes letra
  add("Aceita lente de grau (RX)", ficha.rx);

  const disponivel = p.available !== "0" && p.available_for_purchase === "1";
  const sku = `tray-${p.id}`;
  const gender = genero(ficha.genero, propriedade(p, "genero"));

  return {
    ok: true,
    produto: {
      id: sku,
      code: referenciaDaPeca({ ...p, name: nome }),
      slug: slugify(nome) || sku,
      name: nome,
      category: categoria,
      ...(gender ? { gender } : {}),
      price: null,
      ...(ficha.texto ? { description: ficha.texto } : {}),
      ...(specs.length ? { specs } : {}),
      ...(material || formato ? { frame: { ...(material ? { material } : {}), ...(formato ? { formato } : {}) } } : {}),
      colors: [],
      images: imagens,
      variants: [{ sku, colorId: "unica", price: null, stock: null, available: disponivel }],
      availability: disponivel ? "disponivel" : "indisponivel",
      stock: null,
    },
  };
}

/** Deixa os endereços únicos: peças com o mesmo nome ganham o número da Tray no fim. */
export function enderecosUnicos(produtos: Product[]): Product[] {
  const vistos = new Map<string, number>();
  for (const p of produtos) vistos.set(p.slug, (vistos.get(p.slug) ?? 0) + 1);
  return produtos.map((p) => ((vistos.get(p.slug) ?? 0) > 1 ? { ...p, slug: `${p.slug}-${p.id.replace(/^tray-/, "")}` } : p));
}
