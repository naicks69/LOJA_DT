import { analisarJson, ErroEntrada, exigirTipo, lerCorpoLimitado, respostaErro } from "@/lib/seguranca/entrada";
import { exigirBearer, SEM_CACHE } from "@/lib/observabilidade/rotas";

/**
 * Falhas controladas, SÓ no ambiente de demonstração, para provar que registros e alertas funcionam
 * (scripts/observabilidade/teste-controlado.sh). Desligada no site no ar: sem
 * OBSERVABILIDADE_SIMULACAO=1 responde 404, com ou sem token. Mesmo ligada, exige o token.
 *
 *   {"falha":"erro-servidor"}            lança um erro de verdade (vira erro_servidor no log)
 *   {"falha":"lentidao","ms":5000}       responde depois de ms (até 10 s)
 *   {"falha":"engasgo","ms":800}         trava o servidor por ms (até 2 s), como um cálculo pesado
 */
export const dynamic = "force-dynamic";

const ligada = () => process.env.OBSERVABILIDADE_SIMULACAO === "1";

export async function POST(request: Request): Promise<Response> {
  if (!ligada()) return respostaErro(404, "Não encontrado.");
  const recusa = exigirBearer(request);
  if (recusa) return recusa;
  let pedido: { falha?: unknown; ms?: unknown };
  try {
    exigirTipo(request.headers.get("content-type"), ["application/json"]);
    pedido = analisarJson(await lerCorpoLimitado(request, 1024)) as typeof pedido;
  } catch (e) {
    return e instanceof ErroEntrada ? respostaErro(e.status, e.message) : respostaErro(400, "Pedido inválido.");
  }
  const ms = typeof pedido.ms === "number" && Number.isFinite(pedido.ms) ? pedido.ms : 0;
  if (pedido.falha === "erro-servidor") throw new Error("Falha simulada no ambiente de demonstração (observabilidade)");
  if (pedido.falha === "lentidao") {
    await new Promise((r) => setTimeout(r, Math.min(Math.max(ms, 0), 10_000)));
    return Response.json({ simulado: "lentidao" }, { headers: SEM_CACHE });
  }
  if (pedido.falha === "engasgo") {
    const fim = Date.now() + Math.min(Math.max(ms, 0), 2000);
    while (Date.now() < fim) {
      /* trava o laço de eventos de propósito */
    }
    return Response.json({ simulado: "engasgo" }, { headers: SEM_CACHE });
  }
  return respostaErro(400, "Falha desconhecida.");
}
