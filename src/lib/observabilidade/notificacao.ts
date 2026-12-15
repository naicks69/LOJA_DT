import { limparTexto } from "../seguranca/limpeza.ts";
import type { Alerta, IdAlerta } from "./alertas.ts";
import { escreverLog, VERSAO_SERVIDOR } from "./log.ts";

/**
 * Aviso imediato, mandado pelo próprio servidor, quando um alerta começa ou termina — só se
 * ALERTA_WEBHOOK_URL estiver configurado nas variáveis do Render (Slack, Google Chat ou Discord: o corpo
 * leva "text" e "content", igual aos alertas de backup). Sem a variável, o alerta fica só no log e no
 * painel. O endereço do webhook é segredo: nunca vai para o log.
 *
 * Só sai texto técnico (título, contagem, limite, versão). Para não virar enxurrada: no máximo uma
 * mensagem de "começou" por alerta a cada 30 min e 12 mensagens por hora no total.
 */

export interface Resolvido {
  id: IdAlerta;
  titulo: string;
  duracaoMin: number;
}

const CHAVE = Symbol.for("dt.observabilidade.notificacao");
const POR_ALERTA_MS = 30 * 60_000;
const POR_HORA = 12;

interface Estado {
  ultimoPorAlerta: Map<string, number>;
  enviados: number[];
}

function estado(): Estado {
  const g = globalThis as unknown as Record<symbol, Estado | undefined>;
  return (g[CHAVE] ??= { ultimoPorAlerta: new Map(), enviados: [] });
}

/** Para testes. */
export function esquecerNotificacoes(): void {
  const e = estado();
  e.ultimoPorAlerta.clear();
  e.enviados.length = 0;
}

function destino(): string | null {
  const url = process.env.ALERTA_WEBHOOK_URL;
  if (!url) return null;
  try {
    const u = new URL(url);
    // Só HTTPS; HTTP apenas no próprio computador (teste controlado).
    return u.protocol === "https:" || (u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost")) ? url : null;
  } catch {
    return null;
  }
}

function painel(): string {
  const base = process.env.RENDER_EXTERNAL_URL;
  return base && /^https:\/\/[\w.-]+$/.test(base) ? ` Painel: ${base}/admin/saude` : "";
}

export function textoDoAviso(a: Alerta | Resolvido, situacao: "ativo" | "resolvido"): string {
  const t =
    situacao === "ativo"
      ? `[DT Log · site] ALERTA ${(a as Alerta).severidade === "critico" ? "CRÍTICO" : "de atenção"} — ${a.titulo}: ${(a as Alerta).detalhe}`
      : `[DT Log · site] Resolvido — ${a.titulo} (durou cerca de ${(a as Resolvido).duracaoMin} min).`;
  return limparTexto(`${t} Versão ${VERSAO_SERVIDOR}.${painel()}`).slice(0, 1900);
}

/** Decide o que pode sair agora (respeitando os limites) e envia. Nunca lança erro. */
export async function avisarAlertas(novos: Alerta[], resolvidos: Resolvido[] = [], agora = Date.now(), enviar: typeof fetch = fetch): Promise<number> {
  const url = destino();
  if (!url || (!novos.length && !resolvidos.length)) return 0;
  const e = estado();
  e.enviados = e.enviados.filter((t) => agora - t < 3_600_000);

  const fila: { texto: string; tipo: string; situacao: string; severidade?: string }[] = [];
  for (const a of novos) {
    const ultimo = e.ultimoPorAlerta.get(a.id);
    if (ultimo !== undefined && agora - ultimo < POR_ALERTA_MS) continue;
    e.ultimoPorAlerta.set(a.id, agora);
    fila.push({ texto: textoDoAviso(a, "ativo"), tipo: a.id, situacao: "ativo", severidade: a.severidade });
  }
  for (const r of resolvidos) fila.push({ texto: textoDoAviso(r, "resolvido"), tipo: r.id, situacao: "resolvido" });

  let entregues = 0;
  for (const m of fila) {
    if (e.enviados.length >= POR_HORA) {
      escreverLog("alerta", "aviso", {}, agora, { tipo: "entrega", situacao: "segurado", motivo: "limite de 12 mensagens por hora", alerta: m.tipo });
      continue;
    }
    e.enviados.push(agora);
    try {
      const r = await enviar(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: m.texto, content: m.texto, tipo: "monitoramento", alerta: m.tipo, situacao: m.situacao, severidade: m.severidade, quando: new Date(agora).toISOString(), versao: VERSAO_SERVIDOR }),
        signal: AbortSignal.timeout(10_000),
      });
      if (r.ok) entregues++;
      else escreverLog("alerta", "erro", {}, agora, { tipo: "entrega", situacao: "falhou", alerta: m.tipo, status: r.status });
    } catch (err) {
      escreverLog("alerta", "erro", {}, agora, { tipo: "entrega", situacao: "falhou", alerta: m.tipo, motivo: err instanceof Error ? err.name : "erro" });
    }
  }
  return entregues;
}
