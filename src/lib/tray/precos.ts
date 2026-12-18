import { escreverLog } from "../observabilidade/log.ts";

/**
 * Preço das peças para a loja que fez login (decisão de 2026-12-18: "preço só com login"). Vem da consulta
 * pública da Tray (GET {loja}/web_api/products?available=1, sem chave), lida SÓ no servidor e entregue
 * só a quem tem sessão (src/app/api/conta/loja/route.ts). O preço nunca vai para o products.json, para o
 * repositório nem para o HTML de visitantes.
 *
 * Regras:
 * - Usa o campo price da Tray, como a loja Tray mostra. Peça "sob consulta" (upon_request) ou com preço
 *   zerado fica sem preço: não dá para comprar pelo site.
 * - Comprável só se a Tray diz available = 1 e available_for_purchase = 1 na hora da consulta.
 * - Guarda o resultado por 10 minutos. Se a Tray falhar, usa a última leitura boa por até 1 hora; depois
 *   disso, nenhum preço (o site diz que o preço não carregou, nunca inventa um).
 * - A quantidade em estoque não vem na consulta pública: o site não promete estoque.
 */

export interface PrecoDaPeca {
  /** Preço da unidade em centavos, ou null se a Tray não informa um preço válido. */
  centavos: number | null;
  /** A Tray deixa comprar agora. */
  disponivel: boolean;
}

export type TabelaDePrecos = Map<string, PrecoDaPeca>;

const LOJA = (process.env.TRAY_API_ADDRESS?.trim() || "ecommerce.visaodetodos.com.br").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
export const BASE_TRAY = `https://${LOJA}/web_api`;

const POR_PAGINA = 50;
const MAX_PAGINAS = 60; // 3.000 peças: bem acima das ~870 de hoje, e um teto se a resposta vier estranha
const SIMULTANEAS = 4;
const TEMPO_LIMITE_MS = 12_000;
export const VALIDADE_MS = 10 * 60 * 1000;
export const VALIDADE_MAXIMA_MS = 60 * 60 * 1000;

type Buscar = (url: string, init?: RequestInit) => Promise<Response>;

interface ProdutoDaLista {
  id?: unknown;
  price?: unknown;
  upon_request?: unknown;
  available?: unknown;
  available_for_purchase?: unknown;
}

/** Reais da Tray ("118.75") → centavos inteiros (11875). Inválido, zero ou negativo → null. */
export function centavosDaTray(valor: unknown): number | null {
  const n = typeof valor === "number" ? valor : typeof valor === "string" && /^\d{1,7}(\.\d{1,2})?$/.test(valor.trim()) ? Number(valor) : NaN;
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}

/** Uma peça da listagem pública → o id do catálogo do site ("tray-<id>") e o preço. */
export function precoDaPeca(p: ProdutoDaLista): [string, PrecoDaPeca] | null {
  const id = typeof p.id === "string" || typeof p.id === "number" ? String(p.id) : "";
  if (!/^\d{1,12}$/.test(id)) return null;
  const sobConsulta = String(p.upon_request ?? "0") === "1";
  const centavos = sobConsulta ? null : centavosDaTray(p.price);
  const disponivel = String(p.available ?? "0") === "1" && String(p.available_for_purchase ?? "1") === "1";
  return [`tray-${id}`, { centavos, disponivel }];
}

async function pagina(buscar: Buscar, n: number): Promise<{ total: number; itens: ProdutoDaLista[] }> {
  const r = await buscar(`${BASE_TRAY}/products?available=1&limit=${POR_PAGINA}&page=${n}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`tray_${r.status}`);
  const corpo = (await r.json()) as { paging?: { total?: unknown }; Products?: { Product?: ProdutoDaLista }[] };
  const total = Number(corpo.paging?.total);
  const itens = Array.isArray(corpo.Products) ? corpo.Products.map((x) => x?.Product ?? {}) : [];
  return { total: Number.isFinite(total) && total >= 0 ? total : 0, itens };
}

/** Lê todas as páginas da listagem pública (4 de cada vez). */
export async function lerTabelaDaTray(buscar: Buscar = fetch): Promise<TabelaDePrecos> {
  const primeira = await pagina(buscar, 1);
  const paginas = Math.min(MAX_PAGINAS, Math.max(1, Math.ceil(primeira.total / POR_PAGINA)));
  const resultado: TabelaDePrecos = new Map();
  const juntar = (itens: ProdutoDaLista[]) => {
    for (const p of itens) {
      const par = precoDaPeca(p);
      if (par) resultado.set(par[0], par[1]);
    }
  };
  juntar(primeira.itens);
  const faltam = Array.from({ length: paginas - 1 }, (_, i) => i + 2);
  while (faltam.length) {
    const lote = faltam.splice(0, SIMULTANEAS);
    const lidas = await Promise.all(lote.map((n) => pagina(buscar, n)));
    for (const l of lidas) juntar(l.itens);
  }
  if (!resultado.size) throw new Error("tray_vazia");
  return resultado;
}

type Guardado = { tabela: TabelaDePrecos; em: number } | null;
const g = globalThis as typeof globalThis & { __dtLogPrecos?: { guardado: Guardado; andamento: Promise<TabelaDePrecos> | null } };
const comum = (g.__dtLogPrecos ??= { guardado: null, andamento: null });

/**
 * Tabela de preços atual. `buscar` e `agora` existem para os testes. Vários pedidos ao mesmo tempo
 * esperam a mesma leitura (a Tray recebe uma consulta só).
 */
export async function tabelaDePrecos(opcoes: { buscar?: Buscar; agora?: () => number; forcar?: boolean } = {}): Promise<TabelaDePrecos | null> {
  const agora = opcoes.agora ?? Date.now;
  const guardado = comum.guardado;
  if (!opcoes.forcar && guardado && agora() - guardado.em < VALIDADE_MS) return guardado.tabela;
  try {
    comum.andamento ??= lerTabelaDaTray(opcoes.buscar).finally(() => {
      comum.andamento = null;
    });
    const tabela = await comum.andamento;
    comum.guardado = { tabela, em: agora() };
    return tabela;
  } catch (e) {
    escreverLog("servidor", "aviso", {}, Date.now(), { tipo: "precos_da_tray", resultado: "falha", motivo: String((e as Error)?.message ?? "erro").slice(0, 40) });
    if (guardado && agora() - guardado.em < VALIDADE_MAXIMA_MS) return guardado.tabela;
    return null;
  }
}

/** Só para os testes: esquece a tabela guardada. */
export function esquecerPrecos(): void {
  comum.guardado = null;
  comum.andamento = null;
}
