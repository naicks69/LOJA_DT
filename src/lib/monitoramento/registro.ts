import type { EventoMonitoramento } from "./eventos.ts";
import { base, nivelDoRelato } from "../observabilidade/log.ts";
import { contar } from "../observabilidade/indicadores.ts";
import { sanitizar } from "../seguranca/limpeza.ts";

/**
 * Registro dos relatos de falha no servidor: uma linha JSON com "evento":"monitoramento" por relato —
 * no Render, em Logs, filtrando por esse texto. O mesmo relato repetido (mesmo tipo, página e mensagem)
 * vira uma linha a cada minuto, com a contagem das repetições no intervalo; assim um erro que atinge
 * muitos visitantes não inunda os registros, mas o volume continua visível.
 *
 * Não registra endereço IP nem resumo dele: para corrigir falhas, isso não é necessário.
 */

type Saida = (linha: string) => void;
let saida: Saida = (linha) => console.warn(linha);

/** Para testes: troca o destino das linhas e devolve uma função que restaura o padrão. */
export function definirSaidaMonitoramento(nova: Saida): () => void {
  const anterior = saida;
  saida = nova;
  return () => {
    saida = anterior;
  };
}

const JANELA_MS = 60_000;
const MAX_CHAVES = 500;
const recentes = new Map<string, { desde: number; repetidos: number }>();

function chaveDe(e: EventoMonitoramento): string {
  return [e.tipo, e.detalhe, e.nome, e.mensagem, e.alvo, e.rota, e.status, e.classificacao].join("|");
}

/** Grava o relato (já conferido por conferirEvento). Devolve se virou linha agora. */
export function registrarFalha(e: EventoMonitoramento, agora = Date.now()): boolean {
  // Conta toda ocorrência (também as repetidas, que não viram linha): é o que move os alertas.
  contar(
    // Medição de velocidade "ruim" ganha ":ruim" no subtipo, para o alerta de lentidão separar do "precisa melhorar".
    { categoria: "monitoramento", tipo: e.tipo, detalhe: e.tipo === "lentidao" && e.classificacao === "ruim" ? `${e.detalhe}:ruim` : e.detalhe, rota: e.rota, onde: e.local ?? e.alvo ?? e.digest, versao: e.versao, aparelho: e.aparelho },
    agora,
  );
  const chave = chaveDe(e);
  const antes = recentes.get(chave);
  if (antes && agora - antes.desde < JANELA_MS) {
    antes.repetidos++;
    return false;
  }
  recentes.delete(chave);
  recentes.set(chave, { desde: agora, repetidos: 0 });
  while (recentes.size > MAX_CHAVES) recentes.delete(recentes.keys().next().value!);
  const linha = {
    ...base("monitoramento", nivelDoRelato(e.tipo, e.detalhe), agora),
    // Já veio conferido; a limpeza de novo é a segunda trava (relato montado dentro do servidor).
    ...(sanitizar(e) as EventoMonitoramento),
    ...(antes?.repetidos ? { repetidosNoMinutoAnterior: antes.repetidos } : {}),
  };
  try {
    saida(JSON.stringify(linha));
  } catch {
    /* registrar nunca pode derrubar a resposta */
  }
  return true;
}

/** Para testes: esquece as repetições. */
export function limparRepeticoes(): void {
  recentes.clear();
}
