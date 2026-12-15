import { somar, type AmostraProcesso } from "./indicadores.ts";

/**
 * Catálogo de alertas e regras que disparam os que o próprio servidor consegue ver (ver
 * docs/OBSERVABILIDADE.md, seção "Alertas"). Os de disponibilidade, backup e banco são avaliados de
 * fora, pela rotina "Saúde do site" (scripts/observabilidade/verificar-saude.ts), que usa este mesmo
 * catálogo. Sem dependências do Next.js: roda no site e nos roteiros.
 */

export type Severidade = "critico" | "atencao";

export const CATALOGO = {
  "site-indisponivel": { titulo: "Site indisponível", severidade: "critico", origem: "rotina externa" },
  "erros-no-servidor": { titulo: "Erros no servidor", severidade: "critico", origem: "servidor" },
  "falha-de-api": { titulo: "Falha de API", severidade: "critico", origem: "servidor e rotina externa" },
  "aumento-de-erros": { titulo: "Aumento de erros no navegador", severidade: "atencao", origem: "servidor" },
  "falhas-de-autenticacao": { titulo: "Muitas falhas de autenticação", severidade: "atencao", origem: "servidor" },
  "lentidao-anormal": { titulo: "Lentidão anormal", severidade: "atencao", origem: "servidor e rotina externa" },
  "memoria-alta": { titulo: "Memória do servidor perto do limite", severidade: "atencao", origem: "servidor" },
  "midia-falhando": { titulo: "Fotos ou vídeos sem carregar", severidade: "atencao", origem: "servidor e rotina externa" },
  "possivel-abuso": { titulo: "Possível abuso: limites de tentativas estourando", severidade: "atencao", origem: "servidor" },
  "falha-de-backup": { titulo: "Falha no backup", severidade: "critico", origem: "rotina externa" },
  "backup-atrasado": { titulo: "Backup atrasado", severidade: "atencao", origem: "rotina externa" },
  "banco-indisponivel": { titulo: "Banco de dados indisponível", severidade: "critico", origem: "rotina externa" },
  "banco-no-limite": { titulo: "Banco de dados perto do limite", severidade: "atencao", origem: "rotina externa" },
  "monitoramento-incompleto": { titulo: "Monitoramento incompleto: o painel recusou a rotina externa", severidade: "atencao", origem: "rotina externa" },
} as const satisfies Record<string, { titulo: string; severidade: Severidade; origem: string }>;

export type IdAlerta = keyof typeof CATALOGO;

export interface Alerta {
  id: IdAlerta;
  severidade: Severidade;
  titulo: string;
  /** O que foi medido, em português, sem dado pessoal. */
  detalhe: string;
  valor?: number;
  limite?: number;
  /** Quem apontou: os contadores do próprio servidor ou a rotina externa "Saúde do site". */
  origem?: "servidor" | "rotina";
}

export function alerta(id: IdAlerta, detalhe: string, valor?: number, limite?: number): Alerta {
  const c = CATALOGO[id];
  return { id, severidade: c.severidade, titulo: c.titulo, detalhe, ...(valor !== undefined ? { valor } : {}), ...(limite !== undefined ? { limite } : {}) };
}

/** Limites, em 15 minutos salvo indicação. Ajuste aqui (e nos testes) quando o tráfego crescer. */
export const LIMITES = {
  /** Erros de JavaScript + partes da tela que quebraram: dispara no maior entre o mínimo e 3× o normal. */
  errosNavegador: { minimo: 5, fator: 3 },
  errosServidor: 3,
  falhasApi: 5,
  falhasAutenticacao: 10,
  navegacoesLentas: 5,
  apisLentas: 5,
  metricasRuins: 10,
  /** Atraso do laço de eventos acima disto em 3 dos últimos 5 minutos = servidor engasgando. */
  atrasoLacoMs: 300,
  /** O plano gratuito do Render tem 512 MB. */
  memoriaMb: 435,
  midiaFalhando: 60,
  limitesEstourados: 10,
} as const;

const JANELAS_15_EM_24H = 96;

/** Alertas que o servidor tira dos próprios contadores (t15 = últimos 15 min; t24h = últimas 24 h). */
export function avaliarIndicadores(t15: Record<string, number>, t24h: Record<string, number>, amostras: AmostraProcesso[], L = LIMITES): Alerta[] {
  const lista: Alerta[] = [];

  const pref = ["monitoramento:erro_frontend:", "monitoramento:erro_renderizacao:"];
  const nav15 = somar(t15, ...pref);
  const normal = Math.max(0, somar(t24h, ...pref) - nav15) / (JANELAS_15_EM_24H - 1);
  const gatilho = Math.max(L.errosNavegador.minimo, Math.ceil(L.errosNavegador.fator * normal));
  if (nav15 >= gatilho) lista.push(alerta("aumento-de-erros", `${nav15} erros de tela em 15 min (normal: ${normal.toFixed(1)} a cada 15 min).`, nav15, gatilho));

  const srv = somar(t15, "monitoramento:erro_servidor:");
  if (srv >= L.errosServidor) lista.push(alerta("erros-no-servidor", `${srv} erros do servidor em 15 min.`, srv, L.errosServidor));

  const api = somar(t15, "monitoramento:api_falha:", "monitoramento:erro_servidor:route");
  if (api >= L.falhasApi) lista.push(alerta("falha-de-api", `${api} falhas de API em 15 min (relatadas pelo navegador ou erro em rota /api).`, api, L.falhasApi));

  const aut = somar(t15, "monitoramento:autenticacao_falha:", "seguranca:painel_acesso_negado:");
  if (aut >= L.falhasAutenticacao) lista.push(alerta("falhas-de-autenticacao", `${aut} acessos recusados em 15 min.`, aut, L.falhasAutenticacao));

  const motivos: string[] = [];
  const navLenta = somar(t15, "monitoramento:lentidao:navegacao");
  if (navLenta >= L.navegacoesLentas) motivos.push(`${navLenta} trocas de página acima de 3 s`);
  const apiLenta = somar(t15, "monitoramento:lentidao:api");
  if (apiLenta >= L.apisLentas) motivos.push(`${apiLenta} chamadas de API acima de 3 s`);
  const ruins = Object.entries(t15)
    .filter(([k]) => k.startsWith("monitoramento:lentidao:") && k.endsWith(":ruim"))
    .reduce((n, [, v]) => n + v, 0);
  if (ruins >= L.metricasRuins) motivos.push(`${ruins} medições "ruim" de velocidade nos navegadores`);
  const recentes = amostras.slice(-5);
  const engasgos = recentes.filter((a) => a.atrasoP99Ms > L.atrasoLacoMs).length;
  if (engasgos >= 3) motivos.push(`servidor engasgando em ${engasgos} dos últimos 5 minutos (atraso acima de ${L.atrasoLacoMs} ms)`);
  if (motivos.length) lista.push(alerta("lentidao-anormal", `${motivos.join("; ")}.`));

  const mem = recentes.at(-1)?.memoriaMb;
  if (mem !== undefined && mem >= L.memoriaMb) lista.push(alerta("memoria-alta", `${mem} MB em uso (limite do plano: 512 MB).`, mem, L.memoriaMb));

  const midia = somar(t15, "monitoramento:recurso_falhou:imagem", "monitoramento:recurso_falhou:video");
  if (midia >= L.midiaFalhando) lista.push(alerta("midia-falhando", `${midia} fotos ou vídeos sem carregar nos navegadores em 15 min.`, midia, L.midiaFalhando));

  const abuso = somar(t15, "seguranca:limite_excedido:");
  if (abuso >= L.limitesEstourados) lista.push(alerta("possivel-abuso", `${abuso} bloqueios por excesso de tentativas em 15 min.`, abuso, L.limitesEstourados));

  return lista.map((a) => ({ ...a, origem: "servidor" as const }));
}

/** Diferença entre o conjunto anterior e o atual de alertas ativos. */
export function transicoes(anteriores: Iterable<IdAlerta>, atuais: Alerta[]): { novos: Alerta[]; resolvidos: IdAlerta[] } {
  const antes = new Set(anteriores);
  const agora = new Set(atuais.map((a) => a.id));
  return { novos: atuais.filter((a) => !antes.has(a.id)), resolvidos: [...antes].filter((id) => !agora.has(id)) };
}
