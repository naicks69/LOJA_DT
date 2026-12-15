import { createHmac, randomBytes } from "node:crypto";
import { limparTexto, sanitizar } from "./limpeza.ts";
import { base, nivelDeSeguranca } from "../observabilidade/log.ts";
import { contar } from "../observabilidade/indicadores.ts";

/**
 * Registro de eventos de segurança (limite excedido, origem recusada, acesso administrativo bloqueado,
 * entrada inválida, violação da CSP). Cada evento é uma linha JSON com "evento":"seguranca" na saída do
 * servidor — no Render, aparece em Logs e pode ser filtrado por esse texto.
 *
 * Nunca entram no registro: senhas, tokens, cookies, cabeçalhos de autorização, CPF, números de cartão,
 * e-mails e o endereço IP em claro. O IP vira um resumo (HMAC) que serve só para ver se vários eventos
 * vieram do mesmo lugar. O segredo do resumo é SEGURANCA_SAL; sem ele, é sorteado a cada início do
 * servidor (os resumos deixam de bater entre reinícios — o que também é bom para a privacidade).
 */

export type TipoEvento =
  | "limite_excedido"
  | "origem_recusada"
  | "admin_bloqueado"
  | "entrada_invalida"
  | "csp_violacao"
  /** Senha errada no painel técnico (/admin/saude) ou nas rotas /api/saude com token. */
  | "painel_acesso_negado";

/** A limpeza (e-mails, CPF, cartões, tokens) fica em limpeza.ts, que também roda no navegador. */
export { sanitizar } from "./limpeza.ts";

let sal: string | Buffer | null = null;
function segredo(): string | Buffer {
  if (!sal) sal = process.env.SEGURANCA_SAL && process.env.SEGURANCA_SAL.length >= 16 ? process.env.SEGURANCA_SAL : randomBytes(32);
  return sal;
}

/** Resumo do IP (16 caracteres hexadecimais) — não dá para voltar ao endereço sem o segredo. */
export function resumoIp(ip: string | null): string | null {
  if (!ip) return null;
  return createHmac("sha256", segredo()).update(ip).digest("hex").slice(0, 16);
}

export interface Contexto {
  /** Endereço já normalizado — só o resumo vai para o registro. */
  ip?: string | null;
  /** Nome do cabeçalho de onde veio o IP. */
  fonteIp?: string | null;
  metodo?: string;
  /** Só o caminho: o texto depois de "?" pode ter dados pessoais e nunca é registrado. */
  caminho?: string;
  [extra: string]: unknown;
}

type Saida = (linha: string) => void;
let saida: Saida = (linha) => console.warn(linha);

/** Para testes: troca o destino das linhas e devolve uma função que restaura o padrão. */
export function definirSaida(nova: Saida): () => void {
  const anterior = saida;
  saida = nova;
  return () => {
    saida = anterior;
  };
}

export function registrarEvento(tipo: TipoEvento, ctx: Contexto = {}): void {
  const { ip, fonteIp, caminho, ...resto } = ctx;
  const rota = caminho !== undefined ? limparTexto(caminho.split("?")[0]) : undefined;
  contar({ categoria: "seguranca", tipo, detalhe: typeof resto.politica === "string" ? resto.politica : undefined, rota });
  const linha = {
    ...base("seguranca", nivelDeSeguranca(tipo)),
    tipo,
    ...(rota !== undefined ? { caminho: rota } : {}),
    ...(ip !== undefined ? { cliente: resumoIp(ip) } : {}),
    ...(fonteIp !== undefined ? { fonteIp } : {}),
    ...(sanitizar(resto) as Record<string, unknown>),
  };
  try {
    saida(JSON.stringify(linha));
  } catch {
    /* registrar nunca pode derrubar a resposta */
  }
}
