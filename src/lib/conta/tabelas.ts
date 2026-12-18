import { getMigrations } from "better-auth/db/migration";
import { escreverLog } from "../observabilidade/log.ts";
import { criarTabelasDePedidos } from "../pedidos/banco.ts";
import { obterAuth } from "./auth.ts";

/**
 * Cria no banco as tabelas da conta (usuarios, sessoes, contas_de_acesso, verificacoes) e, desde
 * 2026-12-18, as dos pedidos de teste (pedidos, itens_do_pedido, eventos_do_pedido; src/lib/pedidos/banco.ts)
 * quando o servidor sobe (src/instrumentation.ts). Só cria tabelas e colunas que faltam: nunca apaga nem altera
 * dado existente, e recusa (sem fazer nada) uma mudança que não seja segura. Uma trava no próprio banco
 * impede duas criações ao mesmo tempo.
 */

export type EstadoTabelas = "sem_banco" | "aguardando" | "prontas" | "falha";

// O Next.js carrega o início do servidor (instrumentation) e as rotas em pacotes separados: o estado fica
// no objeto global do processo, para /api/saude enxergar o resultado da criação feita no início.
type Compartilhado = { estado: EstadoTabelas; andamento: Promise<EstadoTabelas> | null };
const g = globalThis as typeof globalThis & { __dtLogTabelas?: Compartilhado };
const comum: Compartilhado = (g.__dtLogTabelas ??= { estado: "aguardando", andamento: null });
const TRAVA = 7_270_001; // número fixo da trava de migração da DT Log

export function estadoDasTabelas(): EstadoTabelas {
  return process.env.DATABASE_URL?.trim() ? comum.estado : "sem_banco";
}

export function prepararTabelas(): Promise<EstadoTabelas> {
  comum.andamento ??= executar()
    .then((e) => (comum.estado = e))
    .finally(() => {
      comum.andamento = null;
    });
  return comum.andamento;
}

async function executar(): Promise<EstadoTabelas> {
  const auth = obterAuth();
  if (!auth) return "sem_banco";
  const pool = (auth.options.database as import("pg").Pool) ?? null;
  const cliente = await pool.connect().catch(() => null);
  if (!cliente) {
    registrar("falha", { motivo: "sem_conexao" });
    return "falha";
  }
  try {
    const { rows } = await cliente.query<{ ok: boolean }>("select pg_try_advisory_lock($1) as ok", [TRAVA]);
    if (!rows[0]?.ok) {
      registrar("aguardando", { motivo: "outra_criacao_em_andamento" });
      return comum.estado;
    }
    try {
      const m = await getMigrations(auth.options);
      const criar = m.toBeCreated.map((t) => t.table);
      const colunas = m.toBeAdded.map((t) => t.table);
      if (criar.length || colunas.length || m.toBeAddedIndexes.length) await m.runMigrations();
      await criarTabelasDePedidos(cliente);
      registrar("prontas", { criadas: criar.join(",") || "nenhuma", colunasEm: colunas.join(",") || "nenhuma", pedidos: "ok" });
      return "prontas";
    } finally {
      await cliente.query("select pg_advisory_unlock($1)", [TRAVA]).catch(() => {});
    }
  } catch (e) {
    registrar("falha", { motivo: (e as Error)?.name === "UnsafeMigrationError" ? "mudanca_insegura_recusada" : "erro" });
    return "falha";
  } finally {
    cliente.release();
  }
}

function registrar(resultado: EstadoTabelas, campos: Record<string, string>): void {
  escreverLog("servidor", resultado === "falha" ? "erro" : "info", {}, Date.now(), { tipo: "tabelas_da_conta", resultado, ...campos });
}
