import type { NextRequest } from "next/server";
import { getAllProducts, matchesQuery } from "@/lib/catalog";
import { CABECALHOS_CATALOGO, LIMITE_RESULTADOS_BUSCA, resumirProduto, type RespostaBusca } from "@/lib/catalogo-api";
import { LIMITES } from "@/lib/formularios";

/**
 * Busca de produtos do cabeçalho (só leitura). O navegador não recebe o catálogo inteiro: pergunta aqui
 * e recebe no máximo 6 resultados. Limite de pedidos: política "busca" (src/lib/seguranca/politicas.ts).
 * Marcas e categorias continuam sendo buscadas no próprio navegador (são poucas e fixas).
 */
export function GET(request: NextRequest): Response {
  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, LIMITES.busca).trim();
  const todos = getAllProducts();
  const corpo: RespostaBusca = {
    produtos: q ? todos.filter((p) => matchesQuery(p, q)).slice(0, LIMITE_RESULTADOS_BUSCA).map(resumirProduto) : [],
    catalogoPublicado: todos.length > 0,
  };
  return Response.json(corpo, { headers: CABECALHOS_CATALOGO });
}
