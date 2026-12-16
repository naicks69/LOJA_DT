import type { NextRequest } from "next/server";
import { getProductsBySlugs } from "@/lib/catalog";
import { CABECALHOS_CATALOGO, LIMITE_SLUGS, lerSlugs, type RespostaProdutos } from "@/lib/catalogo-api";
import { respostaErro } from "@/lib/seguranca/entrada";

/**
 * Produtos por endereço (só leitura), para a lista de favoritos: o navegador guarda só os endereços e
 * pergunta aqui pelos dados atuais (preço, disponibilidade, fotos). Até 50 por consulta; endereço fora
 * do formato = 400. Produtos de demonstração não passam por aqui (o navegador já os tem).
 */
export function GET(request: NextRequest): Response {
  const slugs = lerSlugs(request.nextUrl.searchParams.get("slugs"));
  if (slugs === null) return respostaErro(400, `Informe até ${LIMITE_SLUGS} endereços de produto válidos.`);
  const corpo: RespostaProdutos = { produtos: getProductsBySlugs(slugs) };
  return Response.json(corpo, { headers: CABECALHOS_CATALOGO });
}
