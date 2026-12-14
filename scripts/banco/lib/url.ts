/**
 * Endereços de banco (postgres:// ou postgresql://) sem nunca mostrar a senha.
 *
 * - `conexao()` separa a senha do endereço: as ferramentas do PostgreSQL recebem a senha pela
 *   variável PGPASSWORD, e não pela linha de comando (que outros usuários da máquina podem ver).
 * - `mesmoBanco()` é a trava que impede restaurar por cima do banco de origem.
 */

export interface AlvoBanco {
  host: string;
  porta: number;
  banco: string;
  usuario: string;
}

const LOCAIS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", ""]);

export function lerUrl(url: string): AlvoBanco {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new Error("Endereço de banco inválido (esperado postgresql://usuario:senha@host:porta/banco).");
  }
  if (u.protocol !== "postgres:" && u.protocol !== "postgresql:") {
    throw new Error("Endereço de banco inválido: precisa começar com postgresql:// ou postgres://.");
  }
  const host = (u.hostname || u.searchParams.get("host") || "").toLowerCase();
  const porta = Number(u.port || u.searchParams.get("port") || 5432);
  const banco = decodeURIComponent(u.pathname.replace(/^\//, "")) || decodeURIComponent(u.username);
  if (!banco) throw new Error("Endereço de banco sem o nome do banco.");
  return { host, porta, banco, usuario: decodeURIComponent(u.username) };
}

/** "usuario@host:porta/banco", para mensagens e registros (sem senha). */
export function descrever(url: string): string {
  try {
    const a = lerUrl(url);
    return `${a.usuario || "?"}@${a.host || "local"}:${a.porta}/${a.banco}`;
  } catch {
    return "(endereço inválido)";
  }
}

function hostNormal(h: string): string {
  return LOCAIS.has(h) || h.startsWith("/") ? "local" : h.replace(/\.$/, "");
}

/**
 * Mesmo servidor e mesmo banco? Na dúvida responde "sim" (é uma trava de segurança):
 * localhost, 127.0.0.1 e ::1 contam como o mesmo servidor.
 */
export function mesmoBanco(a: string, b: string): boolean {
  const x = lerUrl(a);
  const y = lerUrl(b);
  return hostNormal(x.host) === hostNormal(y.host) && x.porta === y.porta && x.banco === y.banco;
}

/** Endereço sem a senha + a senha à parte (para PGPASSWORD). */
export function conexao(url: string): { url: string; senha: string | null } {
  const u = new URL(url);
  const senha = u.password ? decodeURIComponent(u.password) : null;
  u.password = "";
  return { url: u.toString(), senha };
}

/** Troca senhas em endereços dentro de um texto qualquer por ***. */
export function mascarar(texto: string): string {
  return texto.replace(/(\b[a-z][a-z0-9+.-]*:\/\/[^:/@\s]*:)[^@\s]+@/gi, "$1***@");
}
