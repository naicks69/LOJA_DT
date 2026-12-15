import { createHmac, randomBytes } from "node:crypto";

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
  | "csp_violacao";

const CHAVE_SENSIVEL = /senha|password|passwd|pwd|token|secret|segredo|authorization|autorizacao|cookie|sessao|session|cpf|cnpj|cartao|card|cvv|cvc|iban|e-?mail|telefone|phone|^ip$/i;

const PADROES: [RegExp, string][] = [
  [/bearer\s+[\w.~+/=-]+/gi, "[omitido]"],
  [/[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g, "[e-mail]"],
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[cpf]"],
  [/\b(?:\d[ -]?){13,19}\b/g, "[numero]"],
];

const MAX_TEXTO = 200;

function limparTexto(s: string): string {
  let t = s.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ");
  for (const [re, troca] of PADROES) t = t.replace(re, troca);
  return t.length > MAX_TEXTO ? `${t.slice(0, MAX_TEXTO)}…` : t;
}

/** Copia o valor tirando o que é sensível. Profundidade e tamanho limitados. */
export function sanitizar(valor: unknown, profundidade = 0): unknown {
  if (valor === null || typeof valor === "boolean") return valor;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor === "string") return limparTexto(valor);
  if (profundidade >= 4) return "[...]";
  if (Array.isArray(valor)) return valor.slice(0, 20).map((v) => sanitizar(v, profundidade + 1));
  if (typeof valor === "object") {
    const saida: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(valor as Record<string, unknown>).slice(0, 30)) {
      const chave = limparTexto(k).slice(0, 60);
      saida[chave] = CHAVE_SENSIVEL.test(k) ? "[omitido]" : sanitizar(v, profundidade + 1);
    }
    return saida;
  }
  return undefined;
}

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
  const linha = {
    evento: "seguranca",
    tipo,
    em: new Date().toISOString(),
    ...(caminho !== undefined ? { caminho: limparTexto(caminho.split("?")[0]) } : {}),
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
