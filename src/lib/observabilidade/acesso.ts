import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Acesso ao painel técnico (/admin/saude) e às rotas /api/saude/* que mostram detalhes internos.
 *
 * Uma única senha longa, em PAINEL_TECNICO_TOKEN (variável de ambiente no Render e segredo no GitHub).
 * Sem ela — ou com menos de 32 caracteres — o painel fica desligado e tudo responde 404, como antes.
 *
 * - Painel no navegador: autenticação HTTP Basic (usuário qualquer, senha = o token), só por HTTPS.
 * - Rotas /api/saude/*: cabeçalho "Authorization: Bearer <token>". Nunca aceitam Basic: o navegador
 *   reenviaria a senha sozinho e abriria espaço para um site de fora mandar pedidos em nome de quem
 *   está logado (CSRF).
 * - A comparação leva sempre o mesmo tempo (resumo SHA-256 + timingSafeEqual), para a senha não poder
 *   ser descoberta medindo o tempo de resposta. Tentativas erradas viram "painel_acesso_negado" no log
 *   e contam para o limite de tentativas do proxy.
 */

export const TAMANHO_MINIMO_TOKEN = 32;

export type Acesso = "desligado" | "sem-credencial" | "negado" | "liberado";

function tokenConfigurado(): string | null {
  const t = process.env.PAINEL_TECNICO_TOKEN ?? "";
  return t.length >= TAMANHO_MINIMO_TOKEN ? t : null;
}

export function painelLigado(): boolean {
  return tokenConfigurado() !== null;
}

function resumo(s: string): Buffer {
  return createHash("sha256").update(s, "utf8").digest();
}

export function conferirToken(recebido: string | null | undefined): boolean {
  const certo = tokenConfigurado();
  if (!certo || !recebido) return false;
  return timingSafeEqual(resumo(recebido), resumo(certo));
}

/** Senha de "Authorization: Basic base64(usuario:senha)", ou null. */
export function senhaBasic(cabecalho: string | null): string | null {
  const m = /^Basic\s+([A-Za-z0-9+/=]{1,1024})$/i.exec(cabecalho?.trim() ?? "");
  if (!m) return null;
  try {
    const texto = Buffer.from(m[1], "base64").toString("utf8");
    const i = texto.indexOf(":");
    return i >= 0 ? texto.slice(i + 1) : null;
  } catch {
    return null;
  }
}

/** Token de "Authorization: Bearer <token>", ou null. */
export function tokenBearer(cabecalho: string | null): string | null {
  const m = /^Bearer\s+(\S{1,1024})$/i.exec(cabecalho?.trim() ?? "");
  return m ? m[1] : null;
}

export function acessoBasic(cabecalho: string | null): Acesso {
  if (!painelLigado()) return "desligado";
  const senha = senhaBasic(cabecalho);
  if (senha === null) return "sem-credencial";
  return conferirToken(senha) ? "liberado" : "negado";
}

export function acessoBearer(cabecalho: string | null): Acesso {
  if (!painelLigado()) return "desligado";
  const token = tokenBearer(cabecalho);
  if (token === null) return "sem-credencial";
  return conferirToken(token) ? "liberado" : "negado";
}

export const DESAFIO_BASIC = 'Basic realm="DT Log - painel tecnico", charset="UTF-8"';
