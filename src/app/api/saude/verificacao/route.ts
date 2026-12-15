import { analisarJson, ErroEntrada, exigirTipo, lerCorpoLimitado, respostaErro } from "@/lib/seguranca/entrada";
import { guardarVerificacao } from "@/lib/observabilidade/indicadores";
import { escreverLog } from "@/lib/observabilidade/log";
import { exigirBearer, SEM_CACHE } from "@/lib/observabilidade/rotas";
import { conferirVerificacao, MAX_BYTES_VERIFICACAO } from "@/lib/observabilidade/verificacao";

/**
 * Recebe o resultado de cada execução da rotina "Saúde do site" (disponibilidade, tempo de resposta e
 * mídias vistos de fora), para o painel técnico mostrar. Exige "Authorization: Bearer <token>".
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const recusa = exigirBearer(request);
  if (recusa) return recusa;
  try {
    exigirTipo(request.headers.get("content-type"), ["application/json"]);
    const v = conferirVerificacao(analisarJson(await lerCorpoLimitado(request, MAX_BYTES_VERIFICACAO)));
    if (!v) throw new ErroEntrada(400, "verificacao", "Formato inválido.");
    guardarVerificacao(v);
    const lentas = v.paginas.filter((p) => p.ms > 3000).length;
    escreverLog("verificacao_externa", v.ok && !v.alertas.length ? "info" : "aviso", {}, v.em, {
      ok: v.ok,
      paginas: v.paginas.length,
      paginasComFalha: v.paginas.filter((p) => p.status !== 200).length,
      paginasLentas: lentas,
      midiasComFalha: v.midias.filter((m) => m.status !== 200).length,
      maiorTempoMs: Math.max(0, ...v.paginas.map((p) => p.ms)),
      alertas: v.alertas,
    });
    return new Response(null, { status: 204, headers: SEM_CACHE });
  } catch (e) {
    return e instanceof ErroEntrada ? respostaErro(e.status, e.message) : respostaErro(500, "Não foi possível processar.");
  }
}
