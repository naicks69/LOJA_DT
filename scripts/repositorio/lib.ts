/**
 * Peças comuns das cópias de segurança do repositório de código (o "git bundle": um único
 * arquivo com todo o histórico, todos os ramos e etiquetas, inclusive assets-originais).
 *
 * As cópias vão para o MESMO destino dos backups do banco (pasta ou armazenamento S3), numa
 * subpasta própria "repositorio/", com a mesma retenção, os mesmos alertas e o mesmo registro.
 */
import { join } from "node:path";
import type { ConfigBackup, ConfigDestino } from "../banco/lib/config.ts";
import { executar } from "../banco/lib/executar.ts";
import type { Classe } from "../banco/lib/retencao.ts";

export const NOME = "repositorio";
export const ORIGEM_PADRAO = "https://github.com/naicks69/LOJA_DT.git";
export const ID_VALIDO = /^repositorio-\d{8}T\d{6}Z-[a-z0-9-]+$/;

export interface ManifestoRepositorio {
  formato: 1;
  tipo: "repositorio";
  id: string;
  nome: typeof NOME;
  motivo: string;
  classe: Classe;
  criadoEm: string;
  duracaoSegundos: number;
  origem: string;
  /** sha256 da lista de referências: muda sempre que qualquer ramo ou etiqueta muda. */
  estado: string;
  referencias: { nome: string; commit: string }[];
  ramoPrincipal: string | null;
  commits: number;
  arquivo: {
    chave: string;
    criptografado: boolean;
    bytes: number;
    sha256: string;
    bytesBundle: number;
    sha256Bundle: string;
  };
  destinatarios: string[];
  ferramentas: { git: string; age: string | null };
}

/** Configuração do banco, com o nome e o rótulo do repositório (para alertas e registro). */
export function configRepositorio(cfg: ConfigBackup): ConfigBackup & { rotulo: string } {
  return { ...cfg, nome: NOME, rotulo: "repositório de código" };
}

/** O destino do repositório é a subpasta "repositorio/" do destino dos backups. */
export function subdestino(c: ConfigDestino): ConfigDestino {
  if (c.tipo === "local") return { ...c, pasta: join(c.pasta, NOME) };
  return { ...c, prefixo: [c.prefixo, NOME].filter(Boolean).join("/") };
}

/**
 * Ambiente do git. Com GIT_TOKEN (no GitHub Actions, o token do próprio workflow), a
 * autorização vai por configuração em variável de ambiente: o token não aparece na linha de
 * comando, nem na URL, nem fica gravado em arquivo.
 */
export function ambienteGit(env: Record<string, string | undefined> = process.env): NodeJS.ProcessEnv {
  const saida: Record<string, string | undefined> = { ...env, GIT_TERMINAL_PROMPT: "0", LC_ALL: "C" };
  delete saida.GIT_TOKEN;
  const token = env.GIT_TOKEN?.trim();
  if (token) {
    const n = Number(env.GIT_CONFIG_COUNT ?? 0) || 0;
    saida.GIT_CONFIG_COUNT = String(n + 1);
    saida[`GIT_CONFIG_KEY_${n}`] = "http.https://github.com/.extraheader";
    saida[`GIT_CONFIG_VALUE_${n}`] = `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString("base64")}`;
  }
  return saida as NodeJS.ProcessEnv;
}

/** Roda o git e devolve a saída; se falhar, lança o erro com a mensagem do próprio git. */
export async function git(args: string[], oque: string): Promise<string> {
  const r = await executar("git", args, { env: ambienteGit() });
  if (r.codigo !== 0) throw new Error(`${oque}: ${(r.erro || r.saida).trim().split("\n").slice(-3).join(" ")}`);
  return r.saida;
}

/** Todas as referências (ramos, etiquetas…) de um repositório, em ordem: "commit nome". */
export async function referencias(dir: string): Promise<{ nome: string; commit: string }[]> {
  const saida = await git(["-C", dir, "for-each-ref", "--format=%(objectname) %(refname)"], "Não consegui listar as referências");
  return saida
    .split("\n")
    .filter(Boolean)
    .map((l) => {
      const [commit, nome] = l.split(" ");
      return { nome, commit };
    })
    .sort((a, b) => (a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0));
}

export const textoReferencias = (refs: { nome: string; commit: string }[]) => refs.map((r) => `${r.commit} ${r.nome}\n`).join("");

/** Tira usuário e senha de uma URL antes de ela ir para manifesto, registro ou tela. */
export function origemSemCredencial(origem: string): string {
  try {
    const u = new URL(origem);
    u.username = "";
    u.password = "";
    return u.toString();
  } catch {
    return origem;
  }
}

/** Diferenças entre as referências esperadas e as encontradas (vazio = iguais). */
export function compararReferencias(
  esperadas: { nome: string; commit: string }[],
  encontradas: { nome: string; commit: string }[],
): string[] {
  const mapa = new Map(encontradas.map((r) => [r.nome, r.commit]));
  const dif: string[] = [];
  for (const r of esperadas) {
    const achou = mapa.get(r.nome);
    if (achou === undefined) dif.push(`${r.nome}: não veio na cópia`);
    else if (achou !== r.commit) dif.push(`${r.nome}: ${r.commit.slice(0, 12)} esperado, ${achou.slice(0, 12)} encontrado`);
    mapa.delete(r.nome);
  }
  for (const nome of mapa.keys()) dif.push(`${nome}: sobrando na cópia`);
  return dif;
}
