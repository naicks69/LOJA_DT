/**
 * Alertas e registro de operações críticas.
 *
 * Todo alerta sai na tela (stderr, com a palavra ALERTA) e, se ALERTA_WEBHOOK_URL existir, é
 * enviado por POST em JSON com os campos "text" (Slack, Google Chat) e "content" (Discord).
 * Nenhum alerta leva senha: os textos passam por `mascarar()` antes de sair.
 */
import { hostname } from "node:os";
import { randomUUID } from "node:crypto";
import type { ConfigBackup } from "./config.ts";
import type { Destino } from "./destino.ts";
import { mascarar } from "./url.ts";

export const TIPOS_ALERTA = {
  "falha-backup": "Falha no backup",
  "erro-conexao": "Erro de conexão com o banco",
  "falha-migracao": "Falha na migração",
  "espaco-insuficiente": "Espaço insuficiente",
  "operacao-suspeita": "Operação suspeita",
  "falha-verificacao": "Backup não passou na verificação",
  "falha-restauracao": "Falha na restauração",
} as const;
export type TipoAlerta = keyof typeof TIPOS_ALERTA;

/** O rótulo diz de onde vem o alerta: "banco producao" ou, nas cópias do código, "repositório". */
export function corpoAlerta(nome: string, tipo: TipoAlerta, mensagem: string, quando = new Date(), rotulo = `banco ${nome}`) {
  const texto = mascarar(`[DT Log · ${rotulo}] ${TIPOS_ALERTA[tipo]}: ${mensagem}`);
  return { text: texto, content: texto.slice(0, 1900), tipo, banco: nome, quando: quando.toISOString(), maquina: hostname() };
}

export async function alertar(
  cfg: Pick<ConfigBackup, "nome" | "webhook"> & { rotulo?: string },
  tipo: TipoAlerta,
  mensagem: string,
): Promise<void> {
  const corpo = corpoAlerta(cfg.nome, tipo, mensagem, new Date(), cfg.rotulo);
  console.error(`ALERTA ${tipo}: ${corpo.text}`);
  if (!cfg.webhook) return;
  try {
    const r = await fetch(cfg.webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) console.error(`Não consegui entregar o alerta (webhook respondeu ${r.status}).`);
  } catch (e) {
    console.error(`Não consegui entregar o alerta: ${(e as Error).message}`);
  }
}

export interface Operacao {
  operacao: "backup" | "verificacao" | "restauracao" | "comando-protegido" | "recusa";
  motivo?: string;
  banco?: string;
  resultado: "sucesso" | "falha" | "recusado";
  detalhes?: Record<string, unknown>;
}

/** Grava a operação no registro do destino (se der) e mostra na tela. Nunca derruba a rotina. */
export async function registrar(cfg: Pick<ConfigBackup, "operador">, destino: Destino | null, op: Operacao): Promise<void> {
  const linha = {
    id: randomUUID(),
    quando: new Date().toISOString(),
    operador: cfg.operador,
    maquina: hostname(),
    ...op,
    detalhes: op.detalhes ? JSON.parse(mascarar(JSON.stringify(op.detalhes))) : undefined,
  };
  console.log(`REGISTRO ${linha.operacao} ${linha.resultado}${op.motivo ? ` (${op.motivo})` : ""}`);
  if (!destino) return;
  try {
    await destino.registrar(linha);
  } catch (e) {
    console.error(`Não consegui gravar o registro da operação: ${(e as Error).message}`);
  }
}
