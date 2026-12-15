import { acessoBearer } from "./acesso.ts";
import { registrarEvento } from "../seguranca/registro.ts";
import { ipDoCliente } from "../seguranca/ip.ts";
import { respostaErro } from "../seguranca/entrada.ts";

/**
 * Porta das rotas /api/saude/* que mostram ou recebem detalhes internos: exige
 * "Authorization: Bearer <PAINEL_TECNICO_TOKEN>". Devolve a resposta de recusa, ou null se liberado.
 * Painel desligado (sem token configurado) = 404, como se a rota não existisse.
 */
export function exigirBearer(request: Request): Response | null {
  const acesso = acessoBearer(request.headers.get("authorization"));
  if (acesso === "liberado") return null;
  if (acesso === "desligado") return respostaErro(404, "Não encontrado.");
  if (acesso === "negado") {
    const { ip, fonte } = ipDoCliente(request.headers);
    registrarEvento("painel_acesso_negado", { caminho: new URL(request.url).pathname, ip, fonteIp: fonte, metodo: request.method, via: "bearer" });
  }
  return respostaErro(401, "Acesso restrito.", { "www-authenticate": 'Bearer realm="DT Log"' });
}

export const SEM_CACHE = { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } as const;
