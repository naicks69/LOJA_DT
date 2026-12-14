/**
 * Configuração do backup do banco, lida só de variáveis de ambiente do servidor que roda
 * o backup (nunca do site, nunca do navegador). Nenhuma senha fica no código.
 *
 * Banco de origem
 *   BACKUP_DATABASE_URL   endereço com o usuário SÓ DE LEITURA dt_backup (recomendado)
 *   DATABASE_URL          usado se BACKUP_DATABASE_URL não existir; também é o banco
 *                         protegido contra restauração por cima
 * Criptografia (obrigatória)
 *   BACKUP_AGE_RECIPIENTS chaves públicas age (age1…), separadas por vírgula ou espaço
 *   BACKUP_AGE_IDENTITY   caminho do arquivo com a chave PRIVADA; só para verificar e restaurar
 * Destino (um dos dois)
 *   BACKUP_DESTINO        pasta local (uso manual, testes)
 *   BACKUP_S3_BUCKET, BACKUP_S3_ENDPOINT, BACKUP_S3_REGIAO, BACKUP_S3_ACCESS_KEY_ID,
 *   BACKUP_S3_SECRET_ACCESS_KEY, BACKUP_S3_ESTILO (caminho|virtual), BACKUP_S3_PREFIXO
 * Outros
 *   BACKUP_NOME           rótulo do banco nos arquivos (padrão "banco")
 *   BACKUP_MIN_LIVRE_MB   espaço livre mínimo na pasta temporária (padrão 1024)
 *   BACKUP_QUEDA_SUSPEITA queda de linhas que gera alerta, de 0 a 1 (padrão 0,2 = 20%)
 *   BACKUP_TMP            pasta temporária (padrão: a do sistema)
 *   PG_BIN                pasta das ferramentas do PostgreSQL, se não estiverem no PATH
 *   ALERTA_WEBHOOK_URL    endereço que recebe os alertas (Slack, Google Chat, Discord…)
 *   BACKUP_OPERADOR       nome de quem rodou (vai para o registro de operações)
 */
import { tmpdir } from "node:os";

export const MOTIVOS = ["diario", "pre-migracao", "pre-atualizacao", "pre-operacao-destrutiva", "manual"] as const;
export type Motivo = (typeof MOTIVOS)[number];

export type ConfigDestino =
  | { tipo: "local"; pasta: string }
  | {
      tipo: "s3";
      endpoint: string;
      bucket: string;
      regiao: string;
      chave: string;
      segredo: string;
      estilo: "caminho" | "virtual";
      prefixo: string;
    };

export interface ConfigBackup {
  origemUrl: string | null;
  protegidas: string[];
  destinatarios: string[];
  identidade: string | null;
  destino: ConfigDestino;
  nome: string;
  minLivreMb: number;
  quedaSuspeita: number;
  pastaTemp: string;
  pgBin: string | null;
  webhook: string | null;
  operador: string;
}

type Env = Record<string, string | undefined>;

const AGE_PUBLICA = /^age1[0-9a-z]{58}$/;

function texto(env: Env, k: string): string | null {
  const v = env[k]?.trim();
  return v ? v : null;
}

export function lerMotivo(v: string | undefined): Motivo {
  const m = (v ?? "diario").trim() as Motivo;
  if (!MOTIVOS.includes(m)) throw new Error(`Motivo inválido: "${v}". Use: ${MOTIVOS.join(", ")}.`);
  return m;
}

export function lerConfig(env: Env = process.env): ConfigBackup {
  const destinatarios = (texto(env, "BACKUP_AGE_RECIPIENTS") ?? "").split(/[\s,]+/).filter(Boolean);
  const invalidos = destinatarios.filter((d) => !AGE_PUBLICA.test(d));
  if (invalidos.length) throw new Error("BACKUP_AGE_RECIPIENTS tem chave pública age inválida (esperado age1…).");

  let destino: ConfigDestino;
  const bucket = texto(env, "BACKUP_S3_BUCKET");
  if (bucket) {
    const faltam = ["BACKUP_S3_ENDPOINT", "BACKUP_S3_ACCESS_KEY_ID", "BACKUP_S3_SECRET_ACCESS_KEY"].filter((k) => !texto(env, k));
    if (faltam.length) throw new Error(`Destino S3 incompleto. Faltam: ${faltam.join(", ")}.`);
    const endpoint = texto(env, "BACKUP_S3_ENDPOINT")!.replace(/\/+$/, "");
    if (!/^https:\/\//.test(endpoint) && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(endpoint)) {
      throw new Error("BACKUP_S3_ENDPOINT precisa usar https://.");
    }
    destino = {
      tipo: "s3",
      endpoint,
      bucket,
      regiao: texto(env, "BACKUP_S3_REGIAO") ?? "us-east-1",
      chave: texto(env, "BACKUP_S3_ACCESS_KEY_ID")!,
      segredo: texto(env, "BACKUP_S3_SECRET_ACCESS_KEY")!,
      estilo: texto(env, "BACKUP_S3_ESTILO") === "virtual" ? "virtual" : "caminho",
      prefixo: (texto(env, "BACKUP_S3_PREFIXO") ?? "").replace(/^\/+|\/+$/g, ""),
    };
  } else {
    const pasta = texto(env, "BACKUP_DESTINO");
    if (!pasta) throw new Error("Defina BACKUP_DESTINO (pasta) ou BACKUP_S3_BUCKET (armazenamento externo).");
    destino = { tipo: "local", pasta };
  }

  const num = (k: string, padrao: number) => {
    const v = texto(env, k);
    if (v === null) return padrao;
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || n < 0) throw new Error(`${k} precisa ser um número positivo.`);
    return n;
  };

  const nome = texto(env, "BACKUP_NOME") ?? "banco";
  if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(nome)) throw new Error("BACKUP_NOME: use só letras minúsculas, números e hífen.");

  const origemUrl = texto(env, "BACKUP_DATABASE_URL") ?? texto(env, "DATABASE_URL");
  const protegidas = [texto(env, "DATABASE_URL"), texto(env, "BACKUP_DATABASE_URL")].filter((v): v is string => !!v);

  return {
    origemUrl,
    protegidas,
    destinatarios,
    identidade: texto(env, "BACKUP_AGE_IDENTITY"),
    destino,
    nome,
    minLivreMb: num("BACKUP_MIN_LIVRE_MB", 1024),
    quedaSuspeita: Math.min(1, num("BACKUP_QUEDA_SUSPEITA", 0.2)),
    pastaTemp: texto(env, "BACKUP_TMP") ?? tmpdir(),
    pgBin: texto(env, "PG_BIN"),
    webhook: texto(env, "ALERTA_WEBHOOK_URL"),
    operador: texto(env, "BACKUP_OPERADOR") ?? env.USER ?? "desconhecido",
  };
}

/** Lê "--chave valor" e "--chave=valor" dos argumentos; o que vier depois de "--" fica em `resto`. */
export function lerArgs(argv: string[]): { opcoes: Record<string, string | true>; resto: string[] } {
  const opcoes: Record<string, string | true> = {};
  const sep = argv.indexOf("--");
  const antes = sep >= 0 ? argv.slice(0, sep) : argv;
  const resto = sep >= 0 ? argv.slice(sep + 1) : [];
  for (let i = 0; i < antes.length; i++) {
    const a = antes[i];
    if (!a.startsWith("--")) throw new Error(`Argumento inesperado: ${a}`);
    const [k, v] = a.slice(2).split(/=(.*)/s, 2);
    if (v !== undefined) opcoes[k] = v;
    else if (antes[i + 1] !== undefined && !antes[i + 1].startsWith("--")) opcoes[k] = antes[++i];
    else opcoes[k] = true;
  }
  return { opcoes, resto };
}
