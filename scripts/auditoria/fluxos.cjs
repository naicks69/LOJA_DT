/**
 * Testes demonstrativos de fluxo (Chromium/Playwright) — ver docs/AUDITORIA-GERAL.md.
 *
 * Percorre o site como um cliente, só com itens de DEMONSTRAÇÃO e dados de TESTE:
 *   navegação (início → marcas → marca → catálogo → produto), sacola, checkout (formulários com erro e
 *   corretos), busca, favoritos, estados de carregamento e de erro, e segurança básica.
 * Não compra, não paga, não envia mensagem: o checkout para no aviso de que os pagamentos não estão
 * ativos. O roteiro confere também que os dados digitados NÃO saem do navegador e que o CPF não fica
 * guardado nele.
 *
 * Só roda contra um servidor LOCAL (simula falhas de rede nas rotas do site). Uso:
 *   npm run build && npx next start -p 3400
 *   node scripts/auditoria/fluxos.cjs http://localhost:3400
 * O Playwright não é dependência do projeto: usa o que estiver instalado na máquina.
 */
const { chromium } = require("playwright");

const BASE = (process.argv[2] || "http://localhost:3400").replace(/\/$/, "");
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) {
  console.error("Recusado: este roteiro simula falhas e só roda contra um servidor local (http://localhost:PORTA).");
  process.exit(2);
}

/** Dados de TESTE: CPF com dígitos verificadores válidos usado em exemplos; domínio reservado (example.com). */
const TESTE = { nome: "Pessoa de Teste", email: "teste@example.com", telefone: "11912345678", cpf: "12345678909", cep: "01001000" };

const resultados = [];
async function teste(nome, fn) {
  const inicio = Date.now();
  try {
    const det = await fn();
    resultados.push({ nome, ok: true, det });
    console.log(`OK     ${nome}${det ? ` — ${det}` : ""} (${Date.now() - inicio} ms)`);
  } catch (e) {
    resultados.push({ nome, ok: false, det: e.message });
    console.log(`FALHA  ${nome} — ${e.message.split("\n")[0]}`);
  }
}
function afirmar(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function contexto(browser, opcoes = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "pt-BR", ...opcoes });
  await ctx.addInitScript(() => {
    try {
      if (!localStorage.getItem("dt-consentimento")) {
        const agora = new Date().toISOString();
        localStorage.setItem(
          "dt-consentimento",
          JSON.stringify({ formato: 1, id: "fluxos", versaoPolitica: 1, criadoEm: agora, atualizadoEm: agora, metodo: "recusar-nao-essenciais", escolhas: { analise: false, marketing: false }, historico: [] }),
        );
      }
    } catch {}
  });
  await ctx.route("**/api/monitoramento", (r) => r.fulfill({ status: 204, body: "" }));
  const erros = [];
  const pedidos = [];
  ctx.on("page", (p) => {
    p.on("pageerror", (e) => erros.push(e.message));
    p.on("console", (m) => m.type() === "error" && !/status of 404/.test(m.text()) && erros.push(m.text()));
  });
  ctx.on("request", (r) => pedidos.push({ url: r.url(), corpo: r.postData() || "" }));
  return { ctx, erros, pedidos };
}

(async () => {
  const browser = await chromium.launch();
  console.log(`Fluxos demonstrativos — ${BASE}\n`);

  // ── Navegação e compra de demonstração ──────────────────────────────────────────────────────────
  {
    const { ctx, erros, pedidos } = await contexto(browser);
    const page = await ctx.newPage();

    await teste("Navegação: início → Marcas → marca → catálogo da marca", async () => {
      await page.goto(BASE + "/", { waitUntil: "load" });
      await page.locator('header nav[aria-label="Principal"] a[href="/marcas"]').first().click();
      await page.waitForURL("**/marcas");
      await page.locator('a[href="/marcas/vdt"]').first().click();
      await page.waitForURL("**/marcas/vdt");
      afirmar((await page.locator("h1").innerText()).includes("VDT"), "título da marca não apareceu");
      await page.locator('a[href="/armacoes?categoria=vdt"]').first().click();
      await page.waitForURL("**/armacoes?categoria=vdt");
      return "4 páginas, pelos links do próprio site";
    });

    await teste("Catálogo de demonstração: filtro por categoria pela URL", async () => {
      await page.goto(BASE + "/armacoes?demonstracao=1", { waitUntil: "load" });
      const todos = await page.locator('a[href^="/produto/demonstracao-"]').count();
      await page.goto(BASE + "/armacoes?demonstracao=1&categoria=icon", { waitUntil: "load" });
      const icon = await page.locator('a[href^="/produto/demonstracao-"]').count();
      afirmar(todos > 0 && icon > 0 && icon < todos, `filtro não reduziu a lista (${todos} → ${icon})`);
      afirmar(await page.getByRole("button", { name: /Remover filtro/ }).count(), "o filtro ativo não aparece");
      return `${todos} itens de demonstração → ${icon} com o filtro`;
    });

    await teste("Produto de demonstração: 'Testar carrinho' põe na sacola, sem preço", async () => {
      await page.goto(BASE + "/produto/demonstracao-01", { waitUntil: "load" });
      await page.getByRole("button", { name: "Testar carrinho" }).click();
      await page.waitForFunction(() => /\(\d+ itens\)/.test(document.querySelector('header button[aria-label^="Abrir sacola"]')?.getAttribute("aria-label") || ""));
      const salvo = await page.evaluate(() => localStorage.getItem("dt-carrinho") || "");
      afirmar(/"demo":true/.test(salvo) && /"unitPrice":null/.test(salvo), "o item foi salvo sem a marca de demonstração ou com preço");
      return "sacola com 1 item de demonstração, preço nulo";
    });

    await teste("Sacola → checkout", async () => {
      await page.goto(BASE + "/sacola", { waitUntil: "load" });
      await page.getByRole("link", { name: "Finalizar compra" }).first().click();
      await page.waitForURL("**/checkout");
      await page.getByRole("button", { name: /Continuar para entrega/ }).waitFor();
    });

    await teste("Checkout, contato: enviar vazio mostra os erros e leva o foco ao primeiro", async () => {
      await page.getByRole("button", { name: /Continuar para entrega/ }).click();
      const invalidos = await page.locator('[aria-invalid="true"]').count();
      const foco = await page.evaluate(() => document.activeElement?.getAttribute("aria-invalid"));
      afirmar(invalidos >= 4, `esperava 4 campos com erro, achou ${invalidos}`);
      afirmar(foco === "true", "o foco não foi para o campo com erro");
      return `${invalidos} campos marcados como inválidos`;
    });

    await teste("Checkout, contato: e-mail e CPF inválidos são recusados", async () => {
      await page.getByLabel("Nome completo").fill(TESTE.nome);
      await page.getByLabel("E-mail").fill("teste@");
      await page.getByLabel("Telefone").fill(TESTE.telefone);
      await page.getByLabel("CPF").fill("11111111111");
      await page.getByRole("button", { name: /Continuar para entrega/ }).click();
      const erros = await page.locator('[aria-invalid="true"]').count();
      afirmar(erros === 2, `esperava 2 erros (e-mail e CPF), achou ${erros}`);
    });

    await teste("Checkout: dados de teste corretos avançam até o pagamento", async () => {
      await page.getByLabel("E-mail").fill(TESTE.email);
      await page.getByLabel("CPF").fill(TESTE.cpf);
      await page.getByRole("button", { name: /Continuar para entrega/ }).click();
      await page.getByLabel("CEP").fill(TESTE.cep);
      await page.getByLabel("Endereço").fill("Praça da Sé");
      await page.getByLabel("Número").fill("1");
      await page.getByLabel("Bairro").fill("Sé");
      await page.getByLabel("Cidade").fill("São Paulo");
      await page.getByLabel("Estado").click();
      await page.getByRole("option", { name: "SP", exact: true }).click();
      await page.getByRole("button", { name: /Continuar para frete/ }).click();
      await page.getByRole("button", { name: /Continuar para pagamento/ }).click();
      await page.getByText("Pagamentos ainda não estão ativos").first().waitFor();
      return "etapas Contato, Entrega e Frete concluídas";
    });

    await teste("Checkout: pagamento desligado — nenhum pedido, nenhuma cobrança", async () => {
      const botoes = page.locator('button[aria-describedby="pagamento-aviso"]');
      afirmar((await botoes.count()) === 1 && (await botoes.isDisabled()), "o botão de pagar não está desativado");
    });

    await teste("Privacidade: os dados digitados não saíram do navegador e o CPF não ficou guardado", async () => {
      const vazou = pedidos.filter((p) => [TESTE.nome, TESTE.email, TESTE.cpf, "123.456.789-09", "Pessoa%20de%20Teste"].some((d) => p.url.includes(d) || p.corpo.includes(d)));
      afirmar(!vazou.length, `dados enviados em: ${vazou.map((p) => p.url).join(", ")}`);
      const guardado = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
      afirmar(!guardado.includes("12345678909") && !guardado.includes("123.456.789-09"), "o CPF ficou guardado no navegador");
      return `${pedidos.length} pedidos de rede conferidos`;
    });

    await teste("Navegação sem erros de JavaScript", async () => {
      afirmar(!erros.length, erros.slice(0, 3).join(" | "));
    });
    await ctx.close();
  }

  // ── Busca ──────────────────────────────────────────────────────────────────────────────────────
  {
    const { ctx } = await contexto(browser);
    const page = await ctx.newPage();
    await teste("Busca: marcas na hora e produtos pelo servidor (/api/busca)", async () => {
      await page.goto(BASE + "/", { waitUntil: "load" });
      await page.locator('header button[aria-label="Buscar"]').click();
      const resposta = page.waitForResponse((r) => r.url().includes("/api/busca?q=vdt"));
      await page.getByLabel("Termo de busca").fill("vdt");
      const r = await resposta;
      afirmar(r.status() === 200, `/api/busca respondeu ${r.status()}`);
      await page.getByText("Os produtos aparecerão aqui assim que o catálogo for publicado.").waitFor();
      const marcas = await page.locator('[role="dialog"] a[href^="/marcas/vdt"]').count();
      afirmar(marcas >= 1, "nenhuma marca VDT nos resultados");
      return `${marcas} marcas VDT; catálogo ainda não publicado`;
    });
    await teste("Busca: sem conexão com o servidor, avisa e não trava", async () => {
      await page.route("**/api/busca**", (r) => r.abort("internetdisconnected"));
      await page.getByLabel("Termo de busca").fill("icon");
      await page.getByText("Não foi possível buscar os produtos agora.").waitFor({ timeout: 15000 });
      await page.unroute("**/api/busca**");
    });
    await teste("Busca: Enter leva ao catálogo com o termo", async () => {
      await page.getByLabel("Termo de busca").press("Enter");
      await page.waitForURL("**/armacoes?q=icon");
    });
    await ctx.close();
  }

  // ── Favoritos: carregamento, erro e nova tentativa ──────────────────────────────────────────────
  {
    const { ctx } = await contexto(browser);
    await ctx.addInitScript(() => localStorage.setItem("dt-favoritos", JSON.stringify({ state: { slugs: ["demonstracao-02", "modelo-que-nao-existe"] }, version: 1 })));
    const page = await ctx.newPage();
    await teste("Favoritos: demonstração na hora; os outros pelo servidor; removido do catálogo some", async () => {
      const resposta = page.waitForResponse((r) => r.url().includes("/api/catalogo/produtos?slugs=modelo-que-nao-existe"));
      await page.goto(BASE + "/favoritos", { waitUntil: "load" });
      afirmar((await resposta).status() === 200, "consulta dos favoritos falhou");
      await page.getByText("1 item salvo neste navegador").waitFor();
      return "1 item (demonstração); o endereço inexistente foi ignorado";
    });
    await ctx.close();
  }
  {
    const { ctx } = await contexto(browser);
    await ctx.addInitScript(() => localStorage.setItem("dt-favoritos", JSON.stringify({ state: { slugs: ["modelo-que-nao-existe"] }, version: 1 })));
    const page = await ctx.newPage();
    await teste("Favoritos: esqueleto enquanto carrega", async () => {
      await page.route("**/api/catalogo/produtos**", async (r) => {
        await new Promise((ok) => setTimeout(ok, 1500));
        await r.continue();
      });
      await page.goto(BASE + "/favoritos", { waitUntil: "load" });
      await page.locator('[aria-busy="true"]').first().waitFor({ timeout: 3000 });
      await page.getByText("Sua lista está vazia.").waitFor({ timeout: 10000 });
      await page.unroute("**/api/catalogo/produtos**");
      return "esqueleto → lista (vazia: o modelo não existe)";
    });
    await teste("Favoritos: falha de rede mostra aviso e 'Tentar novamente' recupera", async () => {
      await page.route("**/api/catalogo/produtos**", (r) => r.abort("internetdisconnected"));
      await page.reload({ waitUntil: "load" });
      await page.getByText("Não foi possível carregar seus favoritos agora.").waitFor({ timeout: 15000 });
      await page.unroute("**/api/catalogo/produtos**");
      await page.getByRole("button", { name: "Tentar novamente" }).click();
      await page.getByText("Sua lista está vazia.").waitFor({ timeout: 10000 });
      const ainda = await page.evaluate(() => localStorage.getItem("dt-favoritos") || "");
      afirmar(ainda.includes("modelo-que-nao-existe"), "a lista salva se perdeu com a falha");
      return "a lista salva continuou no navegador";
    });
    await ctx.close();
  }

  // ── Estados de erro e segurança básica ──────────────────────────────────────────────────────────
  {
    const { ctx } = await contexto(browser);
    const page = await ctx.newPage();
    await teste("Página inexistente: 404 com caminho de volta", async () => {
      const r = await page.goto(BASE + "/produto/nao-existe", { waitUntil: "load" });
      afirmar(r.status() === 404, `status ${r.status()}`);
      afirmar(await page.locator('main a[href="/"], main a[href="/armacoes"]').count(), "a página 404 não oferece caminho de volta");
    });
    await teste("Segurança: cabeçalhos de proteção na página", async () => {
      const r = await page.goto(BASE + "/", { waitUntil: "load" });
      const h = r.headers();
      for (const k of ["content-security-policy", "x-frame-options", "x-content-type-options", "referrer-policy", "permissions-policy"]) afirmar(h[k], `sem ${k}`);
      return "CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy";
    });
    await teste("Segurança: rotas do catálogo recusam entrada maliciosa", async () => {
      const a = await page.request.get(BASE + "/api/catalogo/produtos?slugs=" + encodeURIComponent("<script>alert(1)</script>"));
      afirmar(a.status() === 400, `slugs com <script> → ${a.status()}`);
      const b = await page.request.get(BASE + "/api/busca?q=" + encodeURIComponent("<img src=x onerror=alert(1)>"));
      afirmar(b.status() === 200 && /application\/json/.test(b.headers()["content-type"]), "a busca não respondeu JSON");
      afirmar(!(await b.text()).includes("<img"), "a busca devolveu o termo sem tratar");
      const c = await page.request.post(BASE + "/api/busca", { headers: { origin: "https://site-estranho.example" }, data: "{}" });
      afirmar(c.status() >= 400, `POST de outro site → ${c.status()}`);
      return `HTML injetado recusado; POST de outra origem → ${c.status()}`;
    });
    await ctx.close();
  }

  await browser.close();
  const falhas = resultados.filter((r) => !r.ok).length;
  console.log(`\n${resultados.length - falhas}/${resultados.length} fluxos OK`);
  process.exit(falhas ? 1 : 0);
})();
