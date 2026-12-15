import { relatar as relatarPadrao, type NovoEvento } from "../monitoramento/cliente.ts";

/**
 * Cliente de rede único do site, para as APIs que vierem com a integração (catálogo, estoque, frete,
 * conta, pagamento). Regras:
 *
 * - NUNCA lança erro e nunca finge sucesso: devolve { ok: true, dados } ou { ok: false, falha }, e quem
 *   chama é obrigado a tratar os dois casos (o TypeScript não deixa ler `dados` sem conferir `ok`).
 * - Tempo limite em toda chamada (padrão 12 s). Sem internet, nem tenta: devolve "offline" na hora.
 * - Nova tentativa automática só em leitura (GET/HEAD), que pode repetir sem efeito colateral, e só para
 *   falhas passageiras (rede, tempo esgotado, 5xx, 429). Envio (POST/PUT/PATCH/DELETE) roda uma vez só:
 *   repetir sozinho poderia, por exemplo, criar um pedido duplicado.
 * - Chamadas iguais ao mesmo tempo viram uma só: leituras pela URL; envios quando recebem `chave`.
 * - Resposta que não é JSON, JSON quebrado ou formato diferente do esperado (`validar`) = falha
 *   "resposta_invalida" — nunca chega à tela como se fosse dado certo.
 * - 401/403 = "autenticacao"; 429 = "limite" (respeita Retry-After).
 * - Toda falha final e toda resposta lenta (> 3 s) vira um relato do monitoramento, só com o caminho
 *   (sem consulta), o status e o tempo — nunca o corpo enviado ou recebido.
 */

export type TipoFalha = "offline" | "timeout" | "rede" | "http" | "autenticacao" | "limite" | "resposta_invalida" | "cancelada";

export interface Falha {
  tipo: TipoFalha;
  status?: number;
  /** Faz sentido oferecer "Tentar novamente". */
  tentarDeNovo: boolean;
  /** Tempo sugerido pelo servidor antes de tentar de novo (Retry-After), em ms. */
  esperarMs?: number;
}

export type Resultado<T> = { ok: true; dados: T; status: number } | { ok: false; falha: Falha };

export type Metodo = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface OpcoesRequisicao<T> {
  metodo?: Metodo;
  /** Corpo enviado como JSON. */
  corpo?: unknown;
  cabecalhos?: Record<string, string>;
  timeoutMs?: number;
  /** Total de tentativas em leituras (padrão 3). Envios sempre 1. */
  tentativas?: number;
  /** Confere o formato da resposta. Sem ele, qualquer JSON é aceito. */
  validar?: (dados: unknown) => dados is T;
  /** Resposta sem corpo esperada (ex.: 204). */
  semCorpo?: boolean;
  /** Agrupa chamadas iguais em andamento (envios só são agrupados com chave). */
  chave?: string;
  sinal?: AbortSignal;
  /** Para testes. */
  fetchFn?: typeof fetch;
  esperar?: (ms: number) => Promise<void>;
  relator?: (e: NovoEvento) => void;
  online?: () => boolean;
  agora?: () => number;
}

export const TIMEOUT_PADRAO_MS = 12_000;
export const LENTA_MS = 3_000;
const ESPERA_MAX_MS = 10_000;

const emAndamento = new Map<string, Promise<Resultado<unknown>>>();

const esperarPadrao = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const onlinePadrao = () => typeof navigator === "undefined" || navigator.onLine !== false;

/** Retry-After em segundos ou data HTTP → ms (limitado). */
export function lerRetryAfter(valor: string | null, agora = Date.now()): number | undefined {
  if (!valor) return undefined;
  const s = Number(valor);
  if (Number.isFinite(s) && s >= 0) return Math.min(s * 1000, 60_000);
  const data = Date.parse(valor);
  return Number.isFinite(data) ? Math.min(Math.max(0, data - agora), 60_000) : undefined;
}

function falhaDeStatus(status: number, retryAfter: string | null, agora: number): Falha {
  if (status === 401 || status === 403) return { tipo: "autenticacao", status, tentarDeNovo: false };
  if (status === 429) return { tipo: "limite", status, tentarDeNovo: true, esperarMs: lerRetryAfter(retryAfter, agora) };
  return { tipo: "http", status, tentarDeNovo: status >= 500 || status === 408 };
}

function caminhoDe(url: string): string {
  try {
    return new URL(url, "http://local.invalid").pathname;
  } catch {
    return url.split(/[?#]/)[0];
  }
}

async function umaVez<T>(url: string, o: OpcoesRequisicao<T>, metodo: Metodo): Promise<Resultado<T>> {
  const fetchFn = o.fetchFn ?? fetch;
  const agora = o.agora ?? Date.now;
  if (o.sinal?.aborted) return { ok: false, falha: { tipo: "cancelada", tentarDeNovo: false } };
  if (!(o.online ?? onlinePadrao)()) return { ok: false, falha: { tipo: "offline", tentarDeNovo: true } };

  const controle = new AbortController();
  let estourou = false;
  const relogio = setTimeout(() => {
    estourou = true;
    controle.abort();
  }, o.timeoutMs ?? TIMEOUT_PADRAO_MS);
  const repassar = () => controle.abort();
  o.sinal?.addEventListener("abort", repassar, { once: true });

  try {
    const cabecalhos: Record<string, string> = { accept: "application/json", ...o.cabecalhos };
    let body: string | undefined;
    if (o.corpo !== undefined) {
      body = JSON.stringify(o.corpo);
      cabecalhos["content-type"] = "application/json";
    }
    let res: Response;
    try {
      res = await fetchFn(url, { method: metodo, headers: cabecalhos, body, signal: controle.signal, credentials: "same-origin" });
    } catch {
      if (estourou) return { ok: false, falha: { tipo: "timeout", tentarDeNovo: true } };
      if (o.sinal?.aborted) return { ok: false, falha: { tipo: "cancelada", tentarDeNovo: false } };
      return { ok: false, falha: { tipo: (o.online ?? onlinePadrao)() ? "rede" : "offline", tentarDeNovo: true } };
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return { ok: false, falha: falhaDeStatus(res.status, res.headers.get("retry-after"), agora()) };
    }
    if (o.semCorpo || metodo === "HEAD" || res.status === 204) {
      if (!o.semCorpo && o.validar) return { ok: false, falha: { tipo: "resposta_invalida", status: res.status, tentarDeNovo: true } };
      return { ok: true, dados: undefined as T, status: res.status };
    }
    const tipo = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (tipo !== "application/json" && !tipo.endsWith("+json")) {
      await res.body?.cancel().catch(() => {});
      return { ok: false, falha: { tipo: "resposta_invalida", status: res.status, tentarDeNovo: true } };
    }
    let dados: unknown;
    try {
      dados = await res.json();
    } catch {
      if (estourou) return { ok: false, falha: { tipo: "timeout", tentarDeNovo: true } };
      return { ok: false, falha: { tipo: "resposta_invalida", status: res.status, tentarDeNovo: true } };
    }
    if (o.validar && !o.validar(dados)) return { ok: false, falha: { tipo: "resposta_invalida", status: res.status, tentarDeNovo: true } };
    return { ok: true, dados: dados as T, status: res.status };
  } finally {
    clearTimeout(relogio);
    o.sinal?.removeEventListener("abort", repassar);
  }
}

async function executar<T>(url: string, o: OpcoesRequisicao<T>): Promise<Resultado<T>> {
  const metodo = o.metodo ?? "GET";
  const leitura = metodo === "GET" || metodo === "HEAD";
  const total = leitura ? Math.max(1, Math.min(o.tentativas ?? 3, 5)) : 1;
  const esperar = o.esperar ?? esperarPadrao;
  const agora = o.agora ?? Date.now;
  const inicio = agora();
  let r: Resultado<T> = { ok: false, falha: { tipo: "rede", tentarDeNovo: true } };
  for (let i = 0; i < total; i++) {
    r = await umaVez(url, o, metodo);
    if (r.ok || !r.falha.tentarDeNovo || r.falha.tipo === "offline" || i === total - 1) break;
    const pausa = r.falha.esperarMs ?? Math.min(400 * 2 ** i + Math.floor(Math.random() * 200), 5_000);
    if (pausa > ESPERA_MAX_MS) break;
    await esperar(pausa);
  }
  const duracaoMs = agora() - inicio;
  const relator = o.relator ?? relatarPadrao;
  const alvo = caminhoDe(url);
  if (!r.ok && r.falha.tipo !== "cancelada") {
    relator({
      tipo: r.falha.tipo === "autenticacao" ? "autenticacao_falha" : "api_falha",
      detalhe: r.falha.tipo,
      alvo,
      status: r.falha.status,
      metodo,
      duracaoMs,
    });
  } else if (r.ok && duracaoMs > LENTA_MS) {
    relator({ tipo: "lentidao", detalhe: "api", alvo, metodo, duracaoMs });
  }
  return r;
}

/** Faz a chamada com tempo limite, novas tentativas seguras, agrupamento e conferência da resposta. */
export function requisitar<T = unknown>(url: string, o: OpcoesRequisicao<T> = {}): Promise<Resultado<T>> {
  const metodo = o.metodo ?? "GET";
  const chave = o.chave ?? (metodo === "GET" || metodo === "HEAD" ? `${metodo} ${url}` : undefined);
  if (!chave) return executar(url, o);
  const existente = emAndamento.get(chave);
  if (existente) return existente as Promise<Resultado<T>>;
  const p = executar(url, o).finally(() => emAndamento.delete(chave));
  emAndamento.set(chave, p as Promise<Resultado<unknown>>);
  return p;
}

/** Texto para a pessoa, em português, sem detalhes técnicos. */
export function mensagemDaFalha(f: Falha): string {
  switch (f.tipo) {
    case "offline":
      return "Sem conexão com a internet. Confira a rede e tente de novo.";
    case "timeout":
      return "O serviço demorou demais para responder. Tente de novo em instantes.";
    case "rede":
      return "Não foi possível falar com o serviço agora. Tente de novo em instantes.";
    case "autenticacao":
      return f.status === 403 ? "Você não tem acesso a esta área." : "Seu acesso expirou. Entre de novo para continuar.";
    case "limite":
      return "Muitas tentativas seguidas. Aguarde um pouco e tente de novo.";
    case "resposta_invalida":
      return "O serviço respondeu de um jeito inesperado. Tente de novo; se continuar, fale com o atendimento.";
    case "cancelada":
      return "Pedido cancelado.";
    case "http":
      return f.status && f.status >= 500
        ? "O serviço está instável no momento. Tente de novo em instantes."
        : "Não foi possível concluir o pedido. Confira os dados e tente de novo.";
  }
}
