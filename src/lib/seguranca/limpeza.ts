/**
 * Limpeza de textos antes de qualquer registro: tira caracteres de controle, e-mails, CPF, números longos
 * (cartão), tokens "Bearer" e valores de "senha=", "token=" e afins, e corta o tamanho. Sem dependências do servidor: roda também no navegador,
 * antes de um relato de erro sair do aparelho (src/lib/monitoramento).
 */

const CHAVE_SENSIVEL = /senha|password|passwd|pwd|token|secret|segredo|authorization|autorizacao|cookie|sessao|session|cpf|cnpj|cartao|card|cvv|cvc|iban|e-?mail|telefone|phone|^ip$/i;

const PADROES: [RegExp, string][] = [
  [/bearer\s+[\w.~+/=-]+/gi, "[omitido]"],
  // "senha=...", "password: ...", "?token=...", "\"api_key\":\"...\"" dentro de mensagens de erro.
  [/\b(senha|password|passwd|pwd|token|access_token|refresh_token|secret|segredo|api[_-]?key|cvv|cvc)(["']?\s*[=:]\s*["']?)[^\s"'&,;}]+/gi, "$1$2[omitido]"],
  [/[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g, "[e-mail]"],
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[cpf]"],
  [/\b(?:\d[ -]?){13,19}\b/g, "[numero]"],
];

const MAX_TEXTO = 200;

export function limparTexto(s: string): string {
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

