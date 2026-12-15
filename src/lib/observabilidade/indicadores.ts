/**
 * Indicadores de saúde do site, contados no próprio servidor, em memória (ver docs/OBSERVABILIDADE.md).
 *
 * Tudo o que vira linha de log também é contado aqui, por minuto, nas últimas 24 horas: relatos de falha
 * do navegador, erros do servidor, eventos de segurança, além do estado do processo (memória, atraso do
 * laço de eventos) e das verificações externas da rotina "Saúde do site" do GitHub Actions.
 *
 * - Os contadores somem quando o servidor reinicia (publicação nova, reinício do Render). O histórico
 *   completo fica nos logs do Render e nos alertas abertos como Issue no GitHub.
 * - Nada pessoal entra aqui: só tipo, subtipo, caminho da página e o local técnico do problema.
 * - Guardado em `globalThis` porque o proxy e as rotas são pacotes separados no mesmo processo: assim os
 *   dois contam no mesmo lugar.
 */

export type Categoria = "monitoramento" | "seguranca" | "servidor";

export interface Ocorrencia {
  categoria: Categoria;
  tipo: string;
  detalhe?: string;
  /** Página ou rota onde aconteceu (só o caminho). */
  rota?: string;
  /** Local técnico: arquivo:linha, recurso que falhou, digest do erro. */
  onde?: string;
  /** Versão do código que estava no navegador ou no servidor. */
  versao?: string;
  aparelho?: string;
}

export interface Problema {
  categoria: Categoria;
  tipo: string;
  detalhe?: string;
  rota?: string;
  onde?: string;
  total: number;
  primeiro: number;
  ultimo: number;
  versoes: string[];
  aparelhos: Record<string, number>;
}

export interface VerificacaoExterna {
  em: number;
  ok: boolean;
  paginas: { caminho: string; status: number; ms: number }[];
  midias: { caminho: string; status: number }[];
  alertas: string[];
  /** Tempo da primeira resposta da rodada (inclui o "acordar" do plano gratuito, se o site dormia). */
  primeiraRespostaMs?: number;
}

export interface AmostraProcesso {
  em: number;
  /** Atraso do laço de eventos no minuto (ms): p99 e máximo. Alto = servidor travando. */
  atrasoP99Ms: number;
  atrasoMaxMs: number;
  memoriaMb: number;
}

const MINUTO = 60_000;
const MINUTOS_GUARDADOS = 24 * 60;
const MAX_PROBLEMAS = 300;
const MAX_VERIFICACOES = 96; // 24 h de verificações a cada 15 min
const MAX_AMOSTRAS = 60;

interface Estado {
  inicio: number;
  baldes: Map<number, Map<string, number>>;
  problemas: Map<string, Problema>;
  verificacoes: VerificacaoExterna[];
  amostras: AmostraProcesso[];
}

const CHAVE_GLOBAL = Symbol.for("dt.observabilidade.indicadores");

function estado(): Estado {
  const g = globalThis as unknown as Record<symbol, Estado | undefined>;
  return (g[CHAVE_GLOBAL] ??= { inicio: Date.now(), baldes: new Map(), problemas: new Map(), verificacoes: [], amostras: [] });
}

/** Para testes: começa do zero. */
export function reiniciarIndicadores(agora = Date.now()): void {
  const g = globalThis as unknown as Record<symbol, Estado | undefined>;
  g[CHAVE_GLOBAL] = { inicio: agora, baldes: new Map(), problemas: new Map(), verificacoes: [], amostras: [] };
}

export function inicioDoServidor(): number {
  return estado().inicio;
}

/** Chave de contagem: "categoria:tipo:detalhe" (detalhe vazio vira "-"). */
export function chaveDe(categoria: Categoria, tipo: string, detalhe?: string): string {
  return `${categoria}:${tipo}:${detalhe || "-"}`;
}

/** Conta uma ocorrência. Nunca lança erro: contar não pode atrapalhar a resposta. */
export function contar(o: Ocorrencia, agora = Date.now(), vezes = 1): void {
  try {
    const e = estado();
    const minuto = Math.floor(agora / MINUTO);
    let balde = e.baldes.get(minuto);
    if (!balde) {
      balde = new Map();
      e.baldes.set(minuto, balde);
      for (const m of e.baldes.keys()) if (m <= minuto - MINUTOS_GUARDADOS) e.baldes.delete(m);
    }
    const chave = chaveDe(o.categoria, o.tipo, o.detalhe);
    balde.set(chave, (balde.get(chave) ?? 0) + vezes);

    const id = [o.categoria, o.tipo, o.detalhe ?? "", o.rota ?? "", o.onde ?? ""].join("|");
    let p = e.problemas.get(id);
    if (!p) {
      p = { categoria: o.categoria, tipo: o.tipo, detalhe: o.detalhe, rota: o.rota, onde: o.onde, total: 0, primeiro: agora, ultimo: agora, versoes: [], aparelhos: {} };
      e.problemas.set(id, p);
      if (e.problemas.size > MAX_PROBLEMAS) {
        // Sai o que aconteceu há mais tempo.
        let antigo: string | null = null;
        let menor = Infinity;
        for (const [k, v] of e.problemas) if (v.ultimo < menor) [antigo, menor] = [k, v.ultimo];
        if (antigo) e.problemas.delete(antigo);
      }
    }
    p.total += vezes;
    p.ultimo = Math.max(p.ultimo, agora);
    if (o.versao && !p.versoes.includes(o.versao) && p.versoes.length < 5) p.versoes.push(o.versao);
    if (o.aparelho) p.aparelhos[o.aparelho] = (p.aparelhos[o.aparelho] ?? 0) + vezes;
  } catch {
    /* idem */
  }
}

/** Somas por chave nos últimos `minutos` (o minuto atual incluído). */
export function totais(minutos: number, agora = Date.now()): Record<string, number> {
  const atual = Math.floor(agora / MINUTO);
  const saida: Record<string, number> = {};
  for (const [m, balde] of estado().baldes) {
    if (m <= atual - minutos || m > atual) continue;
    for (const [k, n] of balde) saida[k] = (saida[k] ?? 0) + n;
  }
  return saida;
}

/** Soma das chaves que começam com algum dos prefixos ("monitoramento:erro_frontend:", por exemplo). */
export function somar(t: Record<string, number>, ...prefixos: string[]): number {
  let n = 0;
  for (const [k, v] of Object.entries(t)) if (prefixos.some((p) => k.startsWith(p))) n += v;
  return n;
}

/** Problemas mais frequentes desde `desde`, do mais comum ao menos. */
export function problemas(limite = 20, desde = 0): Problema[] {
  return [...estado().problemas.values()]
    .filter((p) => p.ultimo >= desde)
    .sort((a, b) => b.total - a.total || b.ultimo - a.ultimo)
    .slice(0, limite)
    .map((p) => ({ ...p, versoes: [...p.versoes], aparelhos: { ...p.aparelhos } }));
}

export function guardarVerificacao(v: VerificacaoExterna): void {
  const lista = estado().verificacoes;
  lista.push(v);
  while (lista.length > MAX_VERIFICACOES) lista.shift();
}

export function verificacoes(): VerificacaoExterna[] {
  return estado().verificacoes.map((v) => ({ ...v }));
}

export function guardarAmostra(a: AmostraProcesso): void {
  const lista = estado().amostras;
  lista.push(a);
  while (lista.length > MAX_AMOSTRAS) lista.shift();
}

export function amostras(): AmostraProcesso[] {
  return estado().amostras.map((a) => ({ ...a }));
}
