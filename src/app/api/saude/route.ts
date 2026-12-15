import { inicioDoServidor } from "@/lib/observabilidade/indicadores";
import { VERSAO_SERVIDOR } from "@/lib/observabilidade/log";
import { SEM_CACHE } from "@/lib/observabilidade/rotas";

/**
 * Sinal de vida público, para a verificação de disponibilidade (rotina "Saúde do site" ou qualquer
 * serviço de "uptime"). Responde só que o servidor está de pé, a versão e há quanto tempo — nenhum
 * detalhe interno. Detalhes: /api/saude/detalhes, com token.
 */
export const dynamic = "force-dynamic";

function corpo() {
  return { status: "ok", versao: VERSAO_SERVIDOR, noArHaSegundos: Math.round((Date.now() - inicioDoServidor()) / 1000) };
}

export function GET(): Response {
  return Response.json(corpo(), { headers: SEM_CACHE });
}

export function HEAD(): Response {
  return new Response(null, { status: 200, headers: SEM_CACHE });
}
