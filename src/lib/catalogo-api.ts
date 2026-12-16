import type { Product } from "@/types/catalog";
import { categoryName } from "@/data/categories";
import { validateProducts } from "./validate";

/**
 * Contrato das rotas de leitura do catálogo, usado pelos dois lados (servidor e navegador):
 *
 *   GET /api/busca?q=termo                  → RespostaBusca      (busca do cabeçalho)
 *   GET /api/catalogo/produtos?slugs=a,b,c  → RespostaProdutos   (favoritos)
 *
 * Só leitura, sem dado pessoal. O navegador confere o formato de toda resposta (`validar` do cliente
 * de rede): resposta fora do formato vira falha, nunca dado na tela.
 */

export const LIMITE_RESULTADOS_BUSCA = 6;
/** Quantos produtos cabem numa consulta por endereço (a lista de favoritos é pedida em partes). */
export const LIMITE_SLUGS = 50;
export const SLUG_VALIDO = /^[a-z0-9][a-z0-9-]{0,119}$/;

/** O que a busca do cabeçalho mostra de cada produto. */
export interface ResumoDeProduto {
  slug: string;
  nome: string;
  categoria: string;
}

export interface RespostaBusca {
  produtos: ResumoDeProduto[];
  /** false enquanto nenhum produto real foi cadastrado (a busca explica que o catálogo ainda vai chegar). */
  catalogoPublicado: boolean;
}

export interface RespostaProdutos {
  produtos: Product[];
}

export function resumirProduto(p: Product): ResumoDeProduto {
  return { slug: p.slug, nome: p.name, categoria: categoryName(p.category) };
}

/** "a,b,,c" → ["a","b","c"]: só endereços válidos, sem repetição, no máximo LIMITE_SLUGS. */
export function lerSlugs(param: string | null): string[] | null {
  if (!param) return [];
  const lista = [...new Set(param.split(",").map((s) => s.trim()).filter(Boolean))];
  if (lista.length > LIMITE_SLUGS || lista.some((s) => !SLUG_VALIDO.test(s))) return null;
  return lista;
}

/** Divide os favoritos em consultas de até LIMITE_SLUGS endereços. */
export function emPartes<T>(lista: T[], tamanho = LIMITE_SLUGS): T[][] {
  const partes: T[][] = [];
  for (let i = 0; i < lista.length; i += tamanho) partes.push(lista.slice(i, i + tamanho));
  return partes;
}

const objeto = (d: unknown): d is Record<string, unknown> => !!d && typeof d === "object" && !Array.isArray(d);

export function ehRespostaBusca(d: unknown): d is RespostaBusca {
  return (
    objeto(d) &&
    typeof d.catalogoPublicado === "boolean" &&
    Array.isArray(d.produtos) &&
    d.produtos.length <= LIMITE_RESULTADOS_BUSCA &&
    d.produtos.every((p) => objeto(p) && typeof p.slug === "string" && SLUG_VALIDO.test(p.slug) && typeof p.nome === "string" && typeof p.categoria === "string")
  );
}

/** Os produtos que chegam passam pela mesma validação do cadastro (src/lib/validate.ts). */
export function ehRespostaProdutos(d: unknown): d is RespostaProdutos {
  return objeto(d) && Array.isArray(d.produtos) && d.produtos.length <= LIMITE_SLUGS && validateProducts(d.produtos).issues.length === 0;
}

/** Cabeçalhos das respostas: cache curto (o estoque muda) e fora dos buscadores. */
export const CABECALHOS_CATALOGO = {
  "cache-control": "public, max-age=60, stale-while-revalidate=300",
  "x-robots-tag": "noindex",
} as const;
