import { estadoDoBanco, resumoPublico } from "@/lib/banco/verificar";
import { estadoDasTabelas } from "@/lib/conta/tabelas";
import { inicioDoServidor } from "@/lib/observabilidade/indicadores";
import { VERSAO_SERVIDOR } from "@/lib/observabilidade/log";
import { SEM_CACHE } from "@/lib/observabilidade/rotas";

/**
 * Sinal de vida público, para a verificação de disponibilidade (rotina "Saúde do site" ou qualquer
 * serviço de "uptime"). Responde que o servidor está de pé, a versão, há quanto tempo e se o banco de
 * dados responde (estado, motivo em uma palavra, provedor, região e tempo; nunca endereço, usuário ou
 * senha) e se as tabelas da conta estão prontas. O banco é conferido em segundo plano, no máximo a cada 6 horas (src/lib/banco/verificar.ts):
 * esta rota nunca espera por ele. Detalhes do servidor: /api/saude/detalhes, com token.
 */
export const dynamic = "force-dynamic";

function corpo() {
  return {
    status: "ok",
    versao: VERSAO_SERVIDOR,
    noArHaSegundos: Math.round((Date.now() - inicioDoServidor()) / 1000),
    banco: { ...resumoPublico(estadoDoBanco()), tabelas: estadoDasTabelas() },
  };
}

export function GET(): Response {
  return Response.json(corpo(), { headers: SEM_CACHE });
}

export function HEAD(): Response {
  return new Response(null, { status: 200, headers: SEM_CACHE });
}
