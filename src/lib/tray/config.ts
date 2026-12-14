/**
 * Configuração da API da Tray, lida das variáveis de ambiente do servidor.
 *
 * Sem as quatro variáveis a integração fica desligada e o site continua como está.
 * As chaves nunca vão para o navegador: os módulos de src/lib/tray só rodam no servidor
 * (rotas, páginas do servidor e scripts), nunca em componentes "use client".
 */

export const TRAY_ENV_VARS = ["TRAY_API_ADDRESS", "TRAY_CONSUMER_KEY", "TRAY_CONSUMER_SECRET", "TRAY_CODE"] as const;

export interface TrayConfig {
  /** Endereço da API da loja, sempre em https e terminando em /web_api. */
  apiAddress: string;
  consumerKey: string;
  consumerSecret: string;
  /** Código de autorização da loja (painel da Tray → Meus aplicativos → Acessar). */
  code: string;
}

type Env = Record<string, string | undefined>;

/** "www.loja.com.br" ou "https://www.loja.com.br/web_api/" → "https://www.loja.com.br/web_api". */
export function normalizeApiAddress(raw: string): string {
  let a = raw.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(a)) a = `https://${a}`;
  a = a.replace(/^http:\/\//i, "https://");
  if (!/\/web_api$/i.test(a)) a = `${a}/web_api`;
  return a;
}

/** Nomes das variáveis que ainda faltam (vazio = integração pode ligar). */
export function missingTrayVars(env: Env = process.env): string[] {
  return TRAY_ENV_VARS.filter((k) => !env[k]?.trim());
}

export function readTrayConfig(env: Env = process.env): TrayConfig | null {
  if (missingTrayVars(env).length) return null;
  return {
    apiAddress: normalizeApiAddress(env.TRAY_API_ADDRESS!),
    consumerKey: env.TRAY_CONSUMER_KEY!.trim(),
    consumerSecret: env.TRAY_CONSUMER_SECRET!.trim(),
    code: env.TRAY_CODE!.trim(),
  };
}
