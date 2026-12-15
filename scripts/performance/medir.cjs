/**
 * Medição de performance no navegador (Chromium/Playwright) — ver docs/PERFORMANCE.md.
 *
 * Para cada perfil de aparelho e rede, abre cada página com o cache vazio e mede:
 *   - Core Web Vitals: LCP (maior conteúdo visível), CLS (deslocamento de layout) e INP (resposta a
 *     cliques e toques), além de TTFB, FCP e o tempo de bloqueio da linha principal (TBT);
 *   - o que foi baixado, por tipo (HTML, JavaScript, CSS, fonte, imagem, vídeo), até o fim do
 *     carregamento e nos primeiros 15 segundos (o vídeo continua baixando depois do "load");
 *   - a rolagem até o fim da página: quadros lentos (acima de 50 ms) e deslocamentos de layout;
 *   - o JavaScript baixado e não executado (cobertura), na primeira repetição de cada página.
 *
 * Os perfis limitam a CPU e a rede do navegador (como as ferramentas do Chrome): os números servem
 * para comparar antes e depois nas MESMAS condições, não para prever o tempo exato de cada aparelho.
 *
 * Só faz pedidos GET e cliques que abrem e fecham menus; os relatos do monitoramento do site
 * (/api/monitoramento) são bloqueados para a medição não gerar avisos de lentidão. Uso:
 *   npm run build && npx next start -p 3400
 *   node scripts/performance/medir.cjs http://localhost:3400 [--perfis desktop,tablet,celular,celular-3g]
 *        [--rotas /,/armacoes] [--repeticoes 3] [--saida resultado.json] [--rotulo antes]
 * O Playwright não é dependência do projeto: usa o que estiver instalado na máquina.
 */
const fs = require("node:fs");
const { chromium } = require("playwright");

const args = process.argv.slice(2);
const BASE = (args.find((a) => !a.startsWith("--") && !isValorDeOpcao(a)) || "http://localhost:3400").replace(/\/$/, "");
function isValorDeOpcao(a) {
  const i = args.indexOf(a);
  return i > 0 && args[i - 1].startsWith("--");
}
const opcao = (nome, padrao) => {
  const i = args.indexOf(`--${nome}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : padrao;
};

const MBPS = 1_000_000 / 8; // bytes por segundo em 1 Mbit/s
/** Perfis de aparelho e rede. Latência por pedido, como a limitação de rede das ferramentas do Chrome. */
const PERFIS = {
  desktop: {
    nome: "Computador (1440×900, banda larga 20 Mbit/s)",
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
    cpu: 1,
    rede: { latencia: 40, down: 20 * MBPS, up: 5 * MBPS },
  },
  tablet: {
    nome: "Tablet (820×1180, CPU 2× mais lenta, 4G 9 Mbit/s)",
    viewport: { width: 820, height: 1180 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    cpu: 2,
    rede: { latencia: 90, down: 9 * MBPS, up: 1.5 * MBPS },
  },
  celular: {
    nome: "Celular intermediário (412×915, CPU 4× mais lenta, 4G lento 1,6 Mbit/s)",
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true,
    cpu: 4,
    rede: { latencia: 150, down: 1.6 * MBPS, up: 0.75 * MBPS },
  },
  "celular-3g": {
    nome: "Celular intermediário em 3G (CPU 4× mais lenta, 0,7 Mbit/s, 300 ms)",
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true,
    cpu: 4,
    rede: { latencia: 300, down: 0.7 * MBPS, up: 0.3 * MBPS },
  },
};
const UA_CELULAR =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const UA_TABLET =
  "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

/** Interações usadas para o INP em cada página (cliques que só abrem e fecham coisas na tela). */
const INTERACOES = {
  "/": [
    { alvo: 'button[aria-label="Buscar"]', depois: "Escape" },
    { alvo: '#fotossensivel [role="radio"]:nth-of-type(2)' },
    { alvo: '#fotossensivel [role="radio"]:nth-of-type(3)' },
    { alvo: 'button[aria-label="Próximas marcas"]' },
  ],
  "/armacoes": [
    { alvo: 'button[aria-label="Buscar"]', depois: "Escape" },
    { alvo: "button[aria-pressed]:nth-of-type(2)" },
    { alvo: "button[aria-pressed]:nth-of-type(1)" },
  ],
  "/colecao-fotossensivel": [
    { alvo: '[role="radio"]:nth-of-type(2)' },
    { alvo: '[role="radio"]:nth-of-type(3)' },
  ],
  padrao: [{ alvo: 'button[aria-label="Buscar"]', depois: "Escape" }],
};

/** Observadores instalados antes de qualquer script da página. */
const OBSERVADORES = () => {
  const m = (window.__perf = { lcp: null, cls: 0, janela: { valor: 0, inicio: 0, ultimo: 0 }, deslocamentos: [], eventos: [], longas: [], fcp: null });
  const po = (tipo, fn, extra = {}) => {
    try {
      new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type: tipo, buffered: true, ...extra });
    } catch {}
  };
  const descrever = (el) => {
    if (!el) return null;
    const id = el.id ? `#${el.id}` : "";
    const cls = typeof el.className === "string" && el.className ? `.${el.className.trim().split(/\s+/).slice(0, 2).join(".")}` : "";
    return `${el.tagName.toLowerCase()}${id}${cls}`.slice(0, 90);
  };
  po("largest-contentful-paint", (e) => {
    m.lcp = { t: e.startTime, url: e.url || null, elemento: descrever(e.element), tamanho: e.size };
  });
  po("paint", (e) => {
    if (e.name === "first-contentful-paint") m.fcp = e.startTime;
  });
  // CLS: maior "janela de sessão" (deslocamentos a menos de 1 s um do outro, no máximo 5 s)
  po("layout-shift", (e) => {
    if (e.hadRecentInput) return;
    const j = m.janela;
    if (j.valor && e.startTime - j.ultimo < 1000 && e.startTime - j.inicio < 5000) {
      j.valor += e.value;
    } else {
      j.valor = e.value;
      j.inicio = e.startTime;
    }
    j.ultimo = e.startTime;
    m.cls = Math.max(m.cls, j.valor);
    if (e.value > 0.001)
      m.deslocamentos.push({ t: Math.round(e.startTime), valor: +e.value.toFixed(4), fontes: (e.sources || []).map((s) => descrever(s.node)).filter(Boolean).slice(0, 3) });
  });
  po("event", (e) => {
    if (e.interactionId) m.eventos.push({ id: e.interactionId, nome: e.name, d: e.duration, t: e.startTime });
  }, { durationThreshold: 16 });
  po("longtask", (e) => m.longas.push({ t: e.startTime, d: e.duration }));
};

function mediana(lista) {
  const v = lista.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const meio = Math.floor(v.length / 2);
  return v.length % 2 ? v[meio] : (v[meio - 1] + v[meio]) / 2;
}

/** Bytes usados/não usados a partir da cobertura por blocos do V8. */
function usoDoScript(entrada) {
  const total = entrada.source ? entrada.source.length : 0;
  if (!total) return { total: 0, usado: 0 };
  const marcas = new Uint8Array(total);
  const faixas = [];
  for (const f of entrada.functions) for (const r of f.ranges) faixas.push(r);
  faixas.sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);
  for (const r of faixas) marcas.fill(r.count > 0 ? 1 : 0, r.startOffset, Math.min(r.endOffset, total));
  let usado = 0;
  for (let i = 0; i < total; i++) usado += marcas[i];
  return { total, usado };
}

const CATEGORIA = { Document: "html", Script: "js", Stylesheet: "css", Font: "fonte", Image: "imagem", Media: "video" };

async function medirUma(browser, perfilId, rota, comCobertura) {
  const p = PERFIS[perfilId];
  const context = await browser.newContext({
    viewport: p.viewport,
    deviceScaleFactor: p.deviceScaleFactor,
    isMobile: p.isMobile,
    hasTouch: p.hasTouch,
    userAgent: p.isMobile ? (p.viewport.width > 600 ? UA_TABLET : UA_CELULAR) : undefined,
    locale: "pt-BR",
  });
  // A medição não gera relatos de lentidão no monitoramento do site
  await context.route("**/api/monitoramento**", (r) => r.abort());
  // O aviso de cookies aparece como para um visitante novo (cache e armazenamento vazios)
  await context.addInitScript(OBSERVADORES);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: p.rede.latencia,
    downloadThroughput: p.rede.down,
    uploadThroughput: p.rede.up,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: p.cpu });

  const pedidos = new Map(); // requestId → { cat, url, recebido, total }
  cdp.on("Network.responseReceived", (e) => {
    const r = pedidos.get(e.requestId) || { recebido: 0, total: null };
    r.cat = CATEGORIA[e.type] || "outros";
    r.url = e.response.url;
    pedidos.set(e.requestId, r);
  });
  cdp.on("Network.dataReceived", (e) => {
    const r = pedidos.get(e.requestId);
    if (r) r.recebido += e.encodedDataLength || 0;
  });
  cdp.on("Network.loadingFinished", (e) => {
    const r = pedidos.get(e.requestId);
    if (r) r.total = e.encodedDataLength;
  });
  const fotoDosBytes = () => {
    const porTipo = {};
    let total = 0;
    for (const r of pedidos.values()) {
      if (!r.cat || r.url.startsWith("data:")) continue;
      const b = r.total ?? r.recebido;
      porTipo[r.cat] = (porTipo[r.cat] || 0) + b;
      total += b;
    }
    return { total, porTipo, pedidos: pedidos.size };
  };

  if (comCobertura) await page.coverage.startJSCoverage({ resetOnNavigation: false });
  const inicio = Date.now();
  let erroDeCarga = null;
  try {
    await page.goto(BASE + rota, { waitUntil: "load", timeout: 180_000 });
  } catch (e) {
    erroDeCarga = e.message.split("\n")[0];
  }
  const loadMs = Date.now() - inicio;
  await page.waitForTimeout(2500);
  const nav = await page.evaluate(() => {
    const n = performance.getEntriesByType("navigation")[0];
    return n ? { ttfb: n.responseStart, dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd } : null;
  });
  const carga = await page.evaluate(() => {
    const m = window.__perf;
    return { lcp: m.lcp, fcp: m.fcp, cls: m.cls, longas: m.longas.slice() };
  });
  const bytesNoLoad = fotoDosBytes();
  const espera15 = 15_000 - (Date.now() - inicio);
  if (espera15 > 0) await page.waitForTimeout(espera15);
  const bytes15s = fotoDosBytes();

  // TBT: soma do que passa de 50 ms em cada tarefa longa, do FCP até o fim do carregamento (+2,5 s)
  const fimTbt = (nav?.load || loadMs) + 2500;
  const tbt = carga.longas
    .filter((l) => l.t >= (carga.fcp || 0) && l.t <= fimTbt)
    .reduce((s, l) => s + Math.max(0, l.d - 50), 0);

  // Rolagem até o fim: quadros lentos e deslocamentos de layout durante a rolagem
  await page.evaluate(() => {
    const f = (window.__quadros = { lista: [], ativo: true, ultimo: performance.now() });
    const loop = (t) => {
      f.lista.push(t - f.ultimo);
      f.ultimo = t;
      if (f.ativo) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  const altura = await page.evaluate(() => document.documentElement.scrollHeight);
  const passo = Math.round(p.viewport.height * 0.7);
  await page.mouse.move(p.viewport.width / 2, p.viewport.height / 2);
  for (let y = 0; y < altura; y += passo) {
    await page.mouse.wheel(0, passo);
    await page.waitForTimeout(220);
  }
  await page.waitForTimeout(800);
  const rolagem = await page.evaluate(() => {
    window.__quadros.ativo = false;
    const l = window.__quadros.lista.slice(2);
    const ord = [...l].sort((a, b) => a - b);
    return {
      quadros: l.length,
      lentos: l.filter((d) => d > 50).length,
      p95: ord.length ? ord[Math.floor(ord.length * 0.95)] : null,
      pior: ord.length ? ord[ord.length - 1] : null,
    };
  });
  const bytesRolagem = fotoDosBytes();

  // Interações (INP): rola até cada alvo e clica/toca
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  const lista = INTERACOES[rota] || INTERACOES.padrao;
  const feitas = [];
  for (const it of lista) {
    const alvo = page.locator(it.alvo).first();
    if (!(await alvo.count())) continue;
    try {
      await alvo.scrollIntoViewIfNeeded({ timeout: 5000 });
      await page.waitForTimeout(300);
      if (p.hasTouch) await alvo.tap({ timeout: 5000 });
      else await alvo.click({ timeout: 5000 });
      feitas.push(it.alvo);
      await page.waitForTimeout(700);
      if (it.depois) {
        await page.keyboard.press(it.depois);
        await page.waitForTimeout(500);
      }
    } catch {}
  }
  await page.waitForTimeout(600);
  const fim = await page.evaluate(() => {
    const m = window.__perf;
    const porInteracao = new Map();
    for (const e of m.eventos) porInteracao.set(e.id, Math.max(porInteracao.get(e.id) || 0, e.d));
    const vals = [...porInteracao.values()].sort((a, b) => b - a);
    return { cls: m.cls, deslocamentos: m.deslocamentos.slice(0, 8), inp: vals.length ? vals[0] : null, interacoes: vals.length };
  });

  let js = null;
  if (comCobertura) {
    const cobertura = await page.coverage.stopJSCoverage();
    let total = 0;
    let usado = 0;
    const porArquivo = [];
    for (const c of cobertura) {
      if (!c.url.startsWith(BASE)) continue;
      const u = usoDoScript(c);
      total += u.total;
      usado += u.usado;
      porArquivo.push({ arquivo: c.url.replace(BASE, ""), kb: +(u.total / 1024).toFixed(1), naoUsadoPct: u.total ? Math.round(100 * (1 - u.usado / u.total)) : 0 });
    }
    porArquivo.sort((a, b) => b.kb - a.kb);
    js = { totalKb: +(total / 1024).toFixed(1), naoUsadoKb: +((total - usado) / 1024).toFixed(1), naoUsadoPct: total ? Math.round(100 * (1 - usado / total)) : 0, maiores: porArquivo.slice(0, 6) };
  }

  await context.close();
  return {
    perfil: perfilId,
    rota,
    erroDeCarga,
    ttfb: nav ? Math.round(nav.ttfb) : null,
    fcp: carga.fcp != null ? Math.round(carga.fcp) : null,
    lcp: carga.lcp ? Math.round(carga.lcp.t) : null,
    lcpElemento: carga.lcp ? carga.lcp.elemento : null,
    lcpUrl: carga.lcp ? carga.lcp.url : null,
    load: nav ? Math.round(nav.load) : loadMs,
    tbt: Math.round(tbt),
    clsCarga: +carga.cls.toFixed(4),
    cls: +fim.cls.toFixed(4),
    deslocamentos: fim.deslocamentos,
    inp: fim.inp != null ? Math.round(fim.inp) : null,
    interacoes: fim.interacoes,
    interacoesFeitas: feitas.length,
    rolagem,
    bytesNoLoad,
    bytes15s,
    bytesRolagem,
    js,
  };
}

const kb = (b) => (b == null ? "—" : b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(2)} MB` : `${Math.round(b / 1024)} KB`);

(async () => {
  const perfis = opcao("perfis", "desktop,tablet,celular,celular-3g").split(",");
  const rotas = opcao("rotas", "/,/armacoes,/produto/demonstracao-01,/colecao-fotossensivel,/marcas").split(",");
  const repeticoes = Number(opcao("repeticoes", "3"));
  const saida = opcao("saida", null);
  const rotulo = opcao("rotulo", "");
  for (const p of perfis) if (!PERFIS[p]) throw new Error(`Perfil desconhecido: ${p}`);

  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const execucoes = [];
  for (const perfil of perfis) {
    for (const rota of rotas) {
      for (let i = 0; i < repeticoes; i++) {
        const r = await medirUma(browser, perfil, rota, i === 0);
        execucoes.push(r);
        console.log(
          `${perfil.padEnd(10)} ${rota.padEnd(26)} #${i + 1}  LCP ${r.lcp} ms (${r.lcpElemento})  CLS ${r.cls}  INP ${r.inp} ms  TBT ${r.tbt} ms  load ${r.load} ms  ` +
            `bytes(load) ${kb(r.bytesNoLoad.total)}  bytes(15 s) ${kb(r.bytes15s.total)}  quadros lentos ${r.rolagem.lentos}/${r.rolagem.quadros}${r.erroDeCarga ? `  ERRO ${r.erroDeCarga}` : ""}`,
        );
      }
    }
  }
  await browser.close();

  // Resumo: medianas por perfil e página
  const resumo = [];
  for (const perfil of perfis) {
    for (const rota of rotas) {
      const rs = execucoes.filter((e) => e.perfil === perfil && e.rota === rota);
      const med = (f) => mediana(rs.map(f));
      const porTipo = {};
      for (const cat of ["html", "js", "css", "fonte", "imagem", "video", "outros"]) porTipo[cat] = med((r) => r.bytes15s.porTipo[cat] || 0);
      resumo.push({
        perfil,
        rota,
        lcp: med((r) => r.lcp),
        fcp: med((r) => r.fcp),
        ttfb: med((r) => r.ttfb),
        cls: med((r) => r.cls),
        inp: med((r) => r.inp),
        tbt: med((r) => r.tbt),
        load: med((r) => r.load),
        bytesLoad: med((r) => r.bytesNoLoad.total),
        bytes15s: med((r) => r.bytes15s.total),
        bytesRolagem: med((r) => r.bytesRolagem.total),
        porTipo15s: porTipo,
        quadrosLentos: med((r) => r.rolagem.lentos),
        quadros: med((r) => r.rolagem.quadros),
        lcpElemento: rs[0]?.lcpElemento,
        js: rs[0]?.js,
      });
    }
  }

  console.log(`\nResumo (medianas de ${repeticoes} medições, cache vazio) ${rotulo}`);
  console.log("| Perfil | Página | LCP | CLS | INP | TBT | FCP | Baixado até o load | Baixado em 15 s | Quadros lentos na rolagem |");
  console.log("|---|---|---|---|---|---|---|---|---|---|");
  for (const r of resumo)
    console.log(`| ${r.perfil} | ${r.rota} | ${r.lcp} ms | ${r.cls?.toFixed(3)} | ${r.inp ?? "—"} ms | ${r.tbt} ms | ${r.fcp} ms | ${kb(r.bytesLoad)} | ${kb(r.bytes15s)} | ${r.quadrosLentos}/${r.quadros} |`);

  if (saida) {
    fs.writeFileSync(saida, JSON.stringify({ base: BASE, rotulo, quando: new Date().toISOString(), perfis: Object.fromEntries(perfis.map((p) => [p, PERFIS[p].nome])), resumo, execucoes }, null, 2));
    console.log(`\nResultado completo: ${saida}`);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
