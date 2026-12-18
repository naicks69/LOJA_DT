import { CAMINHOS_LIBERADOS, obterAuth, ROTA_BASE } from "@/lib/conta/auth";
import { respostaErro } from "@/lib/seguranca/entrada";

/**
 * Login das lojas (src/lib/conta/auth.ts). Só os caminhos que o site usa respondem; os outros da
 * biblioteca (login social, troca de e-mail, exclusão de conta etc.) ficam em 404. Sem banco, tudo 404.
 * Limites de tentativas e conferência de origem: src/proxy.ts + src/lib/seguranca/politicas.ts.
 */
export const dynamic = "force-dynamic";

async function atender(request: Request): Promise<Response> {
  const auth = obterAuth();
  const caminho = new URL(request.url).pathname.slice(ROTA_BASE.length);
  if (!auth || !CAMINHOS_LIBERADOS.has(caminho)) return respostaErro(404, "Não encontrado.");
  return auth.handler(request);
}

export const GET = atender;
export const POST = atender;
