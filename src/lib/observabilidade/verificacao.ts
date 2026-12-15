import { CATALOGO } from "./alertas.ts";
import type { VerificacaoExterna } from "./indicadores.ts";

/**
 * Confere o resultado que a rotina "Saúde do site" manda para POST /api/saude/verificacao. Só aceita o
 * formato esperado, com tamanhos limitados; qualquer outra coisa é recusada inteira.
 */

export const MAX_BYTES_VERIFICACAO = 16 * 1024;

const caminhoValido = (v: unknown): v is string => typeof v === "string" && v.length <= 160 && /^\/[\w\-./%]*$/.test(v);
const inteiro = (v: unknown, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;

export function conferirVerificacao(dados: unknown, agora = Date.now()): VerificacaoExterna | null {
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) return null;
  const d = dados as Record<string, unknown>;
  const extras = Object.keys(d).filter((k) => !["ok", "paginas", "midias", "alertas", "primeiraRespostaMs"].includes(k));
  if (d.primeiraRespostaMs !== undefined && !inteiro(d.primeiraRespostaMs, 600_000)) return null;
  if (extras.length || typeof d.ok !== "boolean") return null;
  if (!Array.isArray(d.paginas) || d.paginas.length > 20) return null;
  if (!Array.isArray(d.midias) || d.midias.length > 20) return null;
  if (!Array.isArray(d.alertas) || d.alertas.length > 20) return null;
  const paginas: VerificacaoExterna["paginas"] = [];
  for (const p of d.paginas as unknown[]) {
    const x = p as Record<string, unknown>;
    if (!x || !caminhoValido(x.caminho) || !inteiro(x.status, 599) || !inteiro(x.ms, 600_000)) return null;
    paginas.push({ caminho: x.caminho, status: x.status, ms: x.ms });
  }
  const midias: VerificacaoExterna["midias"] = [];
  for (const m of d.midias as unknown[]) {
    const x = m as Record<string, unknown>;
    if (!x || !caminhoValido(x.caminho) || !inteiro(x.status, 599)) return null;
    midias.push({ caminho: x.caminho, status: x.status });
  }
  const alertas: string[] = [];
  for (const a of d.alertas as unknown[]) {
    if (typeof a !== "string" || !(a in CATALOGO)) return null;
    alertas.push(a);
  }
  return { em: agora, ok: d.ok, paginas, midias, alertas, ...(typeof d.primeiraRespostaMs === "number" ? { primeiraRespostaMs: d.primeiraRespostaMs } : {}) };
}
