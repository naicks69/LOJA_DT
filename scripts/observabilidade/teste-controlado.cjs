/**
 * Teste controlado da observabilidade, SÓ no ambiente de demonstração (este computador):
 * sobe o site já compilado (npm run build) numa porta local com uma senha de teste e a simulação de
 * falhas ligada, um GitHub e um canal de avisos FALSOS (servidor local) e um PostgreSQL temporário.
 * Provoca falhas de propósito e confere se os registros, os alertas, as Issues e os avisos funcionam.
 *
 *   npm run build && npm run saude:teste-controlado -- [--saida relatorio.txt] [--evidencias pasta]
 *
 * Nada sai deste computador: o site no ar, o GitHub de verdade e o banco de produção não são tocados.
 */
const { spawn, execFileSync, spawnSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");

const RAIZ = path.resolve(__dirname, "..", "..");
const args = process.argv.slice(2);
const opc = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const SAIDA = opc("--saida");
const EVIDENCIAS = opc("--evidencias");
const P_SITE = 3331;
const P_MOCK = 3332;
const P_PG = 5544;
const SITE = `http://127.0.0.1:${P_SITE}`;
const MOCK = `http://127.0.0.1:${P_MOCK}`;
const TOKEN = crypto.randomBytes(33).toString("base64url"); // senha de teste, só deste teste
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "dt-observabilidade-"));
const LOG = path.join(DIR, "servidor.log");
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── Relatório ── */
const linhasRelatorio = [];
const escrever = (t = "") => {
  console.log(t);
  linhasRelatorio.push(t);
};
let ok = 0;
let falhas = 0;
function checar(nome, cond, detalhe = "") {
  if (cond) ok++;
  else falhas++;
  escrever(`  [${cond ? "OK" : "FALHOU"}] ${nome}${detalhe ? ` — ${detalhe}` : ""}`);
}
const secao = (t) => escrever(`\n${t}`);

/* ── GitHub, canal de avisos e "site lento" falsos ── */
const gh = { issues: [], comentarios: [], etiquetas: new Set(), falharCriacao: false, backup: { state: "active", runs: [] } };
const avisos = []; // { origem, text }
const proxyCfg = { atrasoMs: 0 };
const run = (horasAtras, conclusion, event = "schedule") => {
  const t = Date.now() - horasAtras * 3_600_000;
  return { status: "completed", conclusion, event, created_at: new Date(t).toISOString(), updated_at: new Date(t + 60_000).toISOString(), html_url: "https://github.com/dt/demo/actions/runs/1" };
};
gh.backup.runs = [run(3, "success")];

function corpoJson(req) {
  return new Promise((resolve) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => {
      try {
        resolve(b ? JSON.parse(b) : {});
      } catch {
        resolve({});
      }
    });
  });
}

const mock = http.createServer(async (req, res) => {
  const u = new URL(req.url, MOCK);
  const json = (s, o) => {
    res.writeHead(s, { "content-type": "application/json" });
    res.end(JSON.stringify(o));
  };
  if (u.pathname.startsWith("/site/")) {
    // "Site lento": repassa para o site de demonstração com atraso.
    await esperar(proxyCfg.atrasoMs);
    const destino = `${SITE}${u.pathname.slice(5)}${u.search}`;
    try {
      const headers = {};
      for (const k of ["accept", "authorization", "content-type", "range"]) if (req.headers[k]) headers[k] = req.headers[k];
      const r = await fetch(destino, { method: req.method, headers, body: req.method === "POST" ? JSON.stringify(await corpoJson(req)) : undefined, redirect: "manual" });
      const corpo = Buffer.from(await r.arrayBuffer());
      res.writeHead(r.status, { "content-type": r.headers.get("content-type") ?? "application/octet-stream" });
      res.end(req.method === "HEAD" ? undefined : corpo);
    } catch {
      res.writeHead(502);
      res.end();
    }
    return;
  }
  if (u.pathname.startsWith("/webhook/")) {
    const b = await corpoJson(req);
    avisos.push({ origem: u.pathname.split("/")[2], text: String(b.text ?? ""), corpo: b });
    return json(200, { ok: true });
  }
  const m = u.pathname.match(/^\/gh\/repos\/dt\/demo\/(.*)$/);
  if (!m || req.headers.authorization !== "Bearer token-de-teste-github") return json(404, { message: "Not Found" });
  const rota = m[1];
  if (rota === "labels" && req.method === "POST") {
    const b = await corpoJson(req);
    if (gh.etiquetas.has(b.name)) return json(422, { message: "already_exists" });
    gh.etiquetas.add(b.name);
    return json(201, b);
  }
  if (rota === "issues" && req.method === "GET") {
    const et = u.searchParams.get("labels");
    return json(200, gh.issues.filter((i) => i.state === "open" && i.labels.some((l) => l.name === et)));
  }
  if (rota === "issues" && req.method === "POST") {
    if (gh.falharCriacao) return json(500, { message: "erro simulado" });
    const b = await corpoJson(req);
    const i = { number: gh.issues.length + 1, title: b.title, body: b.body, labels: b.labels.map((name) => ({ name })), state: "open", updated_at: new Date().toISOString(), html_url: `https://github.com/dt/demo/issues/${gh.issues.length + 1}` };
    gh.issues.push(i);
    return json(201, i);
  }
  let mm;
  if ((mm = rota.match(/^issues\/(\d+)\/comments$/)) && req.method === "POST") {
    const b = await corpoJson(req);
    const i = gh.issues.find((x) => x.number === Number(mm[1]));
    gh.comentarios.push({ issue: Number(mm[1]), body: b.body });
    if (i) i.updated_at = new Date().toISOString();
    return json(201, { id: gh.comentarios.length });
  }
  if ((mm = rota.match(/^issues\/(\d+)$/)) && req.method === "PATCH") {
    const b = await corpoJson(req);
    const i = gh.issues.find((x) => x.number === Number(mm[1]));
    if (i) i.state = b.state;
    return json(200, i ?? {});
  }
  if (rota === "actions/workflows/backup-repositorio.yml") return json(200, { state: gh.backup.state });
  if (rota.startsWith("actions/workflows/backup-repositorio.yml/runs")) return json(200, { workflow_runs: gh.backup.runs });
  return json(404, { message: "Not Found" });
});

/* ── Site de demonstração ── */
let site = null;
function subirSite() {
  const fd = fs.openSync(LOG, "a");
  site = spawn(process.execPath, [require.resolve("next/dist/bin/next", { paths: [RAIZ] }), "start", "-p", String(P_SITE), "-H", "127.0.0.1"], {
    cwd: RAIZ,
    detached: true,
    stdio: ["ignore", fd, fd],
    env: {
      ...process.env,
      NODE_ENV: "production",
      PAINEL_TECNICO_TOKEN: TOKEN,
      OBSERVABILIDADE_SIMULACAO: "1",
      OBSERVABILIDADE_INTERVALO_S: "3",
      ALERTA_WEBHOOK_URL: `${MOCK}/webhook/servidor`,
    },
  });
  return esperarAte(async () => (await pedir("/api/saude")).status === 200, 30_000);
}
async function derrubarSite() {
  if (!site) return;
  try {
    process.kill(-site.pid, "SIGTERM");
  } catch {}
  site = null;
  await esperarAte(async () => (await pedir("/api/saude")).status === 0, 15_000);
}

async function pedir(caminho, init = {}) {
  try {
    const r = await fetch(`${SITE}${caminho}`, { redirect: "manual", ...init, signal: AbortSignal.timeout(20_000) });
    const texto = await r.text();
    let json = null;
    try {
      json = JSON.parse(texto);
    } catch {}
    return { status: r.status, headers: r.headers, texto, json };
  } catch {
    return { status: 0, headers: new Headers(), texto: "", json: null };
  }
}
async function esperarAte(fn, ms) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    if (await fn()) return true;
    await esperar(300);
  }
  return false;
}
const log = () => (fs.existsSync(LOG) ? fs.readFileSync(LOG, "utf8") : "");
const linhasLog = () =>
  log()
    .split("\n")
    .map((l) => {
      const i = l.indexOf("{");
      try {
        return i >= 0 ? JSON.parse(l.slice(i)) : null;
      } catch {
        return null;
      }
    })
    .filter((o) => o && o.evento);
const bearer = { authorization: `Bearer ${TOKEN}` };
const basic = (senha) => ({ authorization: `Basic ${Buffer.from(`dt:${senha}`).toString("base64")}` });
const detalhes = async () => (await pedir("/api/saude/detalhes", { headers: bearer })).json;
const idsAlertas = async () => ((await detalhes())?.alertas ?? []).map((a) => a.id).sort();
const simular = (falha, ms) => pedir("/api/saude/simular", { method: "POST", headers: { ...bearer, "content-type": "application/json" }, body: JSON.stringify({ falha, ms }) });

/* ── Rotina externa (processo separado, sem travar o GitHub falso que roda aqui) ── */
function rotina(extra = {}) {
  const resumo = path.join(DIR, `resumo-${Date.now()}.md`);
  return new Promise((resolve) => {
    const filho = spawn(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(RAIZ, "scripts/observabilidade/verificar-saude.ts")], {
      cwd: RAIZ,
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        SITE_URL: SITE,
        PAINEL_TECNICO_TOKEN: TOKEN,
        GITHUB_TOKEN: "token-de-teste-github",
        GITHUB_REPOSITORY: "dt/demo",
        GITHUB_API_URL: `${MOCK}/gh`,
        ALERTA_WEBHOOK_URL: `${MOCK}/webhook/rotina`,
        GITHUB_STEP_SUMMARY: resumo,
        SAUDE_ESPERA_S: "1",
        ...extra,
      },
    });
    let saida = "";
    filho.stdout.on("data", (c) => (saida += c));
    filho.stderr.on("data", (c) => (saida += c));
    const limite = setTimeout(() => filho.kill("SIGKILL"), 240_000);
    filho.on("close", (codigo) => {
      clearTimeout(limite);
      const alertas = (saida.match(/RESULTADO alertas=(\S+)/)?.[1] ?? "?").split(",").filter((x) => x && x !== "nenhum").sort();
      resolve({ codigo, saida, alertas, resumo: fs.existsSync(resumo) ? fs.readFileSync(resumo, "utf8") : "" });
    });
  });
}
const abertas = () => gh.issues.filter((i) => i.state === "open").map((i) => i.labels.find((l) => l.name.startsWith("alerta:")).name.slice(7)).sort();

/* ── PostgreSQL temporário ── */
const PG = { bin: (fs.readdirSync("/usr/lib/postgresql").sort().map((v) => `/usr/lib/postgresql/${v}/bin`).filter((b) => fs.existsSync(`${b}/initdb`)).at(-1)), dir: null, senha: crypto.randomBytes(18).toString("base64url") };
const comoPg = (cmd, a) => execFileSync(process.getuid() === 0 ? "runuser" : cmd, process.getuid() === 0 ? ["-u", "postgres", "--", cmd, ...a] : a, { stdio: "pipe" });
function subirBanco() {
  if (!PG.bin) return false;
  PG.dir = fs.mkdtempSync("/tmp/dt-obs-pg-");
  const pw = path.join(PG.dir, "pw");
  fs.writeFileSync(pw, PG.senha);
  if (process.getuid() === 0) execFileSync("chown", ["-R", "postgres", PG.dir]);
  comoPg(`${PG.bin}/initdb`, ["-D", `${PG.dir}/dados`, "-U", "postgres", `--pwfile=${pw}`, "--auth=scram-sha-256", "-E", "UTF8", "--locale=C.UTF-8"]);
  comoPg(`${PG.bin}/pg_ctl`, ["-D", `${PG.dir}/dados`, "-l", `${PG.dir}/pg.log`, "-w", "-o", `-p ${P_PG} -k ${PG.dir} -c listen_addresses=127.0.0.1`, "start"]);
  execFileSync("psql", [`postgresql://postgres@127.0.0.1:${P_PG}/postgres`, "-X", "-q", "-c", `create role monitor login password '${PG.senha}'`], { env: { ...process.env, PGPASSWORD: PG.senha }, stdio: "pipe" });
  return true;
}
function derrubarBanco() {
  if (PG.dir && fs.existsSync(`${PG.dir}/dados/postmaster.pid`)) comoPg(`${PG.bin}/pg_ctl`, ["-D", `${PG.dir}/dados`, "-m", "fast", "stop"]);
}

/* ── Roteiro ── */
async function principal() {
  escrever("TESTE CONTROLADO DA OBSERVABILIDADE — DT Log");
  escrever(`Quando: ${new Date().toISOString()} · Node ${process.version} · ambiente de demonstração em ${SITE} (este computador)`);
  escrever("Senha do painel: gerada na hora só para este teste (não aparece neste relatório).");
  escrever(`Commit: ${execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: RAIZ }).toString().trim()} (+ alterações locais desta entrega)`);
  if (!fs.existsSync(path.join(RAIZ, ".next/BUILD_ID"))) throw new Error("Rode `npm run build` antes.");
  await new Promise((r) => mock.listen(P_MOCK, "127.0.0.1", r));

  secao("A. Subida do servidor");
  checar("site de demonstração no ar (/api/saude 200)", await subirSite());
  const s = await pedir("/api/saude");
  checar("sinal de vida público só diz status, versão e tempo no ar", s.json?.status === "ok" && Object.keys(s.json).sort().join() === "noArHaSegundos,status,versao", JSON.stringify(s.json));
  checar("sinal de vida sem cache e fora dos buscadores", s.headers.get("cache-control") === "no-store" && /noindex/.test(s.headers.get("x-robots-tag") ?? ""));
  checar("linha de início do servidor no log", linhasLog().some((l) => l.evento === "servidor" && l.tipo === "inicio"));

  secao("B. Painel técnico restrito");
  let r = await pedir("/admin/saude");
  checar("sem senha: 401 com pedido de senha do navegador", r.status === 401 && /^Basic /.test(r.headers.get("www-authenticate") ?? ""), `status ${r.status}`);
  r = await pedir("/admin/saude", { headers: basic("senha-errada") });
  checar("senha errada: 401", r.status === 401);
  checar("senha errada registrada (painel_acesso_negado, sem a senha no log)", linhasLog().some((l) => l.tipo === "painel_acesso_negado" && l.via === "basic") && !log().includes("senha-errada"));
  r = await pedir("/admin/saude", { headers: basic(TOKEN) });
  checar("senha certa: 200 com o painel", r.status === 200 && r.texto.includes("DT Log · Painel técnico"), `status ${r.status}`);
  checar("painel sem cache, fora dos buscadores e sem script", r.headers.get("cache-control") === "no-store" && /noindex/.test(r.headers.get("x-robots-tag") ?? "") && !/<script\b/i.test(r.texto));
  checar("painel separado da loja (sem cabeçalho, sacola ou rodapé da loja)", !/Sacola|Favoritos|dtlog@/i.test(r.texto));
  checar("resto da área administrativa continua bloqueado (404)", (await pedir("/admin/produtos", { headers: basic(TOKEN) })).status === 404);
  checar("detalhes da API: sem token 401, com Basic 401, com Bearer 200", (await pedir("/api/saude/detalhes")).status === 401 && (await pedir("/api/saude/detalhes", { headers: basic(TOKEN) })).status === 401 && (await pedir("/api/saude/detalhes", { headers: bearer })).status === 200);
  checar("simulação exige token mesmo ligada", (await pedir("/api/saude/simular", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status === 401);

  secao("C. Linha de base: rotina externa com tudo normal");
  let x = await rotina();
  checar("rotina sem alertas e saída 0", x.codigo === 0 && x.alertas.length === 0, `alertas: ${x.alertas.join(",") || "nenhum"}`);
  checar("nenhuma Issue aberta", gh.issues.length === 0);
  checar("resumo da execução gerado (GITHUB_STEP_SUMMARY)", x.resumo.includes("Tudo normal") && x.resumo.includes("| /armacoes | 200 |"));
  checar("resumo da rodada aceito pelo painel", ((await detalhes())?.verificacoes ?? []).length === 1);

  secao("D. Erros de frontend e mídia quebrada (navegador de verdade)");
  const { chromium } = require("playwright");
  const nav = await chromium.launch();
  const pag = await nav.newPage();
  await pag.goto(`${SITE}/`, { waitUntil: "load" });
  await pag.evaluate(() => {
    for (let i = 1; i <= 6; i++) setTimeout(() => { throw new Error(`Falha simulada de teste numero ${i}`); }, 20 * i);
    const img = document.createElement("img");
    img.src = "/media/arquivo-que-nao-existe-teste.webp";
    img.alt = "";
    document.body.appendChild(img);
  });
  await esperar(1500);
  await pag.goto(`${SITE}/armacoes`, { waitUntil: "load" }); // troca de página descarrega a fila de relatos
  await esperarAte(async () => linhasLog().filter((l) => l.tipo === "erro_frontend").length >= 6, 15_000);
  const erros = linhasLog().filter((l) => l.tipo === "erro_frontend");
  checar("6 erros de JavaScript chegaram ao log (erro_frontend, nível erro)", erros.length >= 6 && erros.every((l) => l.nivel === "erro"), `${erros.length} linhas`);
  checar("linha tem contexto técnico: página, versão, aparelho, mensagem", erros[0] && erros[0].rota === "/" && erros[0].aparelho && erros[0].versaoServidor && /Falha simulada/.test(erros[0].mensagem ?? ""), JSON.stringify(erros[0] ?? {}).slice(0, 220));
  checar("foto quebrada chegou ao log (recurso_falhou/imagem)", linhasLog().some((l) => l.tipo === "recurso_falhou" && l.detalhe === "imagem" && /arquivo-que-nao-existe/.test(l.alvo ?? "")));
  const okD = await esperarAte(async () => (await idsAlertas()).includes("aumento-de-erros"), 12_000);
  checar("alerta \"aumento-de-erros\" ativo nos contadores", okD);
  checar("alerta registrado no log (evento alerta, ativo, nível aviso)", linhasLog().some((l) => l.evento === "alerta" && l.tipo === "aumento-de-erros" && l.situacao === "ativo" && l.nivel === "aviso"));
  checar("aviso imediato do servidor no canal (webhook)", await esperarAte(async () => avisos.some((a) => a.origem === "servidor" && /Aumento de erros/.test(a.text)), 5000));

  secao("E. Erro do servidor e falha de API");
  const codigos = [];
  for (let i = 0; i < 5; i++) codigos.push((await simular("erro-servidor")).status);
  checar("rota que lança erro responde 500 sem detalhes internos", codigos.every((c) => c === 500), codigos.join(","));
  await esperarAte(async () => linhasLog().filter((l) => l.tipo === "erro_servidor").length >= 1, 5000);
  const es = linhasLog().filter((l) => l.tipo === "erro_servidor");
  checar("erro_servidor no log com rota, tipo de rota e identificador", es.length >= 1 && es[0].rota === "/api/saude/simular" && es[0].detalhe === "route" && es[0].nivel === "erro", JSON.stringify(es[0] ?? {}).slice(0, 220));
  checar("alertas \"erros-no-servidor\" e \"falha-de-api\" ativos", await esperarAte(async () => { const a = await idsAlertas(); return a.includes("erros-no-servidor") && a.includes("falha-de-api"); }, 10_000));
  checar("alerta crítico registrado com nível critico", linhasLog().some((l) => l.evento === "alerta" && l.tipo === "erros-no-servidor" && l.nivel === "critico"));
  checar("aviso CRÍTICO no canal", await esperarAte(async () => avisos.some((a) => a.origem === "servidor" && /CRÍTICO — Erros no servidor/.test(a.text)), 5000));

  secao("F. Tentativas com senha errada");
  for (let i = 0; i < 10; i++) await pedir("/api/saude/detalhes", { headers: { authorization: `Bearer tentativa-errada-${i}` } });
  checar("alerta \"falhas-de-autenticacao\" ativo", await esperarAte(async () => (await idsAlertas()).includes("falhas-de-autenticacao"), 10_000));
  checar("nenhuma senha tentada aparece no log", !/tentativa-errada/.test(log()));

  secao("G. Servidor engasgando (lentidão no servidor)");
  let maiorP99 = 0;
  for (let i = 0; i < 5; i++) {
    await simular("engasgo", 2000);
    await esperar(1100);
    maiorP99 = Math.max(maiorP99, (await detalhes())?.processo?.atrasoP99Ms ?? 0);
  }
  checar("atraso do servidor medido pela amostragem (p99 acima de 300 ms)", maiorP99 > 300, `maior p99 = ${maiorP99} ms`);
  checar("alerta \"lentidao-anormal\" ativo (servidor engasgando)", await esperarAte(async () => (await detalhes())?.alertas?.some((a) => a.id === "lentidao-anormal" && /engasgando/.test(a.detalhe)), 10_000));

  secao("H. Rotina externa leva os alertas do servidor para Issues");
  x = await rotina();
  const esperados = ["aumento-de-erros", "erros-no-servidor", "falha-de-api", "falhas-de-autenticacao", "lentidao-anormal"];
  checar("rotina leu os 5 alertas do servidor", esperados.every((id) => x.alertas.includes(id)), x.alertas.join(","));
  checar("uma Issue por alerta, com etiquetas", esperados.every((id) => abertas().includes(id)) && gh.issues.every((i) => i.labels.some((l) => l.name === "alerta-monitoramento") && i.labels.some((l) => l.name === "origem:servidor")), abertas().join(","));
  checar("Issue não leva senha, IP nem dado de cliente", gh.issues.every((i) => !i.body.includes(TOKEN) && !/@|\b\d{1,3}(\.\d{1,3}){3}\b/.test(i.body)));
  checar("avisos da rotina no canal", avisos.filter((a) => a.origem === "rotina" && /ALERTA/.test(a.text)).length >= 5);
  const n = gh.issues.length;
  const lembretes = () => gh.comentarios.filter((c) => /^Ainda ativo/.test(c.body)).length;
  x = await rotina();
  checar("segunda rodada não duplica Issues nem lembra antes de 3 h", gh.issues.length === n && lembretes() === 0);
  const ativasAgora = abertas().length;
  x = await rotina({ SAUDE_LEMBRAR_H: "0" });
  checar("lembrete: com o prazo vencido, comenta \"Ainda ativo\" em cada Issue aberta", gh.issues.length === n && lembretes() >= Math.min(ativasAgora, abertas().length) && lembretes() > 0, `${lembretes()} lembretes`);

  if (EVIDENCIAS) {
    const ctx = await nav.newContext({ httpCredentials: { username: "dt", password: TOKEN }, viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
    const p2 = await ctx.newPage();
    await p2.goto(`${SITE}/admin/saude`, { waitUntil: "load" });
    await p2.screenshot({ path: path.join(EVIDENCIAS, "painel-tecnico-demonstracao.png"), fullPage: true });
    await ctx.close();
    escrever("  (captura do painel com os alertas simulados: painel-tecnico-demonstracao.png)");
  }

  secao("I. Logs sem dados sensíveis");
  const sensivel = await pedir("/api/monitoramento", {
    method: "POST",
    headers: { "content-type": "application/json", origin: SITE },
    body: JSON.stringify({ eventos: [{ tipo: "erro_frontend", rota: "/checkout?email=cliente@exemplo.com", mensagem: "Falha para cliente@exemplo.com cpf 123.456.789-09 cartao 4111 1111 1111 1111 Bearer eyJabc.def.ghi senha=Segredo123", aparelho: "celular" }] }),
  });
  checar("relato com dados sensíveis aceito (204)", sensivel.status === 204, `status ${sensivel.status}`);
  await esperar(300);
  const tudo = log();
  for (const [o, t] of [["e-mail", "cliente@exemplo.com"], ["CPF", "123.456.789-09"], ["cartão", "4111 1111"], ["token Bearer", "eyJabc"], ["senha", "Segredo123"], ["senha do painel", TOKEN]]) checar(`log sem ${o}`, !tudo.includes(t));
  checar("nenhum IP nas linhas de evento", !/\b\d{1,3}(\.\d{1,3}){3}\b|"ip":/.test(JSON.stringify(linhasLog())));
  checar("todas as linhas JSON têm evento, nível, horário, serviço e versão", linhasLog().every((l) => l.evento && l.nivel && l.em && l.servico === "site" && l.versaoServidor));
  await nav.close();

  secao("J. Reinício do servidor: alertas do servidor resolvidos e Issues fechadas");
  await derrubarSite();
  checar("site de demonstração subiu de novo (contadores zerados)", await subirSite());
  x = await rotina();
  checar("rotina sem alertas", x.alertas.length === 0, x.alertas.join(",") || "nenhum");
  checar("todas as Issues fechadas, cada uma com comentário \"Resolvido\"", abertas().length === 0 && gh.issues.every((i) => gh.comentarios.some((c) => c.issue === i.number && /^Resolvido/.test(c.body))), `${gh.issues.length} Issues`);
  checar("aviso de resolvido no canal", avisos.some((a) => a.origem === "rotina" && /Resolvido/.test(a.text)));

  secao("K. Site lento visto de fora");
  proxyCfg.atrasoMs = 1300;
  x = await rotina({ SITE_URL: `${MOCK}/site`, SAUDE_PAGINA_LENTA_MS: "1000" });
  checar("alerta \"lentidao-anormal\" pela rotina (páginas acima do limite)", x.alertas.includes("lentidao-anormal") && /páginas acima de 1 s/.test(x.saida));
  proxyCfg.atrasoMs = 0;
  x = await rotina();
  checar("sem atraso, alerta resolvido e Issue fechada", !x.alertas.includes("lentidao-anormal") && !abertas().includes("lentidao-anormal"));

  secao("L. Mídia sem carregar");
  const alvos = path.join(DIR, "alvos-teste.json");
  fs.writeFileSync(alvos, JSON.stringify({ paginas: ["/"], midias: ["/icon.svg", "/media/arquivo-que-nao-existe-teste.webp", "/politica-de-privacidade"] }));
  x = await rotina({ SAUDE_ALVOS: alvos });
  checar("alerta \"midia-falhando\" com as 2 mídias ruins (404 e página no lugar de imagem)", x.alertas.includes("midia-falhando") && /2 de 3 mídias/.test(x.saida));
  await esperar(4000); // uma amostragem do servidor depois do resumo da rodada
  checar("painel mostra o alerta da rotina, sem o servidor repetir o aviso no canal", (await idsAlertas()).includes("midia-falhando") && !avisos.some((a) => a.origem === "servidor" && /Fotos ou vídeos/.test(a.text)));
  x = await rotina();
  checar("mídias certas: alerta resolvido", !abertas().includes("midia-falhando"));

  secao("M. Backup");
  gh.backup.runs = [run(2, "failure"), run(26, "success")];
  x = await rotina();
  checar("última execução com falha: \"falha-de-backup\" (crítico)", x.alertas.includes("falha-de-backup") && abertas().includes("falha-de-backup"));
  gh.backup.runs = [run(40, "success")];
  x = await rotina();
  checar("último sucesso há 40 h: \"backup-atrasado\" e a falha anterior fechada", x.alertas.includes("backup-atrasado") && !abertas().includes("falha-de-backup"));
  gh.backup.state = "disabled_inactivity";
  x = await rotina();
  checar("rotina de backup desligada pelo GitHub: continua \"backup-atrasado\"", x.alertas.includes("backup-atrasado") && /desligada/.test(x.saida));
  gh.backup = { state: "active", runs: [run(1, "success")] };
  x = await rotina();
  checar("backup em dia: resolvido", !abertas().some((id) => id.startsWith("backup") || id === "falha-de-backup"));

  secao("N. Banco de dados (PostgreSQL temporário, usuário sem permissão de escrita)");
  if (subirBanco()) {
    const url = `postgresql://monitor:${PG.senha}@127.0.0.1:${P_PG}/postgres`;
    x = await rotina({ BANCO_MONITORAMENTO_URL: url });
    checar("banco respondeu: sem alerta e medidas no resumo", !x.alertas.some((a) => a.startsWith("banco")) && /respondeu em \d+ ms — \d+\/\d+ conexões/.test(x.saida));
    x = await rotina({ BANCO_MONITORAMENTO_URL: url, SAUDE_BANCO_LIMITE_MB: "5" });
    checar("espaço perto do limite: \"banco-no-limite\"", x.alertas.includes("banco-no-limite"));
    derrubarBanco();
    x = await rotina({ BANCO_MONITORAMENTO_URL: url });
    checar("banco parado: \"banco-indisponivel\" (crítico)", x.alertas.includes("banco-indisponivel") && abertas().includes("banco-indisponivel"));
    checar("senha do banco não aparece na saída nem nas Issues", !x.saida.includes(PG.senha) && gh.issues.every((i) => !i.body.includes(PG.senha)));
    x = await rotina();
    checar("sem banco configurado, a Issue do banco fica aberta (não dá para dizer que resolveu)", abertas().includes("banco-indisponivel"));
    gh.issues.filter((i) => i.state === "open").forEach((i) => (i.state = "closed"));
  } else checar("PostgreSQL disponível neste computador", false, "pulei o cenário do banco");

  secao("O. Senha do painel diferente entre GitHub e Render");
  x = await rotina({ PAINEL_TECNICO_TOKEN: "outra-senha-qualquer-com-mais-de-32-caracteres" });
  checar("alerta \"monitoramento-incompleto\"", x.alertas.includes("monitoramento-incompleto") && /token recusado/.test(x.saida));
  x = await rotina();
  checar("senha certa: resolvido", !abertas().includes("monitoramento-incompleto"));

  secao("P. Site fora do ar");
  await derrubarSite();
  x = await rotina();
  checar("alerta \"site-indisponivel\" (crítico) depois de 3 tentativas", x.alertas.includes("site-indisponivel") && /3 tentativa/.test(x.saida) && abertas().includes("site-indisponivel"));
  checar("aviso CRÍTICO no canal", avisos.some((a) => a.origem === "rotina" && /CRÍTICO — Site indisponível/.test(a.text)));
  checar("Issue criada com severidade e procedimento", gh.issues.some((i) => i.state === "open" && /Site indisponível\*\* \(crítico\)/.test(i.body) && /OBSERVABILIDADE\.md/.test(i.body)));
  await subirSite();
  x = await rotina();
  checar("site de volta: Issue fechada e aviso de resolvido", !abertas().includes("site-indisponivel") && avisos.some((a) => /Resolvido — Site indisponível/.test(a.text)));

  secao("Q. Falha na entrega do alerta");
  gh.falharCriacao = true;
  await derrubarSite();
  x = await rotina();
  checar("GitHub recusou a Issue: a rotina sai com código 1 (a execução fica vermelha e o GitHub avisa)", x.codigo === 1 && /FALHA ao cuidar das Issues/.test(x.saida));
  gh.falharCriacao = false;
  await subirSite();

  secao("R. Diagnóstico pelos logs");
  const relatorioMd = path.join(DIR, "diagnostico.md");
  const d = spawnSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(RAIZ, "scripts/observabilidade/diagnosticar.ts"), LOG, "--saida", relatorioMd, "--site", SITE], { encoding: "utf8" });
  const md = fs.existsSync(relatorioMd) ? fs.readFileSync(relatorioMd, "utf8") : "";
  checar("relatório gerado", d.status === 0 && md.length > 500, d.stdout.trim());
  for (const p of ["Onde ocorreu", "Operação afetada", "É recorrente?", "Impacto para o usuário", "Como reproduzir", "Como corrigir"]) checar(`relatório responde "${p}"`, md.includes(`**${p}`));
  checar("relatório aponta o erro do servidor na API simulada", /Erro no servidor ao responder uma API — \/api\/saude\/simular/.test(md));
  checar("relatório lista alertas e reinícios", /COMEÇOU: \*\*Erros no servidor\*\*/.test(md) && /início\(s\)/.test(md));
  if (EVIDENCIAS) fs.copyFileSync(relatorioMd, path.join(EVIDENCIAS, "diagnostico-exemplo-2026-12-15.md"));

  secao("Resumo");
  escrever(`  ${ok} verificações OK, ${falhas} falharam.`);
  escrever(`  Issues abertas no GitHub falso: ${gh.issues.length} · comentários: ${gh.comentarios.length} · avisos no canal falso: ${avisos.length} (${avisos.filter((a) => a.origem === "servidor").length} do servidor, ${avisos.filter((a) => a.origem === "rotina").length} da rotina)`);
  escrever(`  Linhas de log do servidor: ${linhasLog().length} (${[...new Set(linhasLog().map((l) => l.evento))].join(", ")})`);
}

principal()
  .catch((e) => {
    falhas++;
    escrever(`ERRO no roteiro: ${e.stack ?? e}`);
  })
  .finally(async () => {
    await derrubarSite().catch(() => {});
    try {
      derrubarBanco();
    } catch {}
    mock.close();
    if (SAIDA) fs.writeFileSync(SAIDA, linhasRelatorio.join("\n") + "\n");
    console.log(`\nArquivos do teste (log do servidor, resumos): ${DIR}`);
    process.exit(falhas ? 1 : 0);
  });
