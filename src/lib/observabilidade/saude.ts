import { alerta, avaliarIndicadores, CATALOGO, transicoes, type Alerta, type IdAlerta } from "./alertas.ts";
import { amostras, inicioDoServidor, problemas, somar, totais, verificacoes, type Problema, type VerificacaoExterna } from "./indicadores.ts";
import { escreverLog, VERSAO_SERVIDOR } from "./log.ts";
import { avisarAlertas, type Resolvido } from "./notificacao.ts";

/**
 * Resumo da saúde do site para o painel técnico (/admin/saude) e para a rotina externa
 * (/api/saude/detalhes). Só números e locais técnicos: nenhum dado de cliente.
 */

export const GRUPOS: { nome: string; prefixos: string[] }[] = [
  { nome: "Erros de tela (navegador)", prefixos: ["monitoramento:erro_frontend:", "monitoramento:erro_renderizacao:"] },
  { nome: "Erros do servidor", prefixos: ["monitoramento:erro_servidor:"] },
  { nome: "Falhas de API (navegador)", prefixos: ["monitoramento:api_falha:"] },
  { nome: "Falhas de autenticação", prefixos: ["monitoramento:autenticacao_falha:", "seguranca:painel_acesso_negado:"] },
  { nome: "Lentidão percebida no navegador", prefixos: ["monitoramento:lentidao:"] },
  { nome: "Fotos e vídeos sem carregar", prefixos: ["monitoramento:recurso_falhou:imagem", "monitoramento:recurso_falhou:video"] },
  { nome: "Scripts e estilos sem carregar", prefixos: ["monitoramento:recurso_falhou:script", "monitoramento:recurso_falhou:estilo"] },
  { nome: "Páginas não encontradas (404)", prefixos: ["monitoramento:navegacao:404"] },
  { nome: "Visitas que ficaram sem conexão", prefixos: ["monitoramento:navegacao:offline"] },
  { nome: "Navegador com versão antiga do site", prefixos: ["monitoramento:navegacao:chunk"] },
  { nome: "Bloqueios por excesso de tentativas", prefixos: ["seguranca:limite_excedido:"] },
  { nome: "Pedidos recusados (origem, entrada inválida, CSP)", prefixos: ["seguranca:origem_recusada:", "seguranca:entrada_invalida:", "seguranca:csp_violacao:"] },
  { nome: "Acessos à área administrativa bloqueados", prefixos: ["seguranca:admin_bloqueado:"] },
];

export const JANELAS = [
  { nome: "15 min", minutos: 15 },
  { nome: "1 hora", minutos: 60 },
  { nome: "24 horas", minutos: 24 * 60 },
] as const;

/** Verificação externa vale para o painel por até 40 min (a rotina roda a cada 15). */
const VALIDADE_VERIFICACAO_MS = 40 * 60_000;

export interface ResumoSaude {
  agora: string;
  versao: string;
  processo: { inicio: string; emSegundos: number; memoriaMb: number; node: string; atrasoP99Ms: number | null };
  alertas: Alerta[];
  grupos: { nome: string; valores: number[] }[];
  janelas: string[];
  problemas: Problema[];
  verificacoes: VerificacaoExterna[];
  disponibilidade24h: { ok: number; total: number } | null;
}

/** Alertas apontados pela última verificação externa, se ainda recente. */
function alertasExternos(lista: VerificacaoExterna[], agora: number): Alerta[] {
  const ultima = lista.at(-1);
  if (!ultima || agora - ultima.em > VALIDADE_VERIFICACAO_MS) return [];
  return ultima.alertas.filter((id): id is IdAlerta => id in CATALOGO).map((id) => ({ ...alerta(id, "Apontado pela rotina externa \"Saúde do site\" (detalhes na execução do GitHub Actions)."), origem: "rotina" as const }));
}

export function alertasAtuais(agora = Date.now()): Alerta[] {
  const internos = avaliarIndicadores(totais(15, agora), totais(24 * 60, agora), amostras());
  const ids = new Set(internos.map((a) => a.id));
  return [...internos, ...alertasExternos(verificacoes(), agora).filter((a) => !ids.has(a.id))];
}

export function resumoDeSaude(agora = Date.now()): ResumoSaude {
  const t = JANELAS.map((j) => totais(j.minutos, agora));
  const lista = verificacoes();
  const ultimas24 = lista.filter((v) => agora - v.em <= 24 * 3_600_000);
  const mem = process.memoryUsage();
  const ultimaAmostra = amostras().at(-1);
  return {
    agora: new Date(agora).toISOString(),
    versao: VERSAO_SERVIDOR,
    processo: {
      inicio: new Date(inicioDoServidor()).toISOString(),
      emSegundos: Math.round((agora - inicioDoServidor()) / 1000),
      memoriaMb: Math.round(mem.rss / 1048576),
      node: process.version,
      atrasoP99Ms: ultimaAmostra ? ultimaAmostra.atrasoP99Ms : null,
    },
    alertas: alertasAtuais(agora),
    janelas: JANELAS.map((j) => j.nome),
    grupos: GRUPOS.map((g) => ({ nome: g.nome, valores: t.map((x) => somar(x, ...g.prefixos)) })),
    problemas: problemas(15, agora - 24 * 3_600_000),
    verificacoes: lista.slice(-12),
    disponibilidade24h: ultimas24.length ? { ok: ultimas24.filter((v) => v.ok).length, total: ultimas24.length } : null,
  };
}

/* ── Alertas no log: cada alerta que começa ou termina vira uma linha "evento":"alerta" ── */

const CHAVE_ATIVOS = Symbol.for("dt.observabilidade.alertasAtivos");

interface Ativo {
  desde: number;
  origem?: Alerta["origem"];
}

function ativos(): Map<IdAlerta, Ativo> {
  const g = globalThis as unknown as Record<symbol, Map<IdAlerta, Ativo> | undefined>;
  return (g[CHAVE_ATIVOS] ??= new Map());
}

/**
 * Compara com a última avaliação e registra o que começou e o que acabou (log e, se configurado, aviso
 * pelo webhook — src/lib/observabilidade/notificacao.ts). Quem chamar primeiro (amostragem de minuto em
 * minuto, painel ou rotina externa) registra; os outros já encontram o alerta ativo.
 */
export function acompanharAlertas(atuais: Alerta[], agora = Date.now()): { novos: Alerta[]; resolvidos: Resolvido[] } {
  const mapa = ativos();
  const t = transicoes(mapa.keys(), atuais);
  for (const a of t.novos) {
    mapa.set(a.id, { desde: agora, origem: a.origem });
    escreverLog("alerta", a.severidade === "critico" ? "critico" : "aviso", {}, agora, { tipo: a.id, situacao: "ativo", titulo: a.titulo, detalhe: a.detalhe, origem: a.origem, ...(a.valor !== undefined ? { valor: a.valor, limite: a.limite } : {}) });
  }
  const resolvidos: Resolvido[] = [];
  const resolvidosDoServidor: Resolvido[] = [];
  for (const id of t.resolvidos) {
    const antes = mapa.get(id);
    mapa.delete(id);
    const r = { id, titulo: CATALOGO[id].titulo, duracaoMin: Math.round((agora - (antes?.desde ?? agora)) / 60_000) };
    resolvidos.push(r);
    if (antes?.origem !== "rotina") resolvidosDoServidor.push(r);
    escreverLog("alerta", "info", {}, agora, { tipo: id, situacao: "resolvido", titulo: r.titulo, duracaoMin: r.duracaoMin });
  }
  // O que a rotina externa apontou ela mesma já avisou (Issue e webhook): o servidor não repete.
  void avisarAlertas(
    t.novos.filter((a) => a.origem !== "rotina"),
    resolvidosDoServidor,
    agora,
  );
  return { novos: t.novos, resolvidos };
}

/** Para testes. */
export function esquecerAlertas(): void {
  ativos().clear();
}
