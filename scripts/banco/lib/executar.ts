/**
 * Execução das ferramentas do PostgreSQL (pg_dump, pg_restore, psql) e do age.
 * A senha do banco vai por PGPASSWORD, nunca na linha de comando.
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { join } from "node:path";
import { conexao } from "./url.ts";

export interface Resultado {
  codigo: number;
  saida: string;
  erro: string;
}

export function binario(pgBin: string | null, nome: string): string {
  return pgBin ? join(pgBin, nome) : nome;
}

/** Ambiente para as ferramentas do PostgreSQL falarem com `url` sem expor a senha. */
export function ambientePg(url: string): { url: string; env: NodeJS.ProcessEnv } {
  const c = conexao(url);
  const env: NodeJS.ProcessEnv = { ...process.env, PGCONNECT_TIMEOUT: process.env.PGCONNECT_TIMEOUT ?? "10" };
  delete env.PGPASSWORD;
  if (c.senha !== null) env.PGPASSWORD = c.senha;
  return { url: c.url, env };
}

export function executar(
  cmd: string,
  args: string[],
  opcoes: { env?: NodeJS.ProcessEnv; entrada?: string; herdar?: boolean } = {},
): Promise<Resultado> {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { env: opcoes.env ?? process.env, stdio: opcoes.herdar ? "inherit" : "pipe" });
    let saida = "";
    let erro = "";
    if (!opcoes.herdar) {
      p.stdout!.setEncoding("utf8").on("data", (d: string) => (saida += d));
      p.stderr!.setEncoding("utf8").on("data", (d: string) => (erro += d));
      if (opcoes.entrada !== undefined) p.stdin!.end(opcoes.entrada);
      else p.stdin!.end();
    }
    p.on("error", (e) => resolve({ codigo: 127, saida, erro: erro + String(e.message) }));
    p.on("close", (codigo) => resolve({ codigo: codigo ?? 1, saida, erro }));
  });
}

/** Versão principal de uma ferramenta do PostgreSQL ("pg_dump (PostgreSQL) 16.15" → 16). */
export async function versaoFerramenta(cmd: string): Promise<number | null> {
  const r = await executar(cmd, ["--version"]);
  const m = /\)\s*(\d+)(?:\.(\d+))?/.exec(r.saida);
  return r.codigo === 0 && m ? Number(m[1]) : null;
}

const SEP = "\x1f";

/**
 * Uma sessão psql aberta, para fazer várias consultas na MESMA transação: é assim que as
 * contagens do manifesto saem do mesmo instante (snapshot) que o pg_dump copiou.
 */
export class SessaoPsql {
  private p: ChildProcessWithoutNullStreams;
  private buffer = "";
  private erro = "";
  private fila: { marca: string; ok: (linhas: string[][]) => void; falha: (e: Error) => void }[] = [];
  private seq = 0;
  private encerrada = false;

  constructor(pgBin: string | null, url: string) {
    const { url: semSenha, env } = ambientePg(url);
    this.p = spawn(
      binario(pgBin, "psql"),
      ["-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-F", SEP, "--dbname", semSenha],
      { env, stdio: "pipe" },
    );
    this.p.stdout.setEncoding("utf8").on("data", (d: string) => this.receber(d));
    this.p.stderr.setEncoding("utf8").on("data", (d: string) => (this.erro += d));
    this.p.on("close", (codigo) => {
      this.encerrada = true;
      const e = new Error(this.erro.trim() || `psql terminou (código ${codigo}).`);
      for (const f of this.fila.splice(0)) f.falha(e);
    });
    this.p.on("error", (e) => {
      this.encerrada = true;
      for (const f of this.fila.splice(0)) f.falha(e);
    });
    this.p.stdin.on("error", () => undefined);
  }

  private receber(d: string) {
    this.buffer += d;
    while (this.fila.length) {
      const atual = this.fila[0];
      const i = this.buffer.indexOf(`${atual.marca}\n`);
      if (i < 0) return;
      const bloco = this.buffer.slice(0, i);
      this.buffer = this.buffer.slice(i + atual.marca.length + 1);
      this.fila.shift();
      atual.ok(
        bloco
          .split("\n")
          .filter((l) => l.length > 0)
          .map((l) => l.split(SEP)),
      );
    }
  }

  /** Roda SQL e devolve as linhas (colunas separadas). Rejeita se o psql acusar erro. */
  consulta(sql: string): Promise<string[][]> {
    if (this.encerrada) return Promise.reject(new Error(this.erro.trim() || "Sessão psql encerrada."));
    const marca = `__dt_fim_${++this.seq}_${process.pid}__`;
    return new Promise((ok, falha) => {
      this.fila.push({ marca, ok, falha });
      this.p.stdin.write(`${sql.trim().replace(/;?$/, ";")}\n\\echo ${marca}\n`);
    });
  }

  async encerrar(): Promise<void> {
    if (this.encerrada) return;
    await new Promise<void>((resolve) => {
      this.p.on("close", () => resolve());
      this.p.stdin.end("\\q\n");
    });
  }
}
