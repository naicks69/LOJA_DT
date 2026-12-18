import type { Pool } from "pg";
import { ehAdmin, emailLiberado } from "./acesso-teste.ts";
import { obterAuth } from "./auth.ts";

/**
 * Quem está comprando: a loja da sessão (só no servidor). Na fase de testes, só vale a sessão de quem
 * continua na lista de e-mails liberados (CONTA_TESTE_EMAILS ou CONTA_ADMIN_EMAILS).
 */
export interface LojaLogada {
  id: string;
  nome: string;
  email: string;
  loja: string;
  cnpj: string | null;
  admin: boolean;
}

type UsuarioDaSessao = { id: string; name: string; email: string; loja?: string | null; cnpj?: string | null };

export type LeituraDaLoja = { estado: "sem-banco" } | { estado: "visitante" } | { estado: "falhou" } | { estado: "logado"; loja: LojaLogada; pool: Pool };

export async function lerLojaDaSessao(cabecalhos: Headers): Promise<LeituraDaLoja> {
  const auth = obterAuth();
  if (!auth) return { estado: "sem-banco" };
  try {
    const s = (await auth.api.getSession({ headers: cabecalhos })) as { user: UsuarioDaSessao } | null;
    if (!s || !emailLiberado(s.user.email)) return { estado: "visitante" };
    const u = s.user;
    return {
      estado: "logado",
      pool: auth.options.database as Pool,
      loja: { id: u.id, nome: u.name, email: u.email, loja: u.loja || u.name, cnpj: u.cnpj || null, admin: ehAdmin(u.email) },
    };
  } catch {
    return { estado: "falhou" };
  }
}
