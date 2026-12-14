import { HISTORICO_MAX, VALIDADE_DIAS, VERSAO_POLITICA, type CategoriaOpcional } from "./config.ts";

export type Escolhas = Record<CategoriaOpcional, boolean>;

/** Como a escolha foi feita (fica no registro e no histórico). */
export type Metodo = "aceitar-todos" | "recusar-nao-essenciais" | "personalizado" | "revogacao";

export interface EventoConsentimento {
  em: string;
  metodo: Metodo;
  escolhas: Escolhas;
  versaoPolitica: number;
}

/**
 * Registro de consentimento guardado no navegador. Não tem dado pessoal: o `id` é aleatório e serve só para
 * identificar o registro (por exemplo, se um dia ele for enviado a um serviço de registro).
 */
export interface RegistroConsentimento {
  formato: 1;
  id: string;
  versaoPolitica: number;
  criadoEm: string;
  atualizadoEm: string;
  metodo: Metodo;
  escolhas: Escolhas;
  historico: EventoConsentimento[];
}

/** Nada opcional liberado: é o estado antes de qualquer escolha (sem pré-seleção). */
export const NENHUMA: Escolhas = { analise: false, marketing: false };
export const TODAS: Escolhas = { analise: true, marketing: true };

const DIA = 24 * 60 * 60 * 1000;

function novoId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const isBool = (v: unknown): v is boolean => typeof v === "boolean";
const isData = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));
const METODOS: Metodo[] = ["aceitar-todos", "recusar-nao-essenciais", "personalizado", "revogacao"];

function escolhasValidas(v: unknown): v is Escolhas {
  return !!v && typeof v === "object" && isBool((v as Escolhas).analise) && isBool((v as Escolhas).marketing);
}

/** Lê o texto guardado. Qualquer coisa fora do formato é descartada (e o aviso aparece de novo). */
export function lerRegistro(raw: string | null): RegistroConsentimento | null {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as Partial<RegistroConsentimento>;
    if (r.formato !== 1 || typeof r.id !== "string" || typeof r.versaoPolitica !== "number") return null;
    if (!isData(r.criadoEm) || !isData(r.atualizadoEm) || !METODOS.includes(r.metodo as Metodo) || !escolhasValidas(r.escolhas)) return null;
    const historico = Array.isArray(r.historico)
      ? r.historico.filter((e): e is EventoConsentimento => !!e && isData(e.em) && METODOS.includes(e.metodo) && escolhasValidas(e.escolhas))
      : [];
    return {
      formato: 1,
      id: r.id,
      versaoPolitica: r.versaoPolitica,
      criadoEm: r.criadoEm,
      atualizadoEm: r.atualizadoEm,
      metodo: r.metodo as Metodo,
      escolhas: { analise: r.escolhas.analise, marketing: r.escolhas.marketing },
      historico: historico.slice(-HISTORICO_MAX),
    };
  } catch {
    return null;
  }
}

/** O aviso precisa aparecer: sem registro, registro de outra versão da política ou vencido. */
export function precisaPerguntar(r: RegistroConsentimento | null, agora = new Date()): boolean {
  if (!r) return true;
  if (r.versaoPolitica !== VERSAO_POLITICA) return true;
  return agora.getTime() - Date.parse(r.atualizadoEm) > VALIDADE_DIAS * DIA;
}

/** Escolhas que valem agora. Registro vencido ou de outra versão não libera nada. */
export function escolhasEfetivas(r: RegistroConsentimento | null, agora = new Date()): Escolhas {
  return r && !precisaPerguntar(r, agora) ? { ...r.escolhas } : { ...NENHUMA };
}

/** Novo registro (ou atualização do existente, mantendo id, data de criação e histórico). */
export function registrar(anterior: RegistroConsentimento | null, escolhas: Escolhas, metodo: Metodo, agora = new Date()): RegistroConsentimento {
  const em = agora.toISOString();
  const evento: EventoConsentimento = { em, metodo, escolhas: { ...escolhas }, versaoPolitica: VERSAO_POLITICA };
  return {
    formato: 1,
    id: anterior?.id ?? novoId(),
    versaoPolitica: VERSAO_POLITICA,
    criadoEm: anterior?.criadoEm ?? em,
    atualizadoEm: em,
    metodo,
    escolhas: { ...escolhas },
    historico: [...(anterior?.historico ?? []), evento].slice(-HISTORICO_MAX),
  };
}

/** Categorias que estavam liberadas e deixaram de estar (revogação). */
export function revogadas(antes: Escolhas, depois: Escolhas): CategoriaOpcional[] {
  return (Object.keys(antes) as CategoriaOpcional[]).filter((k) => antes[k] && !depois[k]);
}

export const ROTULO_METODO: Record<Metodo, string> = {
  "aceitar-todos": "Aceitou todos",
  "recusar-nao-essenciais": "Recusou os não essenciais",
  personalizado: "Personalizou",
  revogacao: "Revogou o consentimento",
};
