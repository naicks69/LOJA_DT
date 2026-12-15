import { limparTexto } from "../seguranca/limpeza.ts";

/**
 * Formato dos relatos de falha que o navegador manda para /api/monitoramento (ver docs/ESTABILIDADE.md).
 *
 * Só entram dados técnicos: o tipo da falha, a página (só o caminho, sem o que vem depois de "?" ou "#"),
 * uma mensagem curta já limpa, números (status, tempo) e o tipo de aparelho pela largura da tela.
 * Nunca entram: o que a pessoa digitou, nome, e-mail, CPF, endereço, cookies, identificadores do
 * navegador, endereço IP ou o texto da página. Este arquivo roda nos dois lados: o navegador limpa antes
 * de enviar e o servidor confere e limpa de novo antes de registrar.
 */

export const TIPOS = [
  /** Erro de JavaScript não tratado ou promessa rejeitada sem tratamento. */
  "erro_frontend",
  /** Uma parte da tela quebrou e foi trocada pelo aviso de erro (error boundary). */
  "erro_renderizacao",
  /** Imagem, vídeo, script ou estilo que não carregou. */
  "recurso_falhou",
  /** Chamada a uma API que falhou (rede, tempo esgotado, status de erro, resposta inválida). */
  "api_falha",
  /** Recusa de acesso (401/403) de uma API. */
  "autenticacao_falha",
  /** Carregamento lento: métricas da web (LCP, INP, CLS, TTFB, FCP) ruins, navegação ou API demorada. */
  "lentidao",
  /** Problema de navegação: página não encontrada, troca de página que falhou, navegação sem internet. */
  "navegacao",
  /** Erro no servidor ao montar uma página ou responder uma API (src/instrumentation.ts). Só o servidor grava. */
  "erro_servidor",
] as const;

export type TipoEvento = (typeof TIPOS)[number];

export const CLASSIFICACOES = ["bom", "precisa-melhorar", "ruim"] as const;
export const APARELHOS = ["celular", "tablet", "computador"] as const;
export const METODOS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"] as const;

export interface EventoMonitoramento {
  tipo: TipoEvento;
  /** Caminho da página onde aconteceu (sem consulta). */
  rota: string;
  /** Subtipo curto, ex.: "chunk", "imagem", "timeout", "404", "LCP". */
  detalhe?: string;
  /** Nome do erro (TypeError, ChunkLoadError...) ou da métrica. */
  nome?: string;
  /** Mensagem curta, já limpa de dados pessoais. */
  mensagem?: string;
  /** Arquivo:linha:coluna do próprio site onde o erro aconteceu (endereços externos viram "externo"). */
  local?: string;
  /** Caminho do recurso ou da API envolvida (sem consulta). */
  alvo?: string;
  status?: number;
  metodo?: (typeof METODOS)[number];
  duracaoMs?: number;
  valor?: number;
  classificacao?: (typeof CLASSIFICACOES)[number];
  /** Identificador do erro do servidor (Next.js), para achar a linha correspondente nos registros. */
  digest?: string;
  conexao?: "online" | "offline";
  aparelho?: (typeof APARELHOS)[number];
  /** Versão publicada do site (começo do commit), para ligar falhas a uma publicação. */
  versao?: string;
}

export const MAX_EVENTOS_POR_LOTE = 10;
export const MAX_BYTES_LOTE = 16 * 1024;

/**
 * Só o caminho de um endereço: tira consulta e fragmento (podem ter e-mail, busca digitada, códigos) e
 * qualquer coisa que pareça dado pessoal. Endereço de outro site vira "externo".
 */
export function limparCaminho(valor: unknown, origem?: string): string | undefined {
  if (typeof valor !== "string" || !valor) return undefined;
  let caminho = valor;
  try {
    const base = origem ?? "http://local.invalid";
    const u = new URL(valor, base);
    if (origem && u.origin !== new URL(origem).origin) return "externo";
    if (!origem && !valor.startsWith("/") && u.origin !== "http://local.invalid") return "externo";
    caminho = u.pathname;
  } catch {
    caminho = valor.split(/[?#]/)[0];
  }
  // Limpa parte por parte, para um e-mail no meio do caminho não apagar o caminho inteiro.
  return caminho.split("/").map(limparTexto).join("/").slice(0, 160);
}

const texto = (v: unknown, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const t = limparTexto(v).trim();
  return t ? t.slice(0, max) : undefined;
};

const numero = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 1000) / 1000 : undefined;

const deLista = <T extends string>(lista: readonly T[], v: unknown): T | undefined =>
  typeof v === "string" && (lista as readonly string[]).includes(v) ? (v as T) : undefined;

/**
 * Confere um evento vindo de fora: monta um objeto NOVO só com os campos conhecidos, cada um com tipo e
 * tamanho conferidos. Campo desconhecido nunca chega ao registro. Devolve `null` se o tipo não existe.
 */
export function conferirEvento(v: unknown): EventoMonitoramento | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const tipo = deLista(TIPOS, o.tipo);
  if (!tipo) return null;
  const e: EventoMonitoramento = { tipo, rota: limparCaminho(o.rota) ?? "desconhecida" };
  const campos: Partial<EventoMonitoramento> = {
    detalhe: texto(o.detalhe, 40),
    nome: texto(o.nome, 60),
    mensagem: texto(o.mensagem, 200),
    local: texto(o.local, 160),
    alvo: limparCaminho(o.alvo),
    status: numero(o.status, 0, 999),
    metodo: deLista(METODOS, o.metodo),
    duracaoMs: numero(o.duracaoMs, 0, 600_000),
    valor: numero(o.valor, 0, 600_000),
    classificacao: deLista(CLASSIFICACOES, o.classificacao),
    digest: typeof o.digest === "string" && /^[\w-]{1,64}$/.test(o.digest) ? o.digest : undefined,
    conexao: o.conexao === "online" || o.conexao === "offline" ? o.conexao : undefined,
    aparelho: deLista(APARELHOS, o.aparelho),
    versao: typeof o.versao === "string" && /^[\w.-]{1,40}$/.test(o.versao) ? o.versao : undefined,
  };
  for (const [k, val] of Object.entries(campos)) if (val !== undefined) (e as unknown as Record<string, unknown>)[k] = val;
  return e;
}

/** Confere o lote enviado pelo navegador: { eventos: [...] }, no máximo 10. */
export function conferirLote(corpo: unknown): EventoMonitoramento[] | null {
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) return null;
  const lista = (corpo as Record<string, unknown>).eventos;
  if (!Array.isArray(lista) || lista.length === 0 || lista.length > MAX_EVENTOS_POR_LOTE) return null;
  // "erro_servidor" só nasce no próprio servidor: o navegador não pode inventar um.
  const eventos = lista.map(conferirEvento).filter((e): e is EventoMonitoramento => e !== null && e.tipo !== "erro_servidor");
  return eventos.length ? eventos : null;
}

/** Aparelho pela largura da tela — sem ler o "user agent" nem nada que identifique o aparelho. */
export function aparelhoPelaLargura(largura: number): EventoMonitoramento["aparelho"] {
  return largura < 768 ? "celular" : largura < 1024 ? "tablet" : "computador";
}
