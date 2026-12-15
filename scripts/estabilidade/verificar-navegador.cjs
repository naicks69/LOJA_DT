/**
 * Testes de estabilidade no navegador (Chromium/Playwright) — ver docs/ESTABILIDADE.md.
 *
 * Simula o que dá errado no mundo real: navegação e atualização, perda de conexão, respostas lentas,
 * serviços falhando (páginas, partes do JavaScript, fotos, vídeos, quadros do teste da lente, o próprio
 * monitoramento), armazenamento corrompido, navegador sem recursos modernos, vários aparelhos e fluxos
 * deixados pela metade. Confere também que os relatos de falha não levam dados pessoais.
 *
 * Só roda contra um servidor LOCAL (http://localhost ou 127.0.0.1): os testes forçam falhas e geram
 * relatos. Uso:
 *   npm run build && npx next start -p 3311
 *   node scripts/estabilidade/verificar-navegador.cjs http://localhost:3311
 * O Playwright não é dependência do projeto: usa o que estiver instalado na máquina.
 */
const { chromium, devices } = require("playwright");

const BASE = (process.argv[2] || "http://localhost:3311").replace(/\/$/, "");
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) {
  console.error("Recusado: estes testes forçam falhas e só rodam contra um servidor local (http://localhost:PORTA).");
  process.exit(2);
}

const resultados = [];
const relatos = []; // todos os lotes enviados a /api/monitoramento
const CAMPOS = new Set(["tipo", "rota", "detalhe", "nome", "mensagem", "local", "alvo", "status", "metodo", "duracaoMs", "valor", "classificacao", "digest", "conexao", "aparelho", "versao"]);

async function teste(nome, fn) {
  const inicio = Date.now();
  try {
    const detalhe = await fn();
    resultados.push({ nome, ok: true, detalhe: detalhe || "", ms: Date.now() - inicio });
    console.log(`OK     ${nome}${detalhe ? ` — ${detalhe}` : ""}`);
  } catch (e) {
    resultados.push({ nome, ok: false, detalhe: e.message, ms: Date.now() - inicio });
    console.log(`FALHA  ${nome} — ${e.message}`);
  }
}

function afirmar(cond, msg) {
  if (!cond) throw new Error(msg);
}

/** Contexto novo, com aviso de cookies já respondido e captura dos relatos de falha. */
async function novoContexto(browser, opcoes = {}, { beacon = false } = {}) {
  const ctx = await browser.newContext({ ...opcoes });
  // O Playwright não consegue ler o corpo de navigator.sendBeacon. Sem ele, o site usa o caminho
  // alternativo (fetch com keepalive), cujo corpo dá para conferir. O envio por sendBeacon é conferido
  // à parte, pela resposta do servidor (cenário "Relatos chegam ao servidor por sendBeacon").
  if (!beacon) await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, "sendBeacon", { value: undefined, configurable: true }));
  await ctx.addInitScript(() => {
    try {
      const agora = new Date().toISOString();
      localStorage.setItem(
        "dt-consentimento",
        JSON.stringify({ formato: 1, id: "teste-estabilidade", versaoPolitica: 1, criadoEm: agora, atualizadoEm: agora, metodo: "recusar-nao-essenciais", escolhas: { analise: false, marketing: false }, historico: [] }),
      );
    } catch {}
  });
  ctx.on("request", (req) => {
    if (req.url().endsWith("/api/monitoramento") && req.method() === "POST") {
      try {
        relatos.push(JSON.parse(req.postData() || "{}"));
      } catch {
        relatos.push({ invalido: req.postData() });
      }
    }
  });
  return ctx;
}

async function abrir(ctx, caminho) {
  const page = await ctx.newPage();
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto(BASE + caminho, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  return { page, erros };
}

const textoDoMain = (page) => page.evaluate(() => (document.querySelector("main")?.innerText || "").trim().length);
const telaEmBranco = async (page) => (await page.evaluate(() => (document.body?.innerText || "").trim().length)) < 80;

const LINHA_DEMO = { key: "demonstracao-01::d1", productId: "demonstracao-01", slug: "demonstracao-01", sku: "d1", name: "Armação de demonstração", brand: "DT", unitPrice: null, qty: 1, demo: true };

(async () => {
  const browser = await chromium.launch();

  /* ───────────── 1. Navegação entre páginas e atualização ───────────── */

  await teste("Navegação entre páginas pelos links (sem erro e sem tela em branco)", async () => {
    const ctx = await novoContexto(browser, { viewport: { width: 1440, height: 900 } });
    const { page, erros } = await abrir(ctx, "/atendimento");
    const rotas = ["/armacoes", "/marcas", "/lancamentos", "/garantia", "/politica-de-privacidade", "/sacola", "/conta", "/favoritos", "/"];
    await page.evaluate(() => (window.__mesmaPagina = true));
    let internas = 0;
    for (const r of rotas) {
      const link = page.locator(`a[href="${r}"]:visible`).first();
      if (await link.count()) {
        await link.scrollIntoViewIfNeeded();
        await link.click();
      } else {
        await page.evaluate((h) => window.next.router.push(h), r); // mesmo roteador do <Link>
      }
      await page.waitForURL(BASE + r, { timeout: 15000 });
      await page.waitForTimeout(600);
      afirmar(!(await telaEmBranco(page)), `tela em branco em ${r}`);
      if (await page.evaluate(() => window.__mesmaPagina === true)) internas++;
    }
    afirmar(erros.length === 0, `erros: ${erros.slice(0, 2).join(" | ")}`);
    afirmar(internas === rotas.length, `${rotas.length - internas} troca(s) recarregaram a página inteira`);
    await ctx.close();
    return `${rotas.length} trocas de página, todas sem recarregar a página inteira`;
  });

  await teste("Atualizar a página (F5) mantém conteúdo, sacola e favoritos", async () => {
    const ctx = await novoContexto(browser);
    await ctx.addInitScript((l) => {
      if (!sessionStorage.getItem("semeado")) {
        localStorage.setItem("dt-carrinho", JSON.stringify({ state: { lines: [l] }, version: 1 }));
        localStorage.setItem("dt-favoritos", JSON.stringify({ state: { slugs: ["demonstracao-02"] }, version: 1 }));
        sessionStorage.setItem("semeado", "1");
      }
    }, LINHA_DEMO);
    const { page, erros } = await abrir(ctx, "/sacola");
    for (const r of ["/sacola", "/favoritos", "/produto/demonstracao-01", "/checkout"]) {
      await page.goto(BASE + r, { waitUntil: "load" });
      await page.reload({ waitUntil: "load" });
      await page.waitForTimeout(900);
      afirmar(!(await telaEmBranco(page)), `tela em branco ao atualizar ${r}`);
    }
    await page.goto(BASE + "/sacola", { waitUntil: "load" });
    await page.waitForTimeout(900);
    afirmar(await page.getByText("Armação de demonstração").first().isVisible(), "item sumiu da sacola depois de atualizar");
    afirmar(erros.length === 0, `erros: ${erros.slice(0, 2).join(" | ")}`);
    await ctx.close();
  });

  /* ───────────── 2. Armazenamento corrompido ───────────── */

  const corrompidos = [
    ["sacola com 'lines' em texto", "dt-carrinho", '{"state":{"lines":"x"},"version":1}'],
    ["sacola com item nulo", "dt-carrinho", '{"state":{"lines":[null]},"version":1}'],
    ["sacola com preço e quantidade em texto", "dt-carrinho", '{"state":{"lines":[{"key":"a","productId":"a","slug":"x","sku":"b","name":"N","brand":"B","unitPrice":"abc","qty":"muito"}]},"version":1}'],
    ["sacola com JSON quebrado", "dt-carrinho", "{nao json"],
    ["sacola de versão futura", "dt-carrinho", '{"state":{"lines":[]},"version":99}'],
    ["favoritos em número", "dt-favoritos", '{"state":{"slugs":5},"version":1}'],
  ];
  for (const [nome, chave, valor] of corrompidos) {
    await teste(`Armazenamento corrompido (${nome}) não derruba o site`, async () => {
      const ctx = await novoContexto(browser);
      await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [chave, valor]);
      const page = await ctx.newPage();
      const erros = [];
      page.on("pageerror", (e) => erros.push(e.message));
      for (const r of ["/", "/sacola", "/checkout", "/favoritos"]) {
        await page.goto(BASE + r, { waitUntil: "load" });
        await page.waitForTimeout(800);
        afirmar(!(await telaEmBranco(page)), `tela em branco em ${r}`);
        afirmar((await page.locator("text=Application error").count()) === 0, `"Application error" em ${r}`);
      }
      const txt = await page.evaluate(() => document.body.innerText);
      afirmar(!/NaN|undefined/.test(txt), "valor NaN/undefined na tela");
      afirmar(erros.length === 0, `erros: ${erros.slice(0, 2).join(" | ")}`);
      await ctx.close();
    });
  }

  await teste("Armazenamento bloqueado pelo navegador (localStorage lança erro)", async () => {
    const ctx = await novoContexto(browser);
    await ctx.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get() { throw new DOMException("bloqueado", "SecurityError"); } });
      Object.defineProperty(window, "sessionStorage", { get() { throw new DOMException("bloqueado", "SecurityError"); } });
    });
    const page = await ctx.newPage();
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    for (const r of ["/", "/checkout", "/produto/demonstracao-01"]) {
      await page.goto(BASE + r, { waitUntil: "load" });
      await page.waitForTimeout(800);
      afirmar(!(await telaEmBranco(page)), `tela em branco em ${r}`);
    }
    await page.getByRole("button", { name: "Testar carrinho" }).first().click();
    await page.waitForTimeout(800);
    const sacola = await page.locator('[aria-label^="Abrir sacola"]').first().getAttribute("aria-label");
    afirmar(/\(1 itens\)/.test(sacola || ""), `sacola não recebeu o item nesta página (${sacola})`);
    afirmar(erros.length === 0, `erros: ${erros.slice(0, 2).join(" | ")}`);
    await ctx.close();
    return "3 páginas abriram; a sacola funciona enquanto a página está aberta (sem guardar no aparelho)";
  });

  /* ───────────── 3. Perda de conexão ───────────── */

  await teste("Sem internet: aviso aparece, o clique não cai na tela de erro do navegador e a página abre quando a rede volta", async () => {
    const ctx = await novoContexto(browser);
    const { page } = await abrir(ctx, "/atendimento");
    await ctx.setOffline(true);
    await page.getByText("Sem conexão.").waitFor({ timeout: 5000 });
    await page.locator('footer a[href="/garantia"]').first().click();
    await page.waitForTimeout(2500);
    afirmar(page.url() === BASE + "/atendimento", `saiu da página sem internet: ${page.url()}`);
    afirmar(!(await telaEmBranco(page)), "tela em branco sem internet");
    await ctx.setOffline(false);
    await page.waitForURL(BASE + "/garantia", { timeout: 20000 });
    await page.getByText("Conexão restabelecida.").waitFor({ timeout: 5000 });
    await ctx.close();
    return "ficou em /atendimento; abriu /garantia ao voltar a conexão";
  });

  await teste("Sem internet: puxar para atualizar avisa a falha em vez de dizer 'atualizado'", async () => {
    const ctx = await novoContexto(browser, { ...devices["Pixel 7"] });
    const { page } = await abrir(ctx, "/armacoes");
    const puxar = () =>
      page.evaluate(async () => {
        const fogo = (tipo, y) => {
          const t = new Touch({ identifier: 1, target: document.body, clientX: 180, clientY: y });
          document.body.dispatchEvent(new TouchEvent(tipo, { touches: tipo === "touchend" ? [] : [t], changedTouches: [t], cancelable: true, bubbles: true }));
        };
        window.scrollTo(0, 0);
        fogo("touchstart", 120);
        for (let y = 130; y <= 420; y += 20) {
          fogo("touchmove", y);
          await new Promise((r) => setTimeout(r, 16));
        }
        fogo("touchend", 420);
      });
    await ctx.setOffline(true);
    await page.waitForTimeout(300);
    await puxar();
    await page.getByText("Sem conexão. O conteúdo não foi atualizado.").waitFor({ timeout: 4000 });
    const falso = await page.evaluate(() => document.body.innerText.includes("Conteúdo atualizado"));
    afirmar(!falso, "disse 'Conteúdo atualizado' sem internet");
    await ctx.setOffline(false);
    await page.waitForTimeout(800);
    await puxar();
    await page.waitForFunction(() => [...document.querySelectorAll('[role="status"]')].some((n) => n.textContent.includes("Conteúdo atualizado")), null, { timeout: 8000 });
    await ctx.close();
    return "offline: aviso de falha; online: 'Conteúdo atualizado' só depois da resposta";
  });

  /* ───────────── 4. Respostas lentas ───────────── */

  await teste("Resposta lenta (4 s): barra de carregamento logo no começo, some ao abrir, e relato de lentidão", async () => {
    const ctx = await novoContexto(browser);
    const page = await ctx.newPage();
    // Toda resposta de troca de página (e pré-carregamento) leva 4 s, desde a abertura.
    await page.route("**/*", async (route) => {
      if (route.request().headers().rsc === "1") await new Promise((r) => setTimeout(r, 4000));
      await route.continue();
    });
    await page.goto(BASE + "/atendimento", { waitUntil: "load" });
    await page.waitForTimeout(800);
    const antes = relatos.length;
    const marcas = await page.evaluate(() => {
      const link = Array.from(document.querySelectorAll('a[href="/trocas-e-devolucoes"]')).find((a) => a.offsetParent !== null);
      window.__barra = null;
      window.__aviso = false;
      new MutationObserver(() => {
        if (window.__barra === null && document.querySelector("[data-dt-navegando]")) window.__barra = performance.now();
        if (Array.from(document.querySelectorAll('[role="status"]')).some((el) => (el.textContent || "").includes("Carregando a página"))) window.__aviso = true;
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
      const clique = performance.now();
      link.click();
      return { clique };
    });
    await page.waitForURL(BASE + "/trocas-e-devolucoes", { timeout: 15000 });
    await page.waitForTimeout(300);
    const barraEm = await page.evaluate((c) => (window.__barra === null ? null : Math.round(window.__barra - c)), marcas.clique);
    afirmar(barraEm !== null, "a barra de carregamento não apareceu");
    afirmar(barraEm < 1000, `barra demorou ${barraEm} ms`);
    afirmar(await page.evaluate(() => window.__aviso), "sem aviso de carregamento para leitores de tela");
    afirmar((await page.locator("[data-dt-navegando]").count()) === 0, "barra de carregamento ficou presa na tela");
    await page.waitForTimeout(2600); // relatos saem em lote depois de ~2 s
    const lentos = relatos.slice(antes).flatMap((l) => l.eventos || []).filter((e) => e.tipo === "lentidao" && e.detalhe === "navegacao");
    afirmar(lentos.length >= 1, "navegação lenta não foi relatada");
    await ctx.close();
    return `barra em ${barraEm} ms depois do clique e some ao abrir; relato de ${lentos[0].duracaoMs} ms`;
  });

  await teste("Sacola, checkout e favoritos não 'pulam' ao ler o que está salvo (deslocamento de layout abaixo de 0,1)", async () => {
    const medidas = [];
    for (const [aparelho, cfg] of [["computador 1280×720", { viewport: { width: 1280, height: 720 } }], ["computador 1920×1080", { viewport: { width: 1920, height: 1080 } }], ["iPhone 13", devices["iPhone 13"]]]) {
      for (const comItem of [false, true]) {
        for (const rota of ["/sacola", "/checkout", "/favoritos"]) {
          const ctx = await novoContexto(browser, cfg);
          await ctx.addInitScript(
            ([l, com]) => {
              if (com) localStorage.setItem("dt-carrinho", JSON.stringify({ state: { lines: [l] }, version: 1 }));
              window.__cls = 0;
              new PerformanceObserver((lista) => {
                for (const e of lista.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
              }).observe({ type: "layout-shift", buffered: true });
            },
            [LINHA_DEMO, comItem],
          );
          const page = await ctx.newPage();
          await page.goto(BASE + rota, { waitUntil: "load" });
          await page.waitForTimeout(1500);
          const cls = await page.evaluate(() => Math.round(window.__cls * 1000) / 1000);
          medidas.push({ chave: `${rota} ${comItem ? "com item" : "vazia"} (${aparelho})`, cls });
          await ctx.close();
        }
      }
    }
    const ruins = medidas.filter((m) => m.cls >= 0.1);
    afirmar(ruins.length === 0, ruins.map((m) => `${m.chave}: ${m.cls}`).join("; "));
    return `${medidas.length} medições; maior deslocamento ${Math.max(...medidas.map((m) => m.cls))}`;
  });

  /* ───────────── 5. Falhas de serviços ───────────── */

  await teste("Página respondendo 500 na troca de página: o site carrega a página inteira em vez de travar", async () => {
    const ctx = await novoContexto(browser);
    const { page, erros } = await abrir(ctx, "/atendimento");
    await page.route("**/*", (route) => (route.request().headers().rsc === "1" ? route.fulfill({ status: 500, body: "erro" }) : route.continue()));
    await page.locator('footer a[href="/garantia"]').first().click();
    await page.waitForURL(BASE + "/garantia", { timeout: 15000 });
    await page.waitForTimeout(800);
    afirmar(!(await telaEmBranco(page)), "tela em branco");
    afirmar(erros.length === 0, `erros: ${erros.slice(0, 2).join(" | ")}`);
    await ctx.close();
  });

  await teste("Parte do JavaScript some (publicação nova no meio da visita): aviso com 'Recarregar' ou página inteira, nunca branco", async () => {
    const ctx = await novoContexto(browser);
    const { page } = await abrir(ctx, "/atendimento");
    await page.route(/\/_next\/static\/chunks\/.*\.js$/, (route) => route.fulfill({ status: 404, body: "" }));
    await page.locator('a[href="/produto/demonstracao-01"], a[href="/armacoes"]').first().click().catch(() => {});
    await page.waitForTimeout(4000);
    afirmar(!(await telaEmBranco(page)), "tela em branco");
    const aviso = await page.getByText("Nova versão").count();
    return aviso ? "mostrou o aviso 'Nova versão no ar' com 'Recarregar a página'" : `abriu ${page.url().replace(BASE, "")} carregando a página inteira`;
  });

  await teste("Fotos e vídeos falhando: nada de ícone de imagem quebrada e falha relatada", async () => {
    const ctx = await novoContexto(browser, { viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const antes = relatos.length;
    await page.route(/\.(mp4|webm|webp|jpg|jpeg|png|avif)(\?|$)/, (r) => r.abort());
    for (const r of ["/marcas", "/"]) {
      await page.goto(BASE + r, { waitUntil: "load" });
      await page.evaluate(() => window.scrollTo(0, 1200));
      await page.waitForTimeout(2500);
      const semMarca = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute("src") && !i.hasAttribute("data-dt-falhou")).length);
      afirmar(semMarca === 0, `${semMarca} imagens quebradas visíveis em ${r}`);
      afirmar(!(await telaEmBranco(page)), `tela em branco em ${r}`);
    }
    await page.waitForTimeout(2200);
    const rec = relatos.slice(antes).flatMap((l) => l.eventos || []).filter((e) => e.tipo === "recurso_falhou");
    afirmar(rec.length > 0, "falha de foto/vídeo não foi relatada");
    await ctx.close();
    return `${rec.length} relatos de recurso (limite de 20 por página)`;
  });

  await teste("Teste virtual da lente sem os quadros: aviso com 'Tentar novamente', que recupera", async () => {
    const ctx = await novoContexto(browser, { viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    let bloquear = true;
    await page.route(/\/media\/fotossensivel\/teste\//, (r) => (bloquear ? r.abort() : r.continue()));
    await page.goto(BASE + "/colecao-fotossensivel", { waitUntil: "load" });
    await page.waitForTimeout(1000);
    await page.getByRole("button", { name: /Testar virtualmente/ }).first().click();
    await page.getByText("Os quadros do teste não carregaram").waitFor({ timeout: 15000 });
    bloquear = false;
    await page.getByRole("button", { name: "Tentar novamente" }).first().click();
    await page.waitForFunction(() => !document.body.innerText.includes("Os quadros do teste não carregaram"), null, { timeout: 15000 });
    await ctx.close();
  });

  await teste("Monitoramento fora do ar (500) não afeta o site nem entra em repetição", async () => {
    const ctx = await novoContexto(browser);
    let chamadas = 0;
    await ctx.route("**/api/monitoramento", (r) => {
      chamadas++;
      return r.fulfill({ status: 500, body: "" });
    });
    const page = await ctx.newPage();
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await page.route(/\.(webp|jpg|png)(\?|$)/, (r) => r.abort());
    await page.goto(BASE + "/marcas", { waitUntil: "load" });
    await page.waitForTimeout(4000);
    afirmar(!(await telaEmBranco(page)), "tela em branco");
    afirmar(chamadas <= 3, `${chamadas} envios ao monitoramento (esperado: poucos, em lote)`);
    afirmar(erros.length === 0, `erros: ${erros.slice(0, 2).join(" | ")}`);
    await ctx.close();
    return `${chamadas} envio(s) em lote`;
  });

  /* ───────────── 6. Problemas inesperados de renderização ───────────── */

  await teste("Navegador sem IntersectionObserver/ResizeObserver (iPhone antigo): a página abre inteira", async () => {
    const ctx = await novoContexto(browser, { viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(() => {
      delete window.IntersectionObserver;
      delete window.ResizeObserver;
    });
    const antes = relatos.length;
    const page = await ctx.newPage();
    await page.goto(BASE + "/", { waitUntil: "load" });
    await page.waitForTimeout(3500);
    const texto = await textoDoMain(page);
    const cabecalho = await page.locator("header").first().isVisible();
    afirmar(texto > 200, `conteúdo principal quase vazio (${texto} caracteres)`);
    afirmar(cabecalho, "cabeçalho sumiu");
    const avisos = await page.getByText("Esta parte da página não carregou").count();
    const telaDeErro = await page.getByText("Algo saiu de").count();
    await page.waitForTimeout(2200);
    const renders = relatos.slice(antes).flatMap((l) => l.eventos || []).filter((e) => e.tipo === "erro_renderizacao" || e.tipo === "erro_frontend");
    afirmar(telaDeErro === 0, "a página inteira caiu na tela de erro");
    afirmar(texto > 1500, `conteúdo principal incompleto (${texto} caracteres)`);
    await ctx.close();
    return `${texto} caracteres na página; ${avisos} seção(ões) trocada(s) por aviso; ${renders.length} erro(s) relatado(s)`;
  });

  await teste("JavaScript bloqueado ou que não roda: o HTML de cada página já traz o conteúdo inteiro", async () => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const rotas = ["/", "/armacoes", "/marcas", "/atendimento", "/garantia", "/politica-de-privacidade", "/produto/demonstracao-01"];
    const pobres = [];
    const explicadas = [];
    for (const r of rotas) {
      await page.goto(BASE + r, { waitUntil: "load" });
      // As entradas da primeira dobra são animações em CSS: começam com opacidade 0 e terminam visíveis
      // mesmo sem JavaScript (docs/PERFORMANCE.md). Espera as animações com fim terminarem (no máximo
      // 3 s) antes de procurar texto escondido; o que continuar invisível depende mesmo do JavaScript.
      await Promise.race([
        page
          .evaluate(() =>
            Promise.all(
              document
                .getAnimations()
                .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime))
                .map((a) => a.finished.catch(() => null)),
            ),
          )
          .catch(() => null),
        page.waitForTimeout(3000),
      ]);
      const { texto, esqueleto, escondidos } = await page.evaluate(() => {
        const main = document.querySelector("main");
        const t = (main?.innerText || "").trim();
        // Texto que existe no HTML mas ficou invisível (opacidade 0 esperando uma animação que não vem).
        let esc = 0;
        for (const el of Array.from(main?.querySelectorAll("h1, h2, h3, p, li, a, button") || [])) {
          let n = el;
          let opaco = true;
          while (n && n !== main) {
            if (getComputedStyle(n).opacity === "0") opaco = false;
            n = n.parentElement;
          }
          if (!opaco && (el.textContent || "").trim().length > 2) esc++;
        }
        return { texto: t.length, esqueleto: t.includes("Carregando a página"), escondidos: esc };
      });
      const avisoSemJs = await page.locator("[data-dt-sem-js]").count();
      if (avisoSemJs) explicadas.push(r);
      else if (texto < 300 || esqueleto) pobres.push(`${r} (${texto} caracteres${esqueleto ? ", só esqueleto" : ""})`);
      if (escondidos > 0) pobres.push(`${r} (${escondidos} texto(s) invisível(is) sem JavaScript)`);
    }
    await ctx.close();
    afirmar(pobres.length === 0, `páginas incompletas: ${pobres.join("; ")}`);
    return `${rotas.length - explicadas.length} páginas com conteúdo completo no HTML${explicadas.length ? `; ${explicadas.join(", ")} mostra aviso claro de que precisa de JavaScript` : ""}`;
  });

  /* ───────────── 7. Diferentes aparelhos ───────────── */

  const aparelhos = [
    ["iPhone 13", devices["iPhone 13"]],
    ["Pixel 7", devices["Pixel 7"]],
    ["iPad Mini", devices["iPad Mini"]],
    ["Computador 1440", { viewport: { width: 1440, height: 900 } }],
  ];
  for (const [nome, cfg] of aparelhos) {
    await teste(`Aparelho: ${nome} — páginas sem erro, sem rolagem lateral; aviso de conexão cabe na tela`, async () => {
      const ctx = await novoContexto(browser, cfg);
      const page = await ctx.newPage();
      const erros = [];
      page.on("pageerror", (e) => erros.push(e.message));
      for (const r of ["/", "/armacoes", "/produto/demonstracao-01", "/checkout", "/nao-existe"]) {
        await page.goto(BASE + r, { waitUntil: "load" });
        await page.waitForTimeout(900);
        afirmar(!(await telaEmBranco(page)), `tela em branco em ${r}`);
        const lateral = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        afirmar(lateral <= 1, `rolagem lateral de ${lateral}px em ${r}`);
      }
      await ctx.setOffline(true);
      const aviso = page.getByText("Sem conexão.");
      await aviso.waitFor({ timeout: 5000 });
      const caixa = await aviso.boundingBox();
      const largura = page.viewportSize().width;
      afirmar(caixa && caixa.x >= 0 && caixa.x + caixa.width <= largura + 1, "aviso de conexão saiu da tela");
      afirmar(erros.length === 0, `erros: ${erros.slice(0, 2).join(" | ")}`);
      await ctx.close();
    });
  }

  /* ───────────── 8. Fluxos incompletos ───────────── */

  await teste("Checkout pela metade + atualizar: dados voltam, CPF não é guardado, 'Limpar' apaga", async () => {
    const ctx = await novoContexto(browser);
    await ctx.addInitScript((l) => localStorage.setItem("dt-carrinho", JSON.stringify({ state: { lines: [l] }, version: 1 })), LINHA_DEMO);
    const { page, erros } = await abrir(ctx, "/checkout");
    await page.fill('input[name="nome"]', "Maria Teste");
    await page.fill('input[name="email"]', "maria@exemplo.com");
    await page.fill('input[name="telefone"]', "11912345678");
    await page.fill('input[name="cpf"]', "52998224725");
    await page.reload({ waitUntil: "load" });
    await page.waitForTimeout(1200);
    afirmar((await page.inputValue('input[name="nome"]')) === "Maria Teste", "nome não voltou");
    afirmar((await page.inputValue('input[name="email"]')) === "maria@exemplo.com", "e-mail não voltou");
    afirmar((await page.inputValue('input[name="cpf"]')) === "", "CPF voltou (não deveria ser guardado)");
    const guardado = await page.evaluate(() => sessionStorage.getItem("dt-checkout-rascunho") || "");
    afirmar(!/529|982|247|25$/.test(guardado.replace(/"em":\d+/, "")), "CPF apareceu no armazenamento da aba");
    afirmar(await page.getByText("Recuperamos o que você digitou nesta aba.").isVisible(), "aviso de dados recuperados não apareceu");
    // Sair para outra página no meio e voltar
    await page.goto(BASE + "/armacoes", { waitUntil: "load" });
    await page.goto(BASE + "/checkout", { waitUntil: "load" });
    await page.waitForTimeout(1000);
    afirmar((await page.inputValue('input[name="nome"]')) === "Maria Teste", "nome sumiu ao sair e voltar");
    await page.getByRole("button", { name: "Limpar dados digitados" }).click();
    await page.waitForTimeout(300);
    afirmar((await page.inputValue('input[name="nome"]')) === "", "'Limpar dados digitados' não limpou");
    afirmar((await page.evaluate(() => sessionStorage.getItem("dt-checkout-rascunho"))) === null, "rascunho continuou guardado");
    afirmar(erros.length === 0, `erros: ${erros.slice(0, 2).join(" | ")}`);
    await ctx.close();
  });

  await teste("Rascunho é só da aba: outra aba começa com o checkout vazio", async () => {
    const ctx = await novoContexto(browser);
    await ctx.addInitScript((l) => localStorage.setItem("dt-carrinho", JSON.stringify({ state: { lines: [l] }, version: 1 })), LINHA_DEMO);
    const { page } = await abrir(ctx, "/checkout");
    await page.fill('input[name="nome"]', "Maria Teste");
    const { page: outra } = await abrir(ctx, "/checkout");
    afirmar((await outra.inputValue('input[name="nome"]')) === "", "o rascunho apareceu em outra aba");
    await ctx.close();
  });

  await teste("Duas abas abertas: item adicionado numa aparece na outra sem recarregar", async () => {
    const ctx = await novoContexto(browser);
    const { page: sacola } = await abrir(ctx, "/sacola");
    afirmar(await sacola.getByText("Sua sacola está vazia").first().isVisible(), "sacola não começou vazia");
    const { page: produto } = await abrir(ctx, "/produto/demonstracao-01");
    await produto.getByRole("button", { name: "Testar carrinho" }).first().click();
    await sacola.getByText("Demonstração").first().waitFor({ timeout: 5000 });
    await ctx.close();
  });

  await teste("Página inexistente: tela 404 da DT e relato de navegação (com link interno quebrado identificado)", async () => {
    const ctx = await novoContexto(browser);
    const antes = relatos.length;
    const { page } = await abrir(ctx, "/atendimento");
    await page.evaluate(() => window.next.router.push("/pagina-que-nao-existe?email=maria@exemplo.com"));
    await page.getByText("Fora de").waitFor({ timeout: 10000 });
    await page.waitForTimeout(2600);
    const nav = relatos.slice(antes).flatMap((l) => l.eventos || []).filter((e) => e.tipo === "navegacao" && String(e.detalhe).startsWith("404"));
    afirmar(nav.length >= 1, "404 não foi relatado");
    afirmar(!JSON.stringify(nav).includes("maria"), "consulta da URL vazou para o relato");
    await ctx.close();
    return `${nav[0].detalhe} em ${nav[0].rota}${nav[0].alvo ? ` (veio de ${nav[0].alvo})` : ""}`;
  });

  await teste("Relatos chegam ao servidor por sendBeacon (caminho normal dos navegadores)", async () => {
    const ctx = await novoContexto(browser, {}, { beacon: true });
    const page = await ctx.newPage();
    const respostas = [];
    page.on("response", (r) => {
      if (r.url().endsWith("/api/monitoramento")) respostas.push(r.status());
    });
    await page.goto(BASE + "/atendimento", { waitUntil: "load" });
    await page.evaluate(() => window.next.router.push("/pagina-que-nao-existe"));
    await page.getByText("Fora de").waitFor({ timeout: 10000 });
    await page.waitForTimeout(2800);
    await ctx.close();
    afirmar(respostas.length >= 1 && respostas.every((s) => s === 204), `respostas do servidor: ${respostas.join(", ") || "nenhuma"}`);
    return `${respostas.length} envio(s), servidor respondeu ${[...new Set(respostas)].join(", ")}`;
  });

  /* ───────────── 9. Privacidade dos relatos ───────────── */

  await teste("Relatos de falha: só campos técnicos, sem e-mail, CPF, consulta de URL ou texto digitado", async () => {
    const eventos = relatos.flatMap((l) => l.eventos || []);
    afirmar(eventos.length > 0, "nenhum relato capturado");
    const tudo = JSON.stringify(relatos);
    afirmar(!/@/.test(tudo), "há '@' (e-mail?) nos relatos");
    afirmar(!/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/.test(tudo), "há algo parecido com CPF nos relatos");
    afirmar(!/Maria Teste|52998224725/.test(tudo), "texto digitado apareceu nos relatos");
    for (const e of eventos) {
      for (const k of Object.keys(e)) afirmar(CAMPOS.has(k), `campo inesperado: ${k}`);
      for (const k of ["rota", "alvo"]) if (e[k]) afirmar(!/[?#]/.test(e[k]), `consulta na URL em ${k}: ${e[k]}`);
    }
    const tipos = [...new Set(eventos.map((e) => `${e.tipo}${e.detalhe ? `:${e.detalhe}` : ""}`))];
    return `${eventos.length} relatos em ${relatos.length} lotes — ${tipos.slice(0, 12).join(", ")}`;
  });

  await browser.close();
  const falhas = resultados.filter((r) => !r.ok);
  console.log(`\n${resultados.length - falhas.length}/${resultados.length} cenários OK`);
  process.exit(falhas.length ? 1 : 0);
})();
