/**
 * Rotina "Saúde do site" — confere o site DE FORA, como um visitante, e cuida dos alertas.
 * Roda no GitHub Actions (.github/workflows/saude-do-site.yml) e também à mão:
 *
 *   npm run saude:verificar
 *
 * O que confere (detalhes e limites em docs/OBSERVABILIDADE.md):
 *   1. disponibilidade: /api/saude (e, se falhar, a página inicial) em até 3 tentativas, 20 s entre
 *      elas (a 1ª espera o site acordar);
 *   2. páginas principais: status e tempo de resposta (scripts/observabilidade/alvos.json);
 *   3. mídias principais: existem e são imagem/vídeo;
 *   4. API: o sinal de vida responde o JSON esperado;
 *   5. contadores do servidor (/api/saude/detalhes, com PAINEL_TECNICO_TOKEN): alertas internos;
 *   6. backup: última execução do "Backup do repositório" no GitHub;
 *   7. banco de dados: o estado que o site conta em /api/saude; com BANCO_MONITORAMENTO_URL, também
 *      consulta simples, conexões e espaço.
 *
 * Alertas: uma Issue por alerta ativo (etiqueta "alerta-monitoramento"; o GitHub avisa por e-mail quem
 * acompanha o repositório), lembrete no máximo a cada 3 h, fechada sozinha quando resolve. Com
 * ALERTA_WEBHOOK_URL, também uma mensagem no canal ao abrir e ao resolver.
 *
 * Só leitura no site e no banco: nenhum dado é criado, alterado ou apagado (o único POST é o resumo
 * desta rodada para o painel, em memória). Sai com código 1 só se um alerta não pôde ser entregue.
 *
 * Variáveis: SITE_URL, PAINEL_TECNICO_TOKEN, ALERTA_WEBHOOK_URL, BANCO_MONITORAMENTO_URL,
 * SAUDE_BANCO_LIMITE_MB (padrão 1024), GITHUB_TOKEN, GITHUB_REPOSITORY, SAUDE_ALVOS, SAUDE_TENTATIVAS,
 * SAUDE_ESPERA_S, SAUDE_PAGINA_LENTA_MS, SAUDE_SEM_ISSUES=1 (não mexe nas Issues).
 */
import { execFile } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { conexao, mascarar } from "../banco/lib/url.ts";
import { CATALOGO, type IdAlerta } from "../../src/lib/observabilidade/alertas.ts";
import {
  alertaExterno,
  avaliarApi,
  avaliarBackup,
  avaliarBanco,
  bancoVistoPeloSite,
  avaliarDisponibilidade,
  avaliarMidias,
  avaliarPaginas,
  corpoDaIssue,
  ETIQUETA,
  etiquetaDo,
  juntar,
  LIMITES_ROTINA,
  planejarIssues,
  resumoMarkdown,
  textoDoAvisoExterno,
  type AlertaExterno,
  type ExecucaoWorkflow,
  type IssueAberta,
  type MedidaBanco,
  type Resposta,
  type Tentativa,
} from "./lib.ts";

const env = process.env;
const SITE = (env.SITE_URL || "https://dt-log-f99u.onrender.com").replace(/\/+$/, "");
const TOKEN = env.PAINEL_TECNICO_TOKEN || "";
const WEBHOOK = env.ALERTA_WEBHOOK_URL || "";
const REPO = env.GITHUB_REPOSITORY || "";
const GH_TOKEN = env.GITHUB_TOKEN || "";
const GH_API = (env.GITHUB_API_URL || "https://api.github.com").replace(/\/+$/, "");
const EXECUCAO = env.GITHUB_SERVER_URL && env.GITHUB_RUN_ID && REPO ? `${env.GITHUB_SERVER_URL}/${REPO}/actions/runs/${env.GITHUB_RUN_ID}` : undefined;
const TENTATIVAS = Math.min(Math.max(Number(env.SAUDE_TENTATIVAS) || 3, 1), 5);
const ESPERA_MS = Math.min(Math.max(Number(env.SAUDE_ESPERA_S ?? 20), 0), 120) * 1000;
const LIMITES = { ...LIMITES_ROTINA, paginaLentaMs: Number(env.SAUDE_PAGINA_LENTA_MS) || LIMITES_ROTINA.paginaLentaMs };
const AGENTE = "DT-Log-saude-do-site/1.0";

const aqui = dirname(fileURLToPath(import.meta.url));
const alvos = JSON.parse(readFileSync(env.SAUDE_ALVOS || join(aqui, "alvos.json"), "utf8")) as { paginas: string[]; midias: string[] };
for (const c of [...alvos.paginas, ...alvos.midias]) if (!/^\/[\w\-./%]*$/.test(c)) throw new Error(`Alvo inválido em alvos.json: ${c}`);

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function medir(caminho: string, init: RequestInit & { tempoS?: number } = {}): Promise<Resposta & { corpo?: string }> {
  const inicio = performance.now();
  try {
    const r = await fetch(`${SITE}${caminho}`, { redirect: "manual", ...init, headers: { "user-agent": AGENTE, ...(init.headers ?? {}) }, signal: AbortSignal.timeout((init.tempoS ?? 30) * 1000) });
    const corpo = init.method === "HEAD" ? "" : await r.text();
    return { caminho, status: r.status, ms: Math.round(performance.now() - inicio), tipo: r.headers.get("content-type") ?? undefined, corpo };
  } catch (e) {
    const err = e as Error;
    return { caminho, status: 0, ms: Math.round(performance.now() - inicio), erro: err.name === "TimeoutError" ? "tempo esgotado" : "sem conexão" };
  }
}

/* ── 1. Disponibilidade ── */
const tentativas: Tentativa[] = [];
let saude: (Resposta & { corpo?: string }) | null = null;
for (let i = 0; i < TENTATIVAS; i++) {
  if (i > 0) await esperar(ESPERA_MS);
  // A 1ª tentativa espera até 90 s: no plano gratuito o site dorme e leva ~1 min para acordar.
  const api = await medir("/api/saude", { tempoS: i === 0 ? 90 : 30, headers: { accept: "application/json" } });
  if (api.status === 200) {
    saude = api;
    tentativas.push({ api });
    break;
  }
  const { corpo: _c, ...pagina } = await medir("/", { tempoS: 30, headers: { accept: "text/html" } });
  tentativas.push({ api, pagina });
  if (pagina.status === 200) break; // site no ar; o problema é só a API
}
const primeira = tentativas[0]?.api ?? null;
const { disponivel, alerta: alertaDisponibilidade } = avaliarDisponibilidade(tentativas);

/* ── 2–4. Páginas, mídias e API (só com o site no ar) ── */
const paginas: Resposta[] = [];
const midias: Resposta[] = [];
let alertaApi: AlertaExterno | null = null;
if (disponivel) {
  for (const p of alvos.paginas) {
    const { corpo: _c, ...r } = await medir(p, { headers: { accept: "text/html" } });
    paginas.push(r);
  }
  for (const m of alvos.midias) {
    let r = await medir(m, { method: "HEAD" });
    if (r.status === 405 || r.status === 501) r = await medir(m, { headers: { range: "bytes=0-0" } });
    const { corpo: _c, ...semCorpo } = r;
    midias.push(semCorpo);
  }
  if (saude) {
    let corpo: unknown = null;
    try {
      corpo = JSON.parse(saude.corpo ?? "");
    } catch {
      /* corpo inválido → alerta abaixo */
    }
    alertaApi = avaliarApi(corpo, saude.status);
  }
}
const alertasPaginas = disponivel ? avaliarPaginas(paginas, LIMITES) : [];
const alertaMidias = disponivel ? avaliarMidias(midias) : null;

/* ── 5. Contadores do servidor ── */
let painel = "não configurado (crie o segredo PAINEL_TECNICO_TOKEN no Render e no GitHub)";
let contadoresLidos = false;
const alertasServidor: AlertaExterno[] = [];
let alertaPainel: AlertaExterno | null = null;
if (TOKEN && disponivel) {
  const r = await medir("/api/saude/detalhes", { headers: { authorization: `Bearer ${TOKEN}`, accept: "application/json" } });
  if (r.status === 200) {
    try {
      const d = JSON.parse(r.corpo ?? "") as { alertas?: { id: string; detalhe: string; origem?: string }[]; grupos?: { nome: string; valores: number[] }[]; processo?: { emSegundos?: number; memoriaMb?: number } };
      for (const a of d.alertas ?? []) if (a.origem === "servidor" && a.id in CATALOGO) alertasServidor.push(alertaExterno(a.id as IdAlerta, String(a.detalhe).slice(0, 300), "servidor"));
      const erros15 = (d.grupos ?? []).filter((g) => /Erros/.test(g.nome)).reduce((n, g) => n + (g.valores?.[0] ?? 0), 0);
      painel = `lidos — ${alertasServidor.length} alerta(s) interno(s), ${erros15} erro(s) em 15 min, ${d.processo?.memoriaMb ?? "?"} MB, no ar há ${Math.round((d.processo?.emSegundos ?? 0) / 60)} min`;
      contadoresLidos = true;
    } catch {
      painel = "resposta inválida de /api/saude/detalhes";
      alertaPainel = alertaExterno("monitoramento-incompleto", "A rota /api/saude/detalhes respondeu sem o JSON esperado.");
    }
  } else if (r.status === 404) {
    painel = "o site não tem PAINEL_TECNICO_TOKEN configurado (404)";
    alertaPainel = alertaExterno("monitoramento-incompleto", "O segredo PAINEL_TECNICO_TOKEN existe no GitHub mas não nas variáveis do Render: os contadores do servidor não puderam ser lidos.");
  } else if (r.status === 401) {
    painel = "token recusado (401)";
    alertaPainel = alertaExterno("monitoramento-incompleto", "O PAINEL_TECNICO_TOKEN do GitHub é diferente do configurado no Render: os contadores do servidor não puderam ser lidos.");
  } else {
    painel = `não consegui ler (status ${r.status || r.erro})`;
  }
} else if (TOKEN) {
  painel = "não lidos (site fora do ar)";
}

/* ── GitHub ── */
async function gh(caminho: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${GH_API}${caminho}`, {
    ...init,
    headers: { accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": AGENTE, ...(GH_TOKEN ? { authorization: `Bearer ${GH_TOKEN}` } : {}), ...(init.body ? { "content-type": "application/json" } : {}), ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(20_000),
  });
}

/* ── 6. Backup ── */
let backup = "não conferido (sem GITHUB_REPOSITORY)";
let backupAvaliado = false;
let alertaBackup: AlertaExterno | null = null;
if (REPO) {
  try {
    const w = await gh(`/repos/${REPO}/actions/workflows/backup-repositorio.yml`);
    const r = await gh(`/repos/${REPO}/actions/workflows/backup-repositorio.yml/runs?per_page=20`);
    if (w.ok && r.ok) {
      const estado = ((await w.json()) as { state?: string }).state ?? null;
      const execucoes = ((await r.json()) as { workflow_runs?: ExecucaoWorkflow[] }).workflow_runs ?? [];
      const s = avaliarBackup(estado, execucoes, Date.now(), LIMITES);
      alertaBackup = s.alerta;
      backup = s.resumo;
      backupAvaliado = true;
    } else backup = `não consegui consultar o GitHub (status ${w.status}/${r.status})`;
  } catch (e) {
    backup = `não consegui consultar o GitHub (${(e as Error).name})`;
  }
}

/* ── 7. Banco de dados ── */
// Sem o segredo próprio da rotina, vale o que o site conta de si em /api/saude (sem tamanho nem conexões).
let banco =
  bancoVistoPeloSite(saude?.corpo) ??
  "sem informação (o site não contou o estado do banco; para medir tamanho e conexões, crie o segredo BANCO_MONITORAMENTO_URL com um usuário só de leitura)";
let medidaBanco: MedidaBanco | null = null;
const LIMITE_MB = Number(env.SAUDE_BANCO_LIMITE_MB) || 1024;
if (env.BANCO_MONITORAMENTO_URL) {
  const { url, senha } = conexao(env.BANCO_MONITORAMENTO_URL);
  const sql = "select current_setting('max_connections')::int, (select count(*) from pg_stat_activity)::int, (pg_database_size(current_database()) / 1048576)::int";
  const inicio = performance.now();
  medidaBanco = await new Promise<MedidaBanco>((resolve) => {
    execFile(
      "psql",
      [url, "-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-c", sql],
      { timeout: 20_000, env: { ...process.env, PGPASSWORD: senha ?? "", PGCONNECT_TIMEOUT: "10", PGAPPNAME: "dt-saude-do-site" } },
      (erro, saida, stderr) => {
        const ms = Math.round(performance.now() - inicio);
        if (erro) return resolve({ ok: false, ms, erro: mascarar(String(stderr || erro.message).trim().split("\n")[0]).slice(0, 200) });
        const [maxConexoes, conexoes, tamanhoMb] = String(saida).trim().split("|").map(Number);
        resolve({ ok: true, ms, maxConexoes, conexoes, tamanhoMb });
      },
    );
  });
  banco = medidaBanco.ok ? `respondeu em ${medidaBanco.ms} ms — ${medidaBanco.conexoes}/${medidaBanco.maxConexoes} conexões, ${medidaBanco.tamanhoMb} MB de ${LIMITE_MB} MB` : `NÃO respondeu (${medidaBanco.erro})`;
}
const alertaBanco = avaliarBanco(medidaBanco, LIMITE_MB, LIMITES);

/* ── Junta tudo ── */
const rotina = juntar([alertaDisponibilidade], alertasPaginas, [alertaApi, alertaMidias, alertaPainel, alertaBackup, alertaBanco]);
const todos = juntar(rotina, alertasServidor);
const agora = Date.now();

/* Resumo desta rodada para o painel do site (só números e caminhos; alertas vistos aqui fora). */
if (TOKEN && disponivel) {
  const corpo = {
    ok: disponivel && !alertasPaginas.some((a) => a.id === "erros-no-servidor"),
    paginas: paginas.map(({ caminho, status, ms }) => ({ caminho, status, ms: Math.min(ms, 600_000) })),
    midias: midias.map(({ caminho, status }) => ({ caminho, status })),
    alertas: rotina.map((a) => a.id),
    ...(primeira ? { primeiraRespostaMs: Math.min(primeira.ms, 600_000) } : {}),
  };
  const r = await medir("/api/saude/verificacao", { method: "POST", headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" }, body: JSON.stringify(corpo) });
  if (r.status !== 204) console.warn(`Aviso: o painel não aceitou o resumo desta rodada (status ${r.status || r.erro}).`);
}

/* ── Alertas: Issues e webhook ── */
let falhasDeEntrega = 0;
const avisos: string[] = [];

async function avisar(texto: string) {
  if (!WEBHOOK) return;
  try {
    const r = await fetch(WEBHOOK, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: texto, content: texto, tipo: "monitoramento" }), signal: AbortSignal.timeout(15_000) });
    if (!r.ok) {
      falhasDeEntrega++;
      console.error(`Não consegui entregar o aviso no webhook (status ${r.status}).`);
    }
  } catch (e) {
    falhasDeEntrega++;
    console.error(`Não consegui entregar o aviso no webhook (${(e as Error).name}).`);
  }
}

async function garantirEtiqueta(nome: string, cor: string, descricao: string) {
  const r = await gh(`/repos/${REPO}/labels`, { method: "POST", body: JSON.stringify({ name: nome, color: cor, description: descricao }) });
  if (!r.ok && r.status !== 422) throw new Error(`etiqueta ${nome}: status ${r.status}`);
}

const usarIssues = !!(REPO && GH_TOKEN && env.SAUDE_SEM_ISSUES !== "1");
if (usarIssues) {
  try {
    const r = await gh(`/repos/${REPO}/issues?state=open&labels=${encodeURIComponent(ETIQUETA)}&per_page=100`);
    if (!r.ok) throw new Error(`listar Issues: status ${r.status}`);
    const abertas = (await r.json()) as IssueAberta[];
    // Sem como conferir nesta rodada → a Issue fica aberta (não fecha "resolvido" por falta de dado).
    const semAvaliacao = (id: string, etiquetas: string[]) =>
      (etiquetas.includes("origem:servidor") && !contadoresLidos) ||
      (!disponivel && ["erros-no-servidor", "lentidao-anormal", "midia-falhando", "falha-de-api", "monitoramento-incompleto"].includes(id)) ||
      ((id === "falha-de-backup" || id === "backup-atrasado") && !backupAvaliado) ||
      ((id === "banco-indisponivel" || id === "banco-no-limite") && !medidaBanco);
    const plano = planejarIssues(todos, abertas, agora, Number(env.SAUDE_LEMBRAR_H ?? 3), semAvaliacao);

    if (plano.abrir.length) await garantirEtiqueta(ETIQUETA, "e3141b", "Alerta aberto pela rotina Saúde do site");
    for (const a of plano.abrir) {
      await garantirEtiqueta(etiquetaDo(a.id), a.severidade === "critico" ? "e3141b" : "d08700", CATALOGO[a.id].titulo.slice(0, 100));
      await garantirEtiqueta(`origem:${a.origem}`, "8a8a87", a.origem === "servidor" ? "Visto pelos contadores do servidor" : "Visto pela rotina externa");
      const c = await gh(`/repos/${REPO}/issues`, { method: "POST", body: JSON.stringify({ title: `[Alerta] ${a.titulo}`, body: corpoDaIssue(a, agora, EXECUCAO), labels: [ETIQUETA, etiquetaDo(a.id), `origem:${a.origem}`] }) });
      if (!c.ok) throw new Error(`abrir Issue ${a.id}: status ${c.status}`);
      const issue = (await c.json()) as { number: number; html_url?: string };
      avisos.push(`aberta #${issue.number} ${a.id}`);
      await avisar(textoDoAvisoExterno(a, "ativo", issue.html_url));
    }
    for (const { issue, alerta } of plano.comentar) {
      const c = await gh(`/repos/${REPO}/issues/${issue}/comments`, { method: "POST", body: JSON.stringify({ body: `Ainda ativo em ${new Date(agora).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} (Brasília):\n\n> ${alerta.detalhe}${EXECUCAO ? `\n\nExecução: ${EXECUCAO}` : ""}` }) });
      if (!c.ok) throw new Error(`comentar Issue #${issue}: status ${c.status}`);
      avisos.push(`lembrete #${issue} ${alerta.id}`);
    }
    for (const { issue, id } of plano.fechar) {
      const c = await gh(`/repos/${REPO}/issues/${issue}/comments`, { method: "POST", body: JSON.stringify({ body: `Resolvido: a rotina deixou de ver o problema em ${new Date(agora).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} (Brasília).${EXECUCAO ? `\n\nExecução: ${EXECUCAO}` : ""}` }) });
      const f = await gh(`/repos/${REPO}/issues/${issue}`, { method: "PATCH", body: JSON.stringify({ state: "closed", state_reason: "completed" }) });
      if (!c.ok || !f.ok) throw new Error(`fechar Issue #${issue}: status ${c.status}/${f.status}`);
      avisos.push(`fechada #${issue} ${id}`);
      await avisar(textoDoAvisoExterno({ titulo: CATALOGO[id as IdAlerta]?.titulo ?? id }, "resolvido"));
    }
  } catch (e) {
    falhasDeEntrega++;
    console.error(`FALHA ao cuidar das Issues de alerta: ${(e as Error).message}`);
  }
} else if (todos.length && !WEBHOOK) {
  // Sem canal nenhum: a execução sai com erro, para o próprio GitHub avisar.
  falhasDeEntrega++;
  console.error("Há alertas e nenhum canal configurado (Issues desligadas e sem ALERTA_WEBHOOK_URL).");
} else if (WEBHOOK) {
  for (const a of todos) await avisar(textoDoAvisoExterno(a, "ativo"));
}

/* ── Resumo ── */
const resumo = resumoMarkdown({ quando: agora, site: SITE, primeira, paginas, midias, alertas: todos, backup, banco, painel }) + (avisos.length ? `\nIssues: ${avisos.join("; ")}\n` : "");
console.log(resumo);
if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, resumo);
console.log(`RESULTADO alertas=${todos.map((a) => a.id).join(",") || "nenhum"} entrega=${falhasDeEntrega ? "FALHOU" : "ok"}`);
process.exitCode = falhasDeEntrega ? 1 : 0;
