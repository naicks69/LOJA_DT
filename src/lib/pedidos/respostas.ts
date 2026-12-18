import type { Falha } from "./montar.ts";

/** Resposta JSON da conta e dos pedidos: nunca guardada em cache (tem preço e dados da loja). */
export const SEM_CACHE = { "cache-control": "private, no-store", vary: "cookie" } as const;

export function respostaJson(corpo: unknown, status = 200): Response {
  return Response.json(corpo, { status, headers: SEM_CACHE });
}

const STATUS_DA_FALHA: Record<string, number> = {
  CNPJ_FALTANDO: 403,
  MINIMO: 422,
  PECA_INDISPONIVEL: 409,
  SEM_PRECO: 409,
  PECA_DESCONHECIDA: 409,
  PRECOS_FORA: 503,
  NAO_ENCONTRADO: 404,
  CAMINHO: 409,
};

/** A recusa vira resposta com o código e a mensagem para a tela (e, no mínimo, a contagem de peças). */
export function respostaDaFalha(f: Falha): Response {
  return respostaJson({ erro: f.mensagem, codigo: f.codigo, ...(f.minimo ? { minimo: f.minimo } : {}) }, STATUS_DA_FALHA[f.codigo] ?? 400);
}
