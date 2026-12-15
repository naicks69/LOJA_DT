import { monitorEventLoopDelay } from "node:perf_hooks";
import { guardarAmostra } from "./indicadores.ts";
import { escreverLog } from "./log.ts";
import { acompanharAlertas, alertasAtuais } from "./saude.ts";

/**
 * Amostragem do próprio servidor (só roda no Node, chamada por src/instrumentation.ts):
 *  - a cada minuto mede o atraso do laço de eventos (quanto o servidor demora para atender um pedido
 *    novo quando está ocupado — "engasgo") e a memória em uso;
 *  - reavalia os alertas: cada alerta que começa ou termina vira uma linha "evento":"alerta" no log e,
 *    se ALERTA_WEBHOOK_URL estiver configurado no Render, uma mensagem no canal escolhido.
 *
 * O plano gratuito do Render adormece o site depois de ~15 min sem visitas: dormindo, não há amostra
 * (e também não há visitante afetado). Os contadores ficam na memória e recomeçam a cada publicação.
 */

const CHAVE = Symbol.for("dt.observabilidade.amostragem");

/** Intervalo em segundos (padrão 60). Só o ambiente de demonstração encurta, para o teste controlado. */
function intervaloMs(): number {
  const s = Number(process.env.OBSERVABILIDADE_INTERVALO_S);
  return Number.isFinite(s) && s >= 2 && s <= 300 ? s * 1000 : 60_000;
}

export function iniciarAmostragem(): void {
  const g = globalThis as unknown as Record<symbol, boolean | undefined>;
  if (g[CHAVE]) return;
  g[CHAVE] = true;

  escreverLog("servidor", "info", {}, Date.now(), { tipo: "inicio", node: process.version, intervaloS: intervaloMs() / 1000 });

  const atraso = monitorEventLoopDelay({ resolution: 20 });
  atraso.enable();

  const timer = setInterval(() => {
    try {
      const agora = Date.now();
      guardarAmostra({
        em: agora,
        atrasoP99Ms: Math.round(atraso.percentile(99) / 1e6),
        atrasoMaxMs: Math.round(atraso.max / 1e6),
        memoriaMb: Math.round(process.memoryUsage().rss / 1048576),
      });
      atraso.reset();
      acompanharAlertas(alertasAtuais(agora), agora);
    } catch {
      /* a amostragem nunca pode derrubar o servidor */
    }
  }, intervaloMs());
  timer.unref();
}
