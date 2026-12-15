import { limparTexto, sanitizar } from "../seguranca/limpeza.ts";

/**
 * Formato único dos logs do servidor (ver docs/OBSERVABILIDADE.md): uma linha JSON por acontecimento,
 * sempre com os mesmos campos de base, para filtrar no Render e para o roteiro de diagnóstico
 * (scripts/observabilidade/diagnosticar.ts):
 *
 *   evento   o que é: "monitoramento", "seguranca", "servidor", "alerta", "verificacao_externa"
 *   nivel    info | aviso | erro | critico
 *   em       quando (ISO 8601, UTC)
 *   servico  "site"
 *   versaoServidor  commit publicado (7 caracteres) — liga o log ao código exato
 *   tipo, detalhe, rota/caminho ...  o contexto técnico de cada evento
 *
 * O que nunca entra: senha, token, cookie, cabeçalho de autorização, dados de pagamento, e-mail, CPF,
 * telefone e IP em claro. Todo campo extra passa por `sanitizar` (src/lib/seguranca/limpeza.ts), que
 * troca por "[omitido]" qualquer campo com nome sensível e limpa e-mails, CPF, números longos e
 * "Bearer ..." de dentro dos textos.
 */

export type Nivel = "info" | "aviso" | "erro" | "critico";

export const VERSAO_SERVIDOR = (process.env.NEXT_PUBLIC_VERSAO || "local").slice(0, 12);

type Saida = (linha: string, nivel: Nivel) => void;

const saidaPadrao: Saida = (linha, nivel) => {
  if (nivel === "erro" || nivel === "critico") console.error(linha);
  else if (nivel === "aviso") console.warn(linha);
  else console.log(linha);
};

let saida: Saida = saidaPadrao;

/** Para testes: troca o destino das linhas e devolve uma função que restaura o padrão. */
export function definirSaidaLog(nova: Saida): () => void {
  const anterior = saida;
  saida = nova;
  return () => {
    saida = anterior;
  };
}

/** Campos de base de toda linha. */
export function base(evento: string, nivel: Nivel, agora = Date.now()) {
  return { evento, nivel, em: new Date(agora).toISOString(), servico: "site", versaoServidor: VERSAO_SERVIDOR };
}

/** Escreve uma linha. `campos` já limpos podem ir em `confiaveis` (não passam de novo pela limpeza). */
export function escreverLog(evento: string, nivel: Nivel, campos: Record<string, unknown> = {}, agora = Date.now(), confiaveis: Record<string, unknown> = {}): void {
  try {
    const linha = { ...base(evento, nivel, agora), ...confiaveis, ...(sanitizar(campos) as Record<string, unknown>) };
    saida(JSON.stringify(linha), nivel);
  } catch {
    /* registrar nunca pode derrubar a resposta */
  }
}

/** Gravidade de cada relato de falha do navegador/servidor. */
export function nivelDoRelato(tipo: string, detalhe?: string): Nivel {
  if (tipo === "erro_servidor" || tipo === "erro_frontend" || tipo === "erro_renderizacao") return "erro";
  if (tipo === "navegacao") return detalhe === "chunk" ? "aviso" : "info";
  return "aviso";
}

/** Gravidade dos eventos de segurança. */
export function nivelDeSeguranca(tipo: string): Nivel {
  return tipo === "entrada_invalida" ? "info" : "aviso";
}

/** Caminho sem consulta, limpo — para campos de rota. */
export function soCaminho(caminho: string): string {
  return limparTexto(caminho.split("?")[0].split("#")[0]).slice(0, 160);
}
