import { lerLojaDaSessao } from "@/lib/conta/loja";
import { escreverLog } from "@/lib/observabilidade/log";
import { mudarStatus } from "@/lib/pedidos/banco";
import { respostaDaFalha, respostaJson } from "@/lib/pedidos/respostas";
import { ROTULO_STATUS } from "@/lib/pedidos/regras";
import { analisarJson, ErroEntrada, exigirTipo, lerCorpoLimitado } from "@/lib/seguranca/entrada";
import type { StatusDoPedido } from "@/types/pedido";

/**
 * Só o administrador (CONTA_ADMIN_EMAILS): muda a situação de um pedido pelos caminhos permitidos
 * (src/lib/pedidos/regras.ts), por exemplo "aguardando pagamento" → "pagamento aprovado" quando o boleto
 * da DT Log foi pago, ou → "cancelado". Nada é apagado; cada mudança fica no histórico do pedido.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let dados: unknown;
  try {
    exigirTipo(request.headers.get("content-type"), ["application/json"]);
    dados = analisarJson(await lerCorpoLimitado(request, 1_000));
  } catch (e) {
    if (e instanceof ErroEntrada) return respostaJson({ erro: e.message, codigo: "FORMATO" }, e.status);
    throw e;
  }
  const leitura = await lerLojaDaSessao(request.headers);
  if (leitura.estado === "falhou") return respostaJson({ erro: "A conta não respondeu agora.", codigo: "CONTA_FORA" }, 503);
  if (leitura.estado !== "logado") return respostaJson({ erro: "Entre na conta.", codigo: "SEM_LOGIN" }, 401);
  if (!leitura.loja.admin) return respostaJson({ erro: "Só o administrador muda a situação dos pedidos.", codigo: "SEM_PERMISSAO" }, 403);

  const d = dados as { id?: unknown; para?: unknown } | null;
  const id = d?.id;
  const para = d?.para;
  if (
    !d ||
    typeof d !== "object" ||
    Object.keys(d).some((k) => k !== "id" && k !== "para") ||
    !Number.isSafeInteger(id) ||
    (id as number) < 1 ||
    typeof para !== "string" ||
    !Object.hasOwn(ROTULO_STATUS, para)
  ) {
    return respostaJson({ erro: "Pedido em formato inválido.", codigo: "FORMATO" }, 400);
  }
  try {
    const r = await mudarStatus(leitura.pool, id as number, para as StatusDoPedido, leitura.loja.id);
    if (!r.ok) return respostaDaFalha(r);
    escreverLog("servidor", "info", {}, Date.now(), { tipo: "pedido_status", id, para });
    return respostaJson({ ok: true, status: para });
  } catch {
    return respostaJson({ erro: "Não deu para mudar agora. Nada foi alterado.", codigo: "FALHA" }, 500);
  }
}
