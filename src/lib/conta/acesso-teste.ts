import { createHash, hkdfSync } from "node:crypto";

/**
 * Regras da fase de testes da conta (decisão de 2026-12-18): só entra quem está na lista
 * CONTA_TESTE_EMAILS (ou na de administradores, CONTA_ADMIN_EMAILS), variáveis do Render com os e-mails
 * separados por vírgula. Sem nenhuma das duas, o cadastro e o login ficam fechados. A lista não fica no código (é dado pessoal) nem aparece no site.
 */

const EMAIL = /^[^\s@,;]{1,64}@[^\s@,;]{1,190}\.[^\s@,;]{2,63}$/;

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** E-mails liberados para o teste. Ignora o que não parece e-mail. */
export function emailsDeTeste(valor: string | undefined = process.env.CONTA_TESTE_EMAILS): Set<string> {
  const lista = (valor ?? "")
    .split(/[,;\s]+/)
    .map(normalizarEmail)
    .filter((e) => EMAIL.test(e));
  return new Set(lista);
}

/**
 * Administradores da loja (pedido da DT Log, 2026-12-18): CONTA_ADMIN_EMAILS, outra variável do Render no
 * mesmo formato. O administrador entra mesmo fora da lista do teste, compra sem CNPJ e vê e muda os
 * pedidos de todas as lojas. A lista também não fica no código nem aparece no site.
 */
export function emailsDeAdmin(valor: string | undefined = process.env.CONTA_ADMIN_EMAILS): Set<string> {
  return emailsDeTeste(valor);
}

export function ehAdmin(email: unknown, lista: Set<string> = emailsDeAdmin()): boolean {
  return typeof email === "string" && lista.has(normalizarEmail(email));
}

/** Quem pode criar conta e entrar nesta fase: a lista do teste mais os administradores. */
export function emailsLiberados(): Set<string> {
  return new Set([...emailsDeTeste(), ...emailsDeAdmin()]);
}

export function emailLiberado(email: unknown, lista: Set<string> = emailsLiberados()): boolean {
  return typeof email === "string" && lista.has(normalizarEmail(email));
}

/**
 * Segredo que assina os cookies da sessão. Usa BETTER_AUTH_SECRET se existir; senão, deriva um do
 * DATABASE_URL (que já é segredo e tem a senha aleatória do banco), para a fase de testes não exigir
 * mais uma variável. Quem tem o DATABASE_URL já tem acesso total ao banco, então a derivação não abre
 * nada novo. Trocar a senha do banco desconecta todo mundo, o que é o esperado.
 */
export function segredoDaSessao(env: Record<string, string | undefined> = process.env): string | null {
  const proprio = env.BETTER_AUTH_SECRET?.trim();
  if (proprio && proprio.length >= 32) return proprio;
  const banco = env.DATABASE_URL?.trim();
  if (!banco) return null;
  return Buffer.from(hkdfSync("sha256", banco, "dt-log", "sessao-da-conta-v1", 32)).toString("base64url");
}

/** Chave curta e irreversível do e-mail, para limitar tentativas por conta sem guardar o e-mail. */
export function chaveDoEmail(email: string): string {
  return createHash("sha256").update(normalizarEmail(email)).digest("base64url").slice(0, 22);
}
