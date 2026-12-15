import { limparTexto } from "../seguranca/limpeza.ts";
import { MAX_EVENTOS_POR_LOTE, aparelhoPelaLargura, conferirEvento, limparCaminho, type EventoMonitoramento } from "./eventos.ts";

/**
 * Envio dos relatos de falha a partir do navegador (só para o próprio site: /api/monitoramento).
 *
 * - Nada vai para ferramentas externas. Para ligar uma, o caminho é o "Log Stream" do Render, depois de
 *   conferir contrato e Política de Privacidade (docs/ESTABILIDADE.md).
 * - Cada relato passa pela mesma conferência do servidor (conferirEvento) antes de sair do aparelho.
 * - Limites: no máximo 20 relatos por página aberta e nenhum repetido; os relatos esperam um instante e
 *   saem juntos (até 10 por envio) — ou na hora em que a pessoa sai da página.
 * - Falha ao enviar um relato nunca vira outro relato nem aparece para a pessoa.
 */

export const ENDPOINT = "/api/monitoramento";
export const MAX_POR_PAGINA = 20;
const ESPERA_MS = 2000;

export type NovoEvento = Omit<EventoMonitoramento, "rota" | "conexao" | "aparelho" | "versao"> & { rota?: string };

export interface OpcoesMonitor {
  enviar: (corpo: string) => void;
  agendar?: (fn: () => void, ms: number) => unknown;
  /** Contexto do momento: página atual, conexão e largura da tela. */
  contexto?: () => { rota: string; conexao?: "online" | "offline"; largura?: number };
  versao?: string;
  /** Sem conexão: os relatos esperam na fila e saem quando a internet voltar (descarregar de novo). */
  podeEnviar?: () => boolean;
}

export interface Monitor {
  relatar: (e: NovoEvento) => boolean;
  descarregar: () => void;
  /** Quantos relatos já foram aceitos nesta página (para testes e diagnóstico). */
  total: () => number;
}

export function criarMonitor(o: OpcoesMonitor): Monitor {
  const fila: EventoMonitoramento[] = [];
  const vistos = new Set<string>();
  let aceitos = 0;
  let agendado = false;
  const agendar = o.agendar ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));

  const descarregar = () => {
    agendado = false;
    if (o.podeEnviar && !o.podeEnviar()) return;
    while (fila.length) {
      const lote = fila.splice(0, MAX_EVENTOS_POR_LOTE);
      try {
        o.enviar(JSON.stringify({ eventos: lote }));
      } catch {
        /* sem rede ou navegador recusou: o relato se perde, a página continua */
      }
    }
  };

  const relatar = (novo: NovoEvento): boolean => {
    if (aceitos >= MAX_POR_PAGINA) return false;
    const ctx = o.contexto?.() ?? { rota: "desconhecida" };
    const bruto = {
      ...novo,
      rota: novo.rota ?? ctx.rota,
      conexao: ctx.conexao,
      aparelho: ctx.largura ? aparelhoPelaLargura(ctx.largura) : undefined,
      versao: o.versao,
    };
    const evento = conferirEvento(bruto);
    if (!evento) return false;
    const chave = [evento.tipo, evento.detalhe, evento.nome, evento.mensagem, evento.alvo, evento.rota, evento.status].join("|");
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    aceitos++;
    fila.push(evento);
    if (fila.length >= MAX_EVENTOS_POR_LOTE) descarregar();
    else if (!agendado) {
      agendado = true;
      agendar(descarregar, ESPERA_MS);
    }
    return true;
  };

  return { relatar, descarregar, total: () => aceitos };
}

/** Lugar do erro: só arquivos do próprio site, sem consulta; o resto vira "externo". */
export function localDoErro(arquivo: string | undefined, linha?: number, coluna?: number, origem?: string): string | undefined {
  if (!arquivo) return undefined;
  const caminho = limparCaminho(arquivo, origem);
  if (!caminho) return undefined;
  return caminho === "externo" ? "externo" : `${caminho}${linha ? `:${linha}` : ""}${coluna ? `:${coluna}` : ""}`;
}

/** Nome e mensagem de qualquer valor lançado, já limpos. */
export function descreverErro(erro: unknown): { nome?: string; mensagem?: string } {
  if (erro instanceof Error) return { nome: erro.name, mensagem: limparTexto(erro.message || "") };
  if (typeof erro === "string") return { nome: "string", mensagem: limparTexto(erro) };
  return { nome: erro === null ? "null" : typeof erro };
}

/** Erro de carregamento de um pedaço do site (comum logo depois de uma publicação nova). */
export function ehFalhaDeCarregamento(erro: unknown): boolean {
  const { nome, mensagem } = descreverErro(erro);
  return (
    nome === "ChunkLoadError" ||
    /Loading (CSS )?chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(mensagem ?? "")
  );
}

/* ───────────── Instância do navegador ───────────── */

let monitorDoNavegador: Monitor | null = null;

function enviarDoNavegador(corpo: string) {
  const blob = new Blob([corpo], { type: "application/json" });
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function" && navigator.sendBeacon(ENDPOINT, blob)) return;
  void fetch(ENDPOINT, { method: "POST", body: corpo, headers: { "content-type": "application/json" }, keepalive: true, credentials: "same-origin" }).catch(() => {});
}

/** Monitor da página atual (no servidor não faz nada e devolve `null`). */
export function monitor(): Monitor | null {
  if (typeof window === "undefined") return null;
  if (!monitorDoNavegador) {
    monitorDoNavegador = criarMonitor({
      enviar: enviarDoNavegador,
      versao: process.env.NEXT_PUBLIC_VERSAO,
      podeEnviar: () => navigator.onLine !== false,
      contexto: () => ({
        rota: window.location.pathname,
        conexao: navigator.onLine === false ? "offline" : "online",
        largura: window.innerWidth,
      }),
    });
    const sair = () => monitorDoNavegador?.descarregar();
    window.addEventListener("pagehide", sair);
    window.addEventListener("online", sair);
    document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && sair());
  }
  return monitorDoNavegador;
}

/** Atalho: relata uma falha (sem efeito no servidor). Nunca lança erro. */
export function relatar(e: NovoEvento): void {
  try {
    monitor()?.relatar(e);
  } catch {
    /* monitorar nunca pode quebrar a página */
  }
}
