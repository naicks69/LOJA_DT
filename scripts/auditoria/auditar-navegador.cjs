/**
 * Auditoria geral no navegador (Chromium/Playwright) — ver docs/AUDITORIA-GERAL.md.
 *
 * Só LÊ o site: abre as páginas, abre e fecha menus, busca, sacola e filtros, navega pelo teclado.
 * Não compra, não envia formulário, não grava nada no servidor. Pode rodar no site publicado.
 *
 * Confere, em celular, tablet e computador:
 *   - erros no console e falhas de JavaScript;
 *   - rolagem lateral (conteúdo mais largo que a tela), também em 320 px;
 *   - acessibilidade com o axe-core (regras WCAG 2.0/2.1/2.2 A e AA), nas páginas e com menus abertos;
 *   - alvos de toque menores que 24 × 24 px no celular (WCAG 2.2, critério 2.5.8);
 *   - teclado: link "Pular para o conteúdo", foco visível, Esc fecha o que abriu e o foco volta.
 *
 * Uso:
 *   node scripts/auditoria/auditar-navegador.cjs http://localhost:3400 [--json saida.json]
 *
 * O axe-core não é dependência do projeto. Para a parte de acessibilidade, baixe-o fora do projeto e
 * informe o caminho do arquivo axe.min.js:
 *   mkdir -p /tmp/axe && cd /tmp/axe && npm pack axe-core@4 && tar xzf axe-core-*.tgz
 *   AXE_CORE=/tmp/axe/package/axe.min.js node scripts/auditoria/auditar-navegador.cjs http://localhost:3400
 * Sem AXE_CORE, a auditoria roda o resto e avisa que pulou a acessibilidade automática.
 * O Playwright também não é dependência do projeto: usa o que estiver instalado na máquina.
 */
const fs = require("node:fs");
const { chromium } = require("playwright");

const args = process.argv.slice(2);
const BASE = (args.find((a) => /^https?:\/\//.test(a)) || "http://localhost:3400").replace(/\/$/, "");
const iJson = args.indexOf("--json");
const SAIDA_JSON = iJson >= 0 ? args[iJson + 1] : null;
const AXE = process.env.AXE_CORE && fs.existsSync(process.env.AXE_CORE) ? fs.readFileSync(process.env.AXE_CORE, "utf8") : null;

const TELAS = {
  celular: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  tablet: { viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  computador: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const LARGURAS_ROLAGEM = [320, 360, 1024, 1280, 1920];

/** Páginas fora do sitemap que também precisam funcionar. */
const EXTRAS = [
  "/sobre",
  "/materiais",
  "/editorial",
  "/editorial/modelo-de-artigo",
  "/atendimento",
  "/politica-de-privacidade",
  "/termos-de-uso",
  "/politica-de-cookies",
  "/trocas-e-devolucoes",
  "/politica-de-entrega",
  "/garantia",
  "/sacola",
  "/checkout",
  "/conta",
  "/favoritos",
  "/armacoes?demonstracao=1",
  "/produto/demonstracao-01",
  "/pagina-que-nao-existe",
];

const problemas = [];
const avisos = [];
const porPagina = [];
const regrasAxe = new Map(); // id -> { impacto, ajuda, paginas: Set, exemplos: [] }

function problema(onde, texto) {
  problemas.push(`${onde}: ${texto}`);
}
function aviso(onde, texto) {
  avisos.push(`${onde}: ${texto}`);
}

async function paginasDoSitemap() {
  try {
    const r = await fetch(`${BASE}/sitemap.xml`);
    const xml = await r.text();
    return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  } catch {
    return ["/"];
  }
}

/** Aviso de cookies já respondido (recusou o opcional), para a faixa não cobrir a página. */
async function contexto(browser, tela, { consentimento = true } = {}) {
  const opcoes = typeof tela === "string" ? TELAS[tela] : tela;
  const ctx = await browser.newContext({ ...opcoes, locale: "pt-BR", reducedMotion: "reduce" });
  if (consentimento) {
    await ctx.addInitScript(() => {
      try {
        const agora = new Date().toISOString();
        localStorage.setItem(
          "dt-consentimento",
          JSON.stringify({ formato: 1, id: "auditoria", versaoPolitica: 1, criadoEm: agora, atualizadoEm: agora, metodo: "recusar-nao-essenciais", escolhas: { analise: false, marketing: false }, historico: [] }),
        );
      } catch {}
    });
  }
  // Os relatos de falha do próprio site ficam fora: a auditoria não grava nada no servidor.
  await ctx.route("**/api/monitoramento", (r) => r.fulfill({ status: 204, body: "" }));
  return ctx;
}

/**
 * Espera as animações de entrada terminarem (até 4 s): um texto no meio do esmaecimento tem contraste
 * menor que o final e daria falso alarme. Animações sem fim (esqueletos de carregamento) não contam.
 */
async function esperarAnimacoes(page) {
  await page
    .waitForFunction(
      () => document.getAnimations().filter((a) => a.playState === "running" && a.effect && a.effect.getComputedTiming().iterations !== Infinity).length === 0,
      null,
      { timeout: 4000, polling: 100 },
    )
    .catch(() => undefined);
}

async function abrir(page, caminho) {
  const erros = [];
  const onConsole = (m) => {
    if (m.type() === "error") erros.push(m.text().slice(0, 200));
  };
  const onErro = (e) => erros.push(`JS: ${String(e.message).slice(0, 200)}`);
  page.on("console", onConsole);
  page.on("pageerror", onErro);
  const resp = await page.goto(BASE + caminho, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(300);
  await esperarAnimacoes(page);
  page.off("console", onConsole);
  page.off("pageerror", onErro);
  return { status: resp ? resp.status() : 0, erros };
}

async function rolagemLateral(page) {
  return page.evaluate(() => {
    const largura = document.documentElement.clientWidth;
    const total = document.documentElement.scrollWidth;
    if (total <= largura + 1) return null;
    // Quem passa da borda (para saber o que corrigir).
    const culpados = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > largura + 1 && getComputedStyle(el).position !== "fixed") {
        culpados.push(`${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}.${String(el.className).split(" ").slice(0, 2).join(".")}`);
        if (culpados.length >= 3) break;
      }
    }
    return `${total - largura}px a mais (${culpados.join(", ")})`;
  });
}

async function axe(page, onde, contextoAxe) {
  if (!AXE) return [];
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
  const res = await page.evaluate(
    async (ctxAxe) =>
      window.axe.run(ctxAxe || document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
        resultTypes: ["violations"],
      }),
    contextoAxe || null,
  );
  for (const v of res.violations) {
    const reg = regrasAxe.get(v.id) || { impacto: v.impact, ajuda: v.help, paginas: new Set(), exemplos: [] };
    reg.paginas.add(onde);
    for (const n of v.nodes.slice(0, 2)) if (reg.exemplos.length < 4) reg.exemplos.push(`${onde} → ${n.target.join(" ")}`);
    regrasAxe.set(v.id, reg);
  }
  return res.violations.map((v) => v.id);
}

/** Alvos de toque visíveis menores que 24 × 24 px sem espaço livre em volta (WCAG 2.2, 2.5.8). */
async function alvosPequenos(page) {
  return page.evaluate(() => {
    const sel = "a[href], button, [role=button], input:not([type=hidden]), select, textarea, [role=switch], [role=tab], summary";
    const alvos = [...document.querySelectorAll(sel)].filter((el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && el.closest("[inert]") === null;
    });
    const ret = alvos.map((el) => ({ el, r: el.getBoundingClientRect() }));
    const pequenos = [];
    for (const { el, r } of ret) {
      if (r.width >= 24 && r.height >= 24) continue;
      // Exceção do próprio critério: link no meio de um texto corrido.
      if (el.tagName === "A" && getComputedStyle(el).display === "inline" && el.parentElement && /P|LI|SPAN|DD|TD/.test(el.parentElement.tagName)) continue;
      // Exceção de espaçamento: um círculo de 24 px centrado no alvo não encosta em outro alvo.
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const encosta = ret.some(({ el: o, r: q }) => {
        if (o === el || o.contains(el) || el.contains(o)) return false;
        const dx = Math.max(q.left - cx, 0, cx - q.right);
        const dy = Math.max(q.top - cy, 0, cy - q.bottom);
        return Math.hypot(dx, dy) < 12;
      });
      if (!encosta) continue;
      const nome = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || "").trim().replace(/\s+/g, " ").slice(0, 40);
      pequenos.push(`${el.tagName.toLowerCase()} "${nome}" ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return pequenos;
  });
}

async function auditarPaginas(browser, caminhos) {
  for (const tela of Object.keys(TELAS)) {
    const ctx = await contexto(browser, tela);
    const page = await ctx.newPage();
    for (const caminho of caminhos) {
      const onde = `${tela} ${caminho}`;
      const linha = { tela, caminho, status: 0, erros: 0, rolagem: null, axe: [], alvos: 0 };
      try {
        const { status, erros } = await abrir(page, caminho);
        linha.status = status;
        linha.erros = erros.length;
        const esperado = caminho === "/pagina-que-nao-existe" ? 404 : 200;
        if (status !== esperado) problema(onde, `HTTP ${status} (esperado ${esperado})`);
        // Na página que não existe, o próprio 404 aparece no console do navegador: é o esperado.
        for (const e of erros) if (!(esperado === 404 && /status of 404/.test(e))) problema(onde, `erro no console: ${e}`);
        linha.rolagem = await rolagemLateral(page);
        if (linha.rolagem) problema(onde, `rolagem lateral: ${linha.rolagem}`);
        linha.axe = await axe(page, onde);
        if (tela === "celular") {
          const pequenos = await alvosPequenos(page);
          linha.alvos = pequenos.length;
          for (const p of pequenos.slice(0, 3)) aviso(onde, `alvo de toque pequeno: ${p}`);
        }
      } catch (e) {
        problema(onde, `não abriu: ${e.message.split("\n")[0]}`);
      }
      porPagina.push(linha);
      process.stdout.write(".");
    }
    await ctx.close();
  }
  process.stdout.write("\n");
}

async function rolagemEmVariasLarguras(browser, caminhos) {
  for (const largura of LARGURAS_ROLAGEM) {
    const ctx = await contexto(browser, { viewport: { width: largura, height: 800 }, isMobile: largura < 768, hasTouch: largura < 768, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    for (const caminho of caminhos) {
      try {
        await page.goto(BASE + caminho, { waitUntil: "load", timeout: 60000 });
        await page.waitForTimeout(300);
        const r = await rolagemLateral(page);
        if (r) problema(`${largura}px ${caminho}`, `rolagem lateral: ${r}`);
      } catch (e) {
        problema(`${largura}px ${caminho}`, `não abriu: ${e.message.split("\n")[0]}`);
      }
    }
    await ctx.close();
  }
}

/** Abre um painel, confere acessibilidade, fecha com Esc e confere que o foco voltou ao botão. */
async function painel(page, onde, abrirCom, seletorPainel) {
  const botao = page.locator(abrirCom).first();
  await botao.waitFor({ state: "visible", timeout: 10000 });
  await botao.focus();
  await page.keyboard.press("Enter");
  const alvo = page.locator(seletorPainel).first();
  await alvo.waitFor({ state: "visible", timeout: 10000 });
  await page.waitForTimeout(300);
  await esperarAnimacoes(page);
  const dentro = await page.evaluate((sel) => {
    const p = document.querySelector(sel);
    return !!p && p.contains(document.activeElement);
  }, seletorPainel);
  if (!dentro) problema(onde, "ao abrir, o foco não foi para dentro do painel");
  await axe(page, `${onde} (aberto)`, seletorPainel);
  await page.keyboard.press("Escape");
  await alvo.waitFor({ state: "hidden", timeout: 10000 }).catch(() => problema(onde, "Esc não fechou o painel"));
  await page.waitForTimeout(300);
  const voltou = await page.evaluate(() => {
    const a = document.activeElement;
    return a && a !== document.body ? (a.getAttribute("aria-label") || a.textContent || "").trim().slice(0, 40) : "";
  });
  if (!voltou) problema(onde, "ao fechar, o foco não voltou para o botão que abriu o painel");
  return `foco voltou para "${voltou}"`;
}

async function interacoes(browser) {
  const resultados = [];
  const teste = async (nome, fn) => {
    try {
      const det = await fn();
      resultados.push({ nome, ok: true, detalhe: det || "" });
    } catch (e) {
      resultados.push({ nome, ok: false, detalhe: e.message.split("\n")[0] });
      problema(nome, e.message.split("\n")[0]);
    }
  };

  // Teclado no computador
  {
    const ctx = await contexto(browser, "computador");
    const page = await ctx.newPage();
    await teste("Teclado: primeiro Tab mostra 'Pular para o conteúdo'", async () => {
      await abrir(page, "/");
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const a = document.activeElement;
        const r = a.getBoundingClientRect();
        return { texto: (a.textContent || "").trim(), href: a.getAttribute("href"), visivel: r.width > 1 && r.height > 1 && r.top >= 0 };
      });
      if (!/pular/i.test(info.texto)) throw new Error(`o primeiro Tab foi para "${info.texto.slice(0, 40)}"`);
      if (!info.visivel) throw new Error("o link aparece fora da tela");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(300);
      const alvo = await page.evaluate(() => (document.activeElement ? document.activeElement.id || document.activeElement.tagName : ""));
      return `leva para ${info.href} (foco em ${alvo})`;
    });
    await teste("Teclado: foco visível nos links e botões do cabeçalho", async () => {
      await abrir(page, "/armacoes");
      const semContorno = [];
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Tab");
        const r = await page.evaluate(() => {
          const a = document.activeElement;
          if (!a || a === document.body) return null;
          const s = getComputedStyle(a);
          const temContorno = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none";
          return { nome: (a.getAttribute("aria-label") || a.textContent || "").trim().slice(0, 30), temContorno };
        });
        if (r && !r.temContorno) semContorno.push(r.nome);
      }
      if (semContorno.length) throw new Error(`sem contorno de foco: ${semContorno.join(", ")}`);
      return "12 paradas de Tab com contorno visível";
    });
    await teste("Busca: abre, foco no campo, Esc fecha e devolve o foco", async () => {
      await abrir(page, "/");
      return painel(page, "Busca", 'header button[aria-label="Buscar"]', '[role="dialog"]');
    });
    await teste("Sacola: abre, Esc fecha e devolve o foco", async () => {
      await abrir(page, "/");
      return painel(page, "Sacola", 'header button[aria-label^="Abrir sacola"]', '[role="dialog"]');
    });
    await ctx.close();
  }

  // Celular: menu e filtros
  {
    const ctx = await contexto(browser, "celular");
    const page = await ctx.newPage();
    await teste("Celular: menu abre, Esc fecha e devolve o foco", async () => {
      await abrir(page, "/");
      return painel(page, "Menu", 'header button[aria-label="Abrir menu"]', '[role="dialog"]');
    });
    await teste("Celular: filtros do catálogo em folha inferior", async () => {
      await abrir(page, "/armacoes?demonstracao=1");
      return painel(page, "Filtros", 'button:visible:has-text("Filtros")', '[role="dialog"]');
    });
    await ctx.close();
  }

  // Aviso de cookies na primeira visita
  {
    const ctx = await contexto(browser, "celular", { consentimento: false });
    const page = await ctx.newPage();
    await teste("Aviso de cookies: aparece na primeira visita e passa no axe", async () => {
      await abrir(page, "/");
      const faixa = page.locator('[aria-label*="cookies" i], [aria-labelledby*="cookie" i]').first();
      await faixa.waitFor({ state: "visible", timeout: 10000 });
      const v = await axe(page, "Aviso de cookies", '[aria-label*="cookies" i], [aria-labelledby*="cookie" i]');
      return v.length ? `regras com falha: ${v.join(", ")}` : "sem falhas";
    });
    await ctx.close();
  }

  // Movimento reduzido: nenhum vídeo toca sozinho e nada fica animando
  {
    const ctx = await contexto(browser, "computador");
    const page = await ctx.newPage();
    await teste("Movimento reduzido: vídeos não tocam sozinhos", async () => {
      await abrir(page, "/");
      await page.waitForTimeout(1500);
      const tocando = await page.evaluate(() => [...document.querySelectorAll("video")].filter((v) => !v.paused).length);
      if (tocando) throw new Error(`${tocando} vídeo(s) tocando com prefers-reduced-motion`);
      return "nenhum vídeo tocando";
    });
    await teste("Vídeos sem som", async () => {
      await abrir(page, "/");
      const comSom = await page.evaluate(() => [...document.querySelectorAll("video")].filter((v) => !v.muted).length);
      if (comSom) throw new Error(`${comSom} vídeo(s) sem o atributo muted`);
      return "todos os vídeos estão sem som";
    });
    await ctx.close();
  }
  return resultados;
}

(async () => {
  const inicio = Date.now();
  const browser = await chromium.launch();
  const sitemap = await paginasDoSitemap();
  const caminhos = [...new Set([...sitemap, ...EXTRAS])];
  console.log(`Auditoria no navegador — ${BASE}`);
  console.log(`${caminhos.length} páginas × ${Object.keys(TELAS).length} telas${AXE ? ", com axe-core" : " (sem AXE_CORE: acessibilidade automática pulada)"}`);
  if (!AXE) aviso("geral", "acessibilidade automática não rodou (defina AXE_CORE)");

  await auditarPaginas(browser, caminhos);
  await rolagemEmVariasLarguras(browser, caminhos);
  const testes = await interacoes(browser);
  await browser.close();

  console.log("\nInterações");
  for (const t of testes) console.log(`${t.ok ? "OK   " : "FALHA"}  ${t.nome}${t.detalhe ? ` — ${t.detalhe}` : ""}`);

  if (AXE) {
    console.log("\nAcessibilidade (axe-core, WCAG A/AA)");
    if (!regrasAxe.size) console.log("Nenhuma violação.");
    for (const [id, r] of [...regrasAxe].sort((a, b) => b[1].paginas.size - a[1].paginas.size)) {
      console.log(`- ${id} [${r.impacto}] em ${r.paginas.size} tela(s): ${r.ajuda}`);
      for (const e of r.exemplos) console.log(`    ${e}`);
      problema(`axe ${id}`, `${r.paginas.size} tela(s)`);
    }
  }

  const alvos = porPagina.filter((l) => l.tela === "celular" && l.alvos);
  console.log(`\nAlvos de toque < 24 px no celular: ${alvos.length ? alvos.map((l) => `${l.caminho} (${l.alvos})`).join(", ") : "nenhum"}`);

  console.log(`\nProblemas: ${problemas.length}`);
  for (const p of problemas) console.log(`  - ${p}`);
  console.log(`Avisos: ${avisos.length}`);
  for (const a of avisos.slice(0, 40)) console.log(`  - ${a}`);
  console.log(`\nTempo: ${Math.round((Date.now() - inicio) / 1000)} s`);

  if (SAIDA_JSON) {
    fs.writeFileSync(
      SAIDA_JSON,
      JSON.stringify(
        { base: BASE, data: new Date().toISOString(), problemas, avisos, testes, porPagina, axe: Object.fromEntries([...regrasAxe].map(([k, v]) => [k, { ...v, paginas: [...v.paginas] }])) },
        null,
        2,
      ),
    );
  }
  process.exit(problemas.length ? 1 : 0);
})();
