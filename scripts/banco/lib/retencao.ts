/**
 * Retenção das cópias. Cada backup cai numa "classe", e cada classe fica guardada por um prazo:
 *
 *   diario        8 dias    (as últimas 7 noites)
 *   semanal       36 dias   (o de domingo; as últimas 5 semanas)
 *   mensal        400 dias  (o do dia 1º; os últimos 13 meses)
 *   pre-operacao  90 dias   (antes de migração, atualização crítica ou operação destrutiva)
 *
 * Num armazenamento externo (S3), quem apaga é a regra de ciclo de vida do próprio bucket, com
 * esses mesmos prazos por pasta: a credencial do backup não tem permissão de apagar nada.
 * Numa pasta local, `vencidos()` decide o que sai, e nunca apaga o backup mais recente.
 */
import type { Motivo } from "./config.ts";

export const CLASSES = ["diario", "semanal", "mensal", "pre-operacao"] as const;
export type Classe = (typeof CLASSES)[number];

export const PRAZO_DIAS: Record<Classe, number> = { diario: 8, semanal: 36, mensal: 400, "pre-operacao": 90 };

const DIA = 86_400_000;

/** Data e dia da semana no horário de Brasília. */
export function dataBrasilia(d: Date): { iso: string; diaDoMes: number; domingo: boolean } {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(d);
  const p = (t: string) => partes.find((x) => x.type === t)!.value;
  return { iso: `${p("year")}-${p("month")}-${p("day")}`, diaDoMes: Number(p("day")), domingo: p("weekday") === "Sun" };
}

export function classeDo(motivo: Motivo, quando: Date): Classe {
  if (motivo !== "diario") return "pre-operacao";
  const b = dataBrasilia(quando);
  if (b.diaDoMes === 1) return "mensal";
  if (b.domingo) return "semanal";
  return "diario";
}

export interface ItemBackup {
  id: string;
  classe: Classe;
  criadoEm: Date;
}

/** Ids que já passaram do prazo. O backup mais recente de todos nunca entra na lista. */
export function vencidos(itens: ItemBackup[], agora: Date): string[] {
  if (!itens.length) return [];
  const maisRecente = itens.reduce((a, b) => (b.criadoEm > a.criadoEm ? b : a));
  return itens
    .filter((i) => i.id !== maisRecente.id && agora.getTime() - i.criadoEm.getTime() > PRAZO_DIAS[i.classe] * DIA)
    .map((i) => i.id);
}

/** "20261214T061700Z" ↔ Date. */
export function carimbo(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function lerCarimbo(s: string): Date | null {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(s);
  return m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`) : null;
}
