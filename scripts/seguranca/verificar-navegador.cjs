// Verificação de segurança no navegador (Chromium), no AMBIENTE DE DEMONSTRAÇÃO (servidor local).
//
//   npm run build && npx next start -p 3311        (em outro terminal)
//   node scripts/seguranca/verificar-navegador.cjs http://127.0.0.1:3311 padrao <log-do-servidor>
//   # com NEXT_PUBLIC_GA4_ID e NEXT_PUBLIC_META_PIXEL_ID de teste no build:
//   node scripts/seguranca/verificar-navegador.cjs http://127.0.0.1:3311 integracoes
//
// Precisa do Playwright com o Chromium instalados na máquina (não é dependência do projeto, de propósito:
// só serve para esta verificação). Confere: CSP sem violações em todas as páginas e interações, erros no
// console, limites dos campos, login repetido sem envio de dados, bloqueio de iframe (clickjacking),
// bloqueio de script injetado e o relatório chegando ao servidor. No modo "integracoes", simula Google
// Analytics e Meta Pixel sem contatar Google nem Meta.
// Verificação no navegador (Chromium) contra o servidor local de demonstração.
// Uso: node verificar-navegador.cjs http://127.0.0.1:3311 [modo]   modo: "padrao" (default) | "integracoes"
const { chromium } = require("playwright");

const BASE = process.argv[2] || "http://127.0.0.1:3311";
const MODO = process.argv[3] || "padrao";
const LOG = process.argv[4] || "";
const fs = require("fs");
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE)) {
  console.error("Só roda em ambiente local.");
  process.exit(2);
}

const PAGINAS = [
  "/", "/armacoes", "/armacoes?q=vdt", "/marcas", "/marcas/dt-eyewear", "/marcas/vdt-kids", "/lancamentos",
  "/colecao-fotossensivel", "/novidades", "/fornecedores", "/produto/demonstracao-01", "/produto/demonstracao-07",
  "/conta", "/conta?aba=criar", "/sacola", "/favoritos", "/checkout", "/atendimento", "/garantia",
  "/politica-de-privacidade", "/politica-de-cookies", "/politica-de-entrega", "/termos-de-uso", "/trocas-e-devolucoes",
  "/pagina-que-nao-existe",
];

let ok = 0, falha = 0;
const verifica = (desc, esperado, obtido) => {
  const passou = JSON.stringify(esperado) === JSON.stringify(obtido);
  passou ? ok++ : falha++;
  console.log(`${passou ? "OK   " : "FALHA"}  ${desc.padEnd(86)} esperado ${JSON.stringify(esperado)}  obtido ${JSON.stringify(obtido)}`);
};

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const violacoes = [];
  const errosConsole = [];
  await context.exposeBinding("__registrarViolacao", (_src, v) => violacoes.push(v));
  await context.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      // @ts-ignore
      window.__registrarViolacao({ pagina: location.pathname, diretiva: e.effectiveDirective, bloqueado: e.blockedURI });
    });
  });

  if (MODO === "integracoes") {
    // Simula Google Analytics e Meta Pixel SEM contatar Google/Meta: o navegador só chega a pedir estes
    // endereços se a CSP permitir; o pedido é respondido aqui mesmo, com um script mínimo que faz as
    // mesmas conexões que as ferramentas reais fazem (imagem e envio de dados).
    const respondidos = new Set();
    await context.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|facebook\.(net|com)/, (route) => {
      const u = new URL(route.request().url());
      respondidos.add(u.host);
      if (u.pathname.endsWith(".js") || u.pathname === "/gtag/js") {
        const js = u.host.includes("facebook")
          ? `new Image().src="https://www.facebook.com/tr?id=1&ev=PageView";fetch("https://www.facebook.com/tr/",{method:"POST",mode:"no-cors"});`
          : `new Image().src="https://www.google-analytics.com/g/collect?v=2";navigator.sendBeacon("https://region1.google-analytics.com/g/collect?v=2","");fetch("https://www.googletagmanager.com/td?x=1",{mode:"no-cors"});`;
        return route.fulfill({ status: 200, contentType: "application/javascript", body: js });
      }
      return route.fulfill({ status: 204, body: "" });
    });
    const page = await context.newPage();
    page.on("console", (m) => m.type() === "error" && errosConsole.push(m.text()));
    await page.goto(BASE + "/", { waitUntil: "load" });
    await page.getByRole("button", { name: "Aceitar todos" }).click();
    await page.waitForTimeout(2500);
    await page.goto(BASE + "/armacoes", { waitUntil: "load" });
    await page.waitForTimeout(1500);
    verifica("integrações: scripts e conexões do Google Analytics e do Meta permitidos pela CSP", [], violacoes);
    verifica("integrações: domínios pedidos (respondidos localmente, sem contato externo)", true,
      ["www.googletagmanager.com", "connect.facebook.net", "www.facebook.com"].every((h) => respondidos.has(h)) &&
        [...respondidos].some((h) => h.endsWith("google-analytics.com")));
    console.log("   domínios pedidos: " + [...respondidos].sort().join(", "));
    await browser.close();
    console.log(`\n== Navegador (integrações): ${ok} aprovados, ${falha} reprovados`);
    process.exit(falha ? 1 : 0);
  }

  // 1. Todas as páginas sem violação de CSP e sem erro no console
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && errosConsole.push(`${new URL(page.url()).pathname}: ${m.text()}`));
  page.on("pageerror", (e) => errosConsole.push(`${new URL(page.url()).pathname}: ${e.message}`));
  for (const p of PAGINAS) {
    await page.goto(BASE + p, { waitUntil: "load" });
    await page.waitForTimeout(700);
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
    });
    await page.waitForTimeout(300);
  }
  verifica(`${PAGINAS.length} páginas navegadas sem violação de CSP`, [], violacoes);
  const errosReais = errosConsole.filter((e) => !/404 \(Not Found\)/.test(e) || !e.startsWith("/pagina-que-nao-existe"));
  verifica("nenhum erro no console (fora o 404 esperado da página inexistente)", [], errosReais);

  // 2. Fluxos com interação: busca, sacola, checkout, consentimento
  violacoes.length = 0;
  await page.goto(BASE + "/produto/demonstracao-01", { waitUntil: "load" });
  const botaoSacola = page.getByRole("button", { name: /testar carrinho/i }).first();
  await botaoSacola.click();
  await page.waitForTimeout(600);
  await page.goto(BASE + "/checkout", { waitUntil: "load" });
  const aceitar = page.getByRole("button", { name: "Aceitar todos" });
  if (await aceitar.count()) await aceitar.click();
  await page.waitForTimeout(500);
  verifica("interações (sacola, checkout, consentimento) sem violação de CSP", [], violacoes);
  const maxNome = await page.locator('input[name="nome"]').getAttribute("maxlength").catch(() => null);
  verifica("checkout: campo nome limitado a 120 caracteres", "120", maxNome);

  // 3. Tentativas repetidas de login na tela: nada é enviado ao servidor
  const enviados = [];
  page.on("request", (r) => { if (r.method() !== "GET" && r.url().startsWith(BASE)) enviados.push(`${r.method()} ${new URL(r.url()).pathname}`); });
  await page.goto(BASE + "/conta", { waitUntil: "load" });
  const email = page.getByLabel("E-mail");
  const senha = page.getByLabel("Senha");
  verifica("login: e-mail limitado a 254 caracteres", "254", await email.getAttribute("maxlength"));
  verifica("login: senha limitada a 128 caracteres", "128", await senha.getAttribute("maxlength"));
  for (let i = 0; i < 30; i++) {
    await email.fill(`tentativa${i}@exemplo.com`);
    await senha.fill(`SenhaErrada${i}`);
    await page.getByRole("button", { name: "Verificar dados" }).click();
  }
  await page.waitForTimeout(500);
  verifica("30 tentativas de login na tela: nenhum dado enviado ao servidor", [], enviados);
  await email.fill("invalido");
  await senha.fill("123");
  await page.getByRole("button", { name: "Verificar dados" }).click();
  const msgs = await page.locator('[role="alert"]').allTextContents();
  verifica("mensagens claras de erro no formulário", ["Informe um e-mail válido.", "A senha precisa ter pelo menos 8 caracteres."], msgs.map((s) => s.trim()).filter(Boolean)); // o anunciador de rotas do Next.js também usa role="alert" (vazio)

  // 4. Clickjacking: outro site tenta embutir a loja num iframe
  const atacante = await context.newPage();
  await atacante.route("http://site-malicioso.example/**", (r) =>
    r.fulfill({ contentType: "text/html", body: `<iframe id="f" src="${BASE}/checkout" width="800" height="600"></iframe>` }),
  );
  await atacante.goto("http://site-malicioso.example/", { waitUntil: "load" });
  await atacante.waitForTimeout(1500);
  const frame = atacante.frames().find((f) => f !== atacante.mainFrame());
  const carregou = frame ? await frame.evaluate(() => !!document.querySelector("main, header")).catch(() => false) : false;
  verifica("loja embutida em iframe de outro site: bloqueada (X-Frame-Options/CSP)", false, carregou);

  // 5. Script injetado é bloqueado pela CSP e o bloqueio é relatado ao servidor
  violacoes.length = 0;
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.evaluate(() => {
    const s = document.createElement("script");
    s.src = "https://teste-seguranca.invalid/injetado.js";
    document.body.appendChild(s);
  });
  await page.waitForTimeout(1500);
  verifica("script de domínio externo injetado na página: bloqueado pela CSP", true, violacoes.some((v) => v.bloqueado.includes("teste-seguranca.invalid")));
  if (LOG) {
    let chegou = false;
    for (let i = 0; i < 20 && !chegou; i++) {
      await new Promise((r) => setTimeout(r, 500));
      chegou = fs.readFileSync(LOG, "utf8").split("\n").some((l) => l.includes('"csp_violacao"') && l.includes("teste-seguranca.invalid/injetado.js"));
    }
    verifica("bloqueio relatado ao servidor e gravado no registro de segurança", true, chegou);
  }

  await browser.close();
  console.log(`\n== Navegador: ${ok} aprovados, ${falha} reprovados`);
  process.exit(falha ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
