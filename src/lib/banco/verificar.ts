import { Client } from "pg";
import { escreverLog } from "../observabilidade/log.ts";

/**
 * Conferência do banco de dados do site (variável DATABASE_URL no Render).
 *
 * Só lê: abre uma conexão, pergunta o nome do banco e fecha. Não cria, não altera e não apaga nada.
 * O resultado nunca traz o endereço, o usuário, a senha nem a mensagem de erro original: só o estado,
 * o motivo em uma palavra, o provedor, a região e o tempo de resposta.
 *
 * Custo: o plano grátis do Neon dorme depois de 5 minutos parado e cobra as horas acordado. Para a
 * conferência não manter o banco acordado (o site é visitado a cada 10–15 minutos pelas rotinas),
 * um resultado bom vale por 6 horas e uma falha por 10 minutos. A conferência roda em segundo plano:
 * quem pergunta recebe o último resultado na hora, sem esperar o banco acordar.
 */

export type EstadoBanco = "ok" | "nao_configurado" | "falha" | "verificando";

export type MotivoFalha =
  | "endereco_invalido"
  | "endereco_nao_encontrado"
  | "conexao_recusada"
  | "tempo_esgotado"
  | "senha_ou_usuario"
  | "banco_inexistente"
  | "ssl"
  | "outro";

export type ResultadoBanco = {
  estado: EstadoBanco;
  motivo?: MotivoFalha;
  /** "neon", "render" ou "outro", pelo final do endereço. */
  provedor?: string;
  /** Região do provedor, quando o endereço diz (no Neon, por exemplo "sa-east-1"). */
  regiao?: string;
  /** Tempo de uma consulta simples, com a conexão já aberta (ms). */
  ms?: number;
  /** Quando foi conferido (ms desde 1970). */
  em?: number;
};

export const VALIDADE_OK_MS = 6 * 60 * 60 * 1000;
export const VALIDADE_FALHA_MS = 10 * 60 * 1000;
const LIMITE_CONEXAO_MS = 15_000;
const LIMITE_CONSULTA_MS = 10_000;

/** Provedor e região a partir do endereço, sem guardar nada dele. */
export function descreverEndereco(url: string): { provedor: string; regiao?: string } | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "postgres:" && u.protocol !== "postgresql:") return null;
  const host = u.hostname.toLowerCase();
  if (!host) return null;
  // Neon: ep-<nome>[-pooler][.c-<n>].<região>.aws.neon.tech (ou .azure.neon.tech)
  const neon = /^[^.]+\.(?:c-\d+\.)?([a-z0-9-]+)\.(?:aws|azure)\.neon\.tech$/.exec(host);
  if (neon) return { provedor: "neon", regiao: neon[1] };
  if (host.endsWith(".neon.tech")) return { provedor: "neon" };
  // Render: dpg-<id>-a.<região>-postgres.render.com (externo) ou dpg-<id>-a (interno)
  const render = /^dpg-[a-z0-9]+-a\.([a-z]+)-postgres\.render\.com$/.exec(host);
  if (render) return { provedor: "render", regiao: render[1] };
  if (/^dpg-[a-z0-9]+-a$/.test(host)) return { provedor: "render" };
  return { provedor: "outro" };
}

/**
 * Opções de conexão a partir do endereço. O `sslmode=require` do Neon já é tratado pelo cliente como
 * verificação completa do certificado; aqui ele é escrito como `verify-full` para não sair aviso no
 * log. `channel_binding=require` liga a proteção extra do login (SCRAM-SHA-256-PLUS).
 */
export function opcoesDeConexao(url: string): { connectionString: string; enableChannelBinding: boolean } {
  const u = new URL(url);
  const modo = u.searchParams.get("sslmode");
  if (modo === "require" || modo === "prefer" || modo === "verify-ca") u.searchParams.set("sslmode", "verify-full");
  const canal = u.searchParams.get("channel_binding");
  u.searchParams.delete("channel_binding");
  return { connectionString: u.toString(), enableChannelBinding: canal === "require" || canal === "prefer" };
}

/** Motivo em uma palavra. Nunca devolve a mensagem original (ela pode ter o endereço). */
export function motivoDoErro(e: unknown): MotivoFalha {
  const err = (e ?? {}) as { code?: unknown; message?: unknown };
  const codigo = typeof err.code === "string" ? err.code : "";
  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  if (codigo === "28P01" || codigo === "28000") return "senha_ou_usuario";
  if (codigo === "3D000") return "banco_inexistente";
  if (codigo === "ENOTFOUND" || codigo === "EAI_AGAIN") return "endereco_nao_encontrado";
  if (codigo === "ECONNREFUSED") return "conexao_recusada";
  if (codigo === "ETIMEDOUT" || msg.includes("timeout")) return "tempo_esgotado";
  if (/^(ERR_TLS|ERR_SSL|CERT_)|SELF_SIGNED|UNABLE_TO_VERIFY/.test(codigo) || msg.includes("ssl")) return "ssl";
  if (msg.includes("password authentication failed")) return "senha_ou_usuario";
  return "outro";
}

type Conferir = (opcoes: ReturnType<typeof opcoesDeConexao>) => Promise<number>;

/** Abre, consulta e fecha. Devolve o tempo da consulta (ms). */
const conferirDeVerdade: Conferir = async (opcoes) => {
  const cliente = new Client({
    ...opcoes,
    connectionTimeoutMillis: LIMITE_CONEXAO_MS,
    query_timeout: LIMITE_CONSULTA_MS,
    application_name: "dt-log-site",
  });
  cliente.on("error", () => {
    /* erro depois de fechar: ignorado (o resultado já foi decidido) */
  });
  try {
    await cliente.connect();
    const inicio = performance.now();
    await cliente.query("select current_database()");
    return Math.round(performance.now() - inicio);
  } finally {
    await cliente.end().catch(() => {});
  }
};

/** Confere agora (sem guardar). `conferir` existe para os testes. */
export async function conferirBanco(url: string | undefined, conferir: Conferir = conferirDeVerdade, agora = Date.now): Promise<ResultadoBanco> {
  if (!url || !url.trim()) return { estado: "nao_configurado", em: agora() };
  const onde = descreverEndereco(url.trim());
  if (!onde) return { estado: "falha", motivo: "endereco_invalido", em: agora() };
  try {
    const ms = await conferir(opcoesDeConexao(url.trim()));
    return { estado: "ok", ...onde, ms, em: agora() };
  } catch (e) {
    return { estado: "falha", motivo: motivoDoErro(e), ...onde, em: agora() };
  }
}

let ultimo: ResultadoBanco | null = null;
let emAndamento: Promise<ResultadoBanco> | null = null;

function vencido(r: ResultadoBanco, agora: number): boolean {
  if (r.estado === "nao_configurado") return false; // a variável só muda com uma nova publicação
  const validade = r.estado === "ok" ? VALIDADE_OK_MS : VALIDADE_FALHA_MS;
  return agora - (r.em ?? 0) >= validade;
}

/**
 * Último resultado, sem esperar. Se não houver ou se venceu, dispara uma conferência em segundo
 * plano (uma por vez). Antes da primeira terminar, responde "verificando".
 */
export function estadoDoBanco(opcoes: { url?: string; conferir?: Conferir; agora?: () => number } = {}): ResultadoBanco {
  const agora = opcoes.agora ?? Date.now;
  if ((!ultimo || vencido(ultimo, agora())) && !emAndamento) {
    const url = "url" in opcoes ? opcoes.url : process.env.DATABASE_URL;
    emAndamento = conferirBanco(url, opcoes.conferir, agora)
      .then((r) => {
        ultimo = r;
        registrar(r);
        return r;
      })
      .finally(() => {
        emAndamento = null;
      });
  }
  return ultimo ?? { estado: "verificando" };
}

/** Para os testes: espera a conferência em andamento e limpa o que foi guardado. */
export async function aguardarConferencia(): Promise<void> {
  if (emAndamento) await emAndamento.catch(() => {});
}
export function esquecerResultado(): void {
  ultimo = null;
  emAndamento = null;
}

function registrar(r: ResultadoBanco): void {
  if (r.estado === "nao_configurado") return;
  escreverLog("servidor", r.estado === "ok" ? "info" : "aviso", {}, Date.now(), {
    tipo: "banco_conferido",
    estado: r.estado,
    ...(r.motivo ? { motivo: r.motivo } : {}),
    ...(r.provedor ? { provedor: r.provedor } : {}),
    ...(r.regiao ? { regiao: r.regiao } : {}),
    ...(r.ms != null ? { ms: r.ms } : {}),
  });
}

/** O que a rota pública mostra: sem o horário interno, com a idade do resultado em segundos. */
export function resumoPublico(r: ResultadoBanco, agora = Date.now()): Omit<ResultadoBanco, "em"> & { conferidoHaSegundos?: number } {
  const { em, ...resto } = r;
  return em != null && r.estado !== "nao_configurado" ? { ...resto, conferidoHaSegundos: Math.max(0, Math.round((agora - em) / 1000)) } : resto;
}
