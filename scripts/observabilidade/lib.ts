/**
 * Regras da rotina "Saúde do site" (verificar-saude.ts), separadas para teste. Sem rede, sem disco.
 * Usa o mesmo catálogo de alertas do site (src/lib/observabilidade/alertas.ts).
 */
import { CATALOGO, type IdAlerta, type Severidade } from "../../src/lib/observabilidade/alertas.ts";

export interface AlertaExterno {
  id: IdAlerta;
  titulo: string;
  severidade: Severidade;
  detalhe: string;
  /** Quem viu: a própria rotina, ou o servidor (lido de /api/saude/detalhes). */
  origem: "rotina" | "servidor";
}

export function alertaExterno(id: IdAlerta, detalhe: string, origem: AlertaExterno["origem"] = "rotina"): AlertaExterno {
  return { id, titulo: CATALOGO[id].titulo, severidade: CATALOGO[id].severidade, detalhe, origem };
}

export interface Resposta {
  caminho: string;
  /** 0 = sem resposta (rede, tempo esgotado). */
  status: number;
  ms: number;
  tipo?: string;
  erro?: string;
}

export interface LimitesRotina {
  paginaLentaMs: number;
  paginasLentas: number;
  backupHoras: number;
  bancoFracao: number;
}

export const LIMITES_ROTINA: LimitesRotina = {
  /** Página acima disto (depois do site acordado) conta como lenta. */
  paginaLentaMs: 4000,
  /** Quantas páginas lentas disparam "Lentidão anormal". */
  paginasLentas: 2,
  /** Sem backup bem-sucedido há mais que isto = atrasado (roda 1× por dia). */
  backupHoras: 30,
  /** Banco: fração das conexões e do espaço que acende "perto do limite". */
  bancoFracao: 0.8,
};

const descrever = (r: Resposta) => (r.status ? `status ${r.status}` : r.erro || "sem resposta");

/** Uma tentativa: o sinal de vida e, se ele falhou, a página inicial. */
export interface Tentativa {
  api: Resposta;
  pagina?: Resposta;
}

/**
 * Disponibilidade. Fora do ar = nem /api/saude nem a página inicial responderam em nenhuma tentativa.
 * Páginas abrindo com /api/saude falhando é "Falha de API", não site fora do ar (ex.: publicação que
 * quebrou só as rotas de API).
 */
export function avaliarDisponibilidade(tentativas: Tentativa[]): { disponivel: boolean; alerta: AlertaExterno | null } {
  if (tentativas.some((t) => t.api.status === 200)) return { disponivel: true, alerta: null };
  const comPagina = tentativas.find((t) => t.pagina?.status === 200);
  if (comPagina) return { disponivel: true, alerta: alertaExterno("falha-de-api", `As páginas abrem, mas o sinal de vida (/api/saude) respondeu ${descrever(comPagina.api)}: as rotas de API podem estar quebradas.`) };
  const motivos = tentativas.map((t) => `${descrever(t.api)}${t.pagina ? ` / página inicial ${descrever(t.pagina)}` : ""}`).join("; ");
  return { disponivel: false, alerta: alertaExterno("site-indisponivel", `Nem o sinal de vida (/api/saude) nem a página inicial responderam em ${tentativas.length} tentativa(s) seguida(s): ${motivos}.`) };
}

export function avaliarPaginas(paginas: Resposta[], L = LIMITES_ROTINA): AlertaExterno[] {
  const lista: AlertaExterno[] = [];
  const quebradas = paginas.filter((p) => p.status === 0 || p.status >= 500);
  const erradas = paginas.filter((p) => p.status !== 0 && p.status < 500 && p.status !== 200);
  if (quebradas.length || erradas.length) {
    const tudo = [...quebradas, ...erradas].map((p) => `${p.caminho} (${p.status || p.erro || "sem resposta"})`).join(", ");
    lista.push(alertaExterno("erros-no-servidor", `Páginas sem abrir normalmente: ${tudo}.`));
  }
  const lentas = paginas.filter((p) => p.status === 200 && p.ms > L.paginaLentaMs);
  if (lentas.length >= L.paginasLentas) {
    lista.push(alertaExterno("lentidao-anormal", `${lentas.length} páginas acima de ${L.paginaLentaMs / 1000} s com o site já acordado: ${lentas.map((p) => `${p.caminho} ${p.ms} ms`).join(", ")}.`));
  }
  return lista;
}

export function midiaOk(m: Resposta): boolean {
  return (m.status === 200 || m.status === 206) && /^(image|video)\//.test(m.tipo ?? "");
}

export function avaliarMidias(midias: Resposta[]): AlertaExterno | null {
  const ruins = midias.filter((m) => !midiaOk(m));
  if (!ruins.length) return null;
  return alertaExterno("midia-falhando", `${ruins.length} de ${midias.length} mídias principais sem carregar: ${ruins.map((m) => `${m.caminho} (${m.status || m.erro || "sem resposta"}${m.status && !midiaOk(m) && m.tipo ? `, ${m.tipo}` : ""})`).join(", ")}.`);
}

/** API: o sinal de vida respondeu, mas não com o JSON esperado (rota de API quebrada com páginas no ar). */
export function avaliarApi(corpo: unknown, status: number): AlertaExterno | null {
  if (status !== 200) return null; // indisponibilidade já é outro alerta
  const ok = !!corpo && typeof corpo === "object" && (corpo as Record<string, unknown>).status === "ok";
  return ok ? null : alertaExterno("falha-de-api", "O sinal de vida (/api/saude) respondeu 200 sem o conteúdo esperado.");
}

export interface ExecucaoWorkflow {
  status: string;
  conclusion: string | null;
  created_at: string;
  updated_at: string;
  event: string;
  html_url?: string;
}

export interface SituacaoBackup {
  alerta: AlertaExterno | null;
  resumo: string;
}

/** Backup do repositório (workflow backup-repositorio.yml): última falha, atraso, rotina desligada. */
export function avaliarBackup(estadoWorkflow: string | null, execucoes: ExecucaoWorkflow[], agora: number, L = LIMITES_ROTINA): SituacaoBackup {
  if (estadoWorkflow && estadoWorkflow !== "active") {
    const a = alertaExterno("backup-atrasado", `A rotina "Backup do repositório" está desligada no GitHub (${estadoWorkflow}). Reative em Actions → Backup do repositório → Enable workflow.`);
    return { alerta: a, resumo: `rotina desligada (${estadoWorkflow})` };
  }
  const concluidas = execucoes.filter((e) => e.status === "completed" && e.conclusion !== "cancelled" && e.conclusion !== "skipped").sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const ultima = concluidas[0];
  const ultimoSucesso = concluidas.find((e) => e.conclusion === "success");
  if (ultima && ultima.conclusion !== "success") {
    return {
      alerta: alertaExterno("falha-de-backup", `A última execução do "Backup do repositório" (${ultima.created_at}, ${ultima.event}) terminou em "${ultima.conclusion}".${ultima.html_url ? ` Detalhes: ${ultima.html_url}` : ""}`),
      resumo: `última execução: ${ultima.conclusion}`,
    };
  }
  if (!ultimoSucesso) return { alerta: alertaExterno("backup-atrasado", "Nenhuma execução bem-sucedida do \"Backup do repositório\" encontrada."), resumo: "nenhum backup bem-sucedido" };
  const horas = (agora - Date.parse(ultimoSucesso.updated_at)) / 3_600_000;
  if (horas > L.backupHoras) {
    return {
      alerta: alertaExterno("backup-atrasado", `Último backup bem-sucedido há ${Math.floor(horas)} h (${ultimoSucesso.updated_at}); o esperado é 1 por dia. O GitHub pode ter pulado a execução agendada: rode à mão em Actions → Backup do repositório → Run workflow.`),
      resumo: `último sucesso há ${Math.floor(horas)} h`,
    };
  }
  return { alerta: null, resumo: `último sucesso há ${Math.max(0, Math.floor(horas))} h` };
}

export interface MedidaBanco {
  ok: boolean;
  ms: number;
  erro?: string;
  conexoes?: number;
  maxConexoes?: number;
  tamanhoMb?: number;
}

export function avaliarBanco(m: MedidaBanco | null, limiteMb: number, L = LIMITES_ROTINA): AlertaExterno | null {
  if (!m) return null; // banco não configurado
  if (!m.ok) return alertaExterno("banco-indisponivel", `O banco não respondeu a uma consulta simples em ${m.ms} ms: ${m.erro ?? "erro desconhecido"}.`);
  const motivos: string[] = [];
  if (m.conexoes !== undefined && m.maxConexoes && m.conexoes >= m.maxConexoes * L.bancoFracao) motivos.push(`${m.conexoes} de ${m.maxConexoes} conexões em uso`);
  if (m.tamanhoMb !== undefined && limiteMb > 0 && m.tamanhoMb >= limiteMb * L.bancoFracao) motivos.push(`${m.tamanhoMb} MB de ${limiteMb} MB usados`);
  return motivos.length ? alertaExterno("banco-no-limite", `${motivos.join("; ")}.`) : null;
}

/**
 * Resume, em uma linha, o que o próprio site diz do banco em /api/saude (campo `banco`). Serve quando
 * a rotina não tem o segredo BANCO_MONITORAMENTO_URL: o site confere o banco dele e conta só o estado,
 * o provedor, a região, o tempo e o estado das tabelas da conta (nunca o endereço nem a senha).
 */
export function bancoVistoPeloSite(corpo: string | undefined): string | null {
  if (!corpo) return null;
  let b: unknown;
  try {
    b = (JSON.parse(corpo) as { banco?: unknown }).banco;
  } catch {
    return null;
  }
  if (!b || typeof b !== "object") return null;
  const { estado, motivo, provedor, regiao, ms, tabelas } = b as Record<string, unknown>;
  const texto = (v: unknown) => (typeof v === "string" && /^[\w.-]{1,40}$/.test(v) ? v : null);
  const onde = [texto(provedor), texto(regiao)].filter(Boolean).join(", ");
  const sufixo = (onde ? ` (${onde})` : "") + (texto(tabelas) ? `; tabelas da conta: ${texto(tabelas)}` : "");
  switch (estado) {
    case "nao_configurado":
      return "não configurado no site (sem DATABASE_URL)";
    case "verificando":
      return "o site ainda está conferindo o banco";
    case "ok":
      return `o site conferiu o banco${typeof ms === "number" ? ` em ${Math.round(ms)} ms` : ""}${sufixo}`;
    case "falha":
      return `o site NÃO conseguiu falar com o banco (${texto(motivo) ?? "motivo desconhecido"})${sufixo}`;
    default:
      return null;
  }
}

/** Junta, sem repetir id (o primeiro a aparecer fica; os da rotina vêm antes dos do servidor). */
export function juntar(...listas: (AlertaExterno | null | undefined)[][]): AlertaExterno[] {
  const vistos = new Set<string>();
  const saida: AlertaExterno[] = [];
  for (const l of listas)
    for (const a of l) {
      if (!a || vistos.has(a.id)) continue;
      vistos.add(a.id);
      saida.push(a);
    }
  return saida;
}

/* ── Issues: uma Issue aberta por alerta ativo ── */

export const ETIQUETA = "alerta-monitoramento";
export const etiquetaDo = (id: string) => `alerta:${id}`;

export interface IssueAberta {
  number: number;
  updated_at: string;
  labels: { name: string }[];
}

export interface Plano {
  abrir: AlertaExterno[];
  comentar: { issue: number; alerta: AlertaExterno }[];
  fechar: { issue: number; id: string }[];
}

/**
 * O que fazer com as Issues: abrir alerta novo, lembrar (no máximo a cada `lembrarHoras`) e fechar o
 * resolvido. `semAvaliacao` diz quais Issues não podem ser fechadas nesta rodada porque o problema delas
 * não pôde ser conferido (ex.: site fora do ar impede ler os contadores do servidor).
 */
export function planejarIssues(atuais: AlertaExterno[], abertas: IssueAberta[], agora: number, lembrarHoras = 3, semAvaliacao: (id: string, etiquetas: string[]) => boolean = () => false): Plano {
  const porId = new Map<string, IssueAberta>();
  for (const i of abertas) {
    const id = i.labels.map((l) => l.name).find((n) => n.startsWith("alerta:"))?.slice("alerta:".length);
    if (id && !porId.has(id)) porId.set(id, i);
  }
  const plano: Plano = { abrir: [], comentar: [], fechar: [] };
  const ativos = new Set(atuais.map((a) => a.id));
  for (const a of atuais) {
    const i = porId.get(a.id);
    if (!i) plano.abrir.push(a);
    else if (agora - Date.parse(i.updated_at) >= lembrarHoras * 3_600_000) plano.comentar.push({ issue: i.number, alerta: a });
  }
  for (const [id, i] of porId) {
    if (ativos.has(id as IdAlerta) || semAvaliacao(id, i.labels.map((l) => l.name))) continue;
    plano.fechar.push({ issue: i.number, id });
  }
  return plano;
}

const hora = (ms: number) => new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

/**
 * Corpo da Issue. O repositório é PÚBLICO: só texto técnico (título, contagem, caminho de página,
 * versão). Nada de cliente, IP, token ou mensagem de erro detalhada — o detalhe fica no painel restrito
 * e nos logs do Render.
 */
export function corpoDaIssue(a: AlertaExterno, agora: number, execucao?: string): string {
  return [
    `**${a.titulo}** (${a.severidade === "critico" ? "crítico" : "atenção"}) — visto por: ${a.origem === "servidor" ? "contadores do servidor" : "rotina externa"}.`,
    "",
    `> ${a.detalhe}`,
    "",
    `- Começou a ser visto em: ${hora(agora)} (Brasília)`,
    execucao ? `- Execução da rotina: ${execucao}` : "",
    `- Procedimento: docs/OBSERVABILIDADE.md, seção "Diagnóstico" → \`${a.id}\``,
    "- Detalhes técnicos: painel restrito /admin/saude e logs do Render (filtre por `\"evento\":`).",
    "",
    "Esta Issue fecha sozinha quando a rotina deixar de ver o problema.",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

export function textoDoAvisoExterno(a: AlertaExterno | { titulo: string }, situacao: "ativo" | "resolvido", link?: string): string {
  const t =
    situacao === "ativo"
      ? `[DT Log · rotina] ALERTA ${(a as AlertaExterno).severidade === "critico" ? "CRÍTICO" : "de atenção"} — ${a.titulo}: ${(a as AlertaExterno).detalhe}`
      : `[DT Log · rotina] Resolvido — ${a.titulo}.`;
  return `${t}${link ? ` ${link}` : ""}`.slice(0, 1900);
}

/** Resumo da execução (GITHUB_STEP_SUMMARY). Público como a Issue: só técnico. */
export function resumoMarkdown(d: {
  quando: number;
  site: string;
  primeira: Resposta | null;
  paginas: Resposta[];
  midias: Resposta[];
  alertas: AlertaExterno[];
  backup: string;
  banco: string;
  painel: string;
}): string {
  const linhas = [
    `## Saúde do site — ${hora(d.quando)} (Brasília)`,
    "",
    d.alertas.length ? `**${d.alertas.length} alerta(s) ativo(s)**` : "**Tudo normal** — nenhum alerta.",
    "",
    ...d.alertas.map((a) => `- ${a.severidade === "critico" ? "CRÍTICO" : "Atenção"} — **${a.titulo}** (\`${a.id}\`, ${a.origem}): ${a.detalhe}`),
    "",
    `Site: ${d.site}`,
    d.primeira ? `Primeira resposta: ${d.primeira.status || "sem resposta"} em ${d.primeira.ms} ms${d.primeira.ms > 10_000 ? " (o site estava dormindo — plano gratuito do Render)" : ""}` : "",
    `Backup do repositório: ${d.backup}`,
    `Banco de dados: ${d.banco}`,
    `Contadores do servidor: ${d.painel}`,
    "",
    "| Endereço | Status | Tempo |",
    "|---|---|---|",
    ...d.paginas.map((p) => `| ${p.caminho} | ${p.status || p.erro || "sem resposta"} | ${p.ms} ms |`),
    ...d.midias.map((m) => `| ${m.caminho} | ${m.status || m.erro || "sem resposta"}${m.tipo ? ` (${m.tipo.split(";")[0]})` : ""} | ${m.ms} ms |`),
  ];
  return linhas.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n") + "\n";
}
