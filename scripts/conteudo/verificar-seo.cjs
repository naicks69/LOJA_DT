/**
 * Auditoria de conteúdo e SEO das páginas (ver docs/CONTEUDO-E-SEO.md). Somente leitura: abre as
 * páginas num Chromium (Playwright), não envia formulários nem altera nada. Pode rodar no servidor local
 * ou no site publicado.
 *
 * Confere, em cada página:
 *  - um único h1 e intertítulos sem pular nível (h1 → h2 → h3);
 *  - título e descrição presentes, únicos entre as páginas e no tamanho certo;
 *  - endereço canônico (canonical) igual ao próprio endereço;
 *  - dados estruturados (JSON-LD) válidos, com trilha de navegação nas páginas internas;
 *  - fotos com texto alternativo;
 *  - links internos que abrem (sem 404);
 *  - coerência entre buscadores e sitemap: página no sitemap não pode estar fora dos buscadores (noindex),
 *    e prévia (noindex) não pode estar no sitemap.
 *
 * Uso:
 *   npm run build && npx next start -p 3400
 *   node scripts/conteudo/verificar-seo.cjs http://localhost:3400 [--json saida.json]
 * O Playwright não é dependência do projeto: usa o que estiver instalado na máquina.
 */
const { chromium } = require("playwright");
const fs = require("node:fs");

const BASE = (process.argv[2] || "http://localhost:3400").replace(/\/$/, "");
const saidaJson = process.argv.includes("--json") ? process.argv[process.argv.indexOf("--json") + 1] : null;

/** Páginas fora do sitemap que também são auditadas (prévias e políticas preliminares). */
const EXTRAS = [
  "/sobre",
  "/materiais",
  "/editorial",
  "/editorial/cuidados-com-armacoes",
  "/editorial/tendencias",
  "/editorial/estilo",
  "/editorial/materiais",
  "/editorial/conservacao",
  "/editorial/modelo-de-artigo",
  "/atendimento",
  "/politica-de-privacidade",
  "/termos-de-uso",
  "/politica-de-cookies",
  "/trocas-e-devolucoes",
  "/politica-de-entrega",
  "/garantia",
];

const problemas = [];
const avisos = [];
const paginas = [];

function caminho(url) {
  const u = new URL(url, BASE);
  return u.pathname.replace(/\/$/, "") || "/";
}

async function lerSitemap() {
  const r = await fetch(`${BASE}/sitemap.xml`);
  if (!r.ok) throw new Error(`sitemap.xml respondeu ${r.status}`);
  const xml = await r.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => caminho(m[1]));
}

async function main() {
  const sitemap = await lerSitemap();
  const lista = [...new Set([...sitemap, ...EXTRAS])];
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const links = new Map(); // href interno → páginas onde aparece

  for (const path of lista) {
    const resp = await page.goto(`${BASE}${path === "/" ? "" : path}`, { waitUntil: "domcontentloaded" });
    const status = resp ? resp.status() : 0;
    const info = await page.evaluate(() => {
      const meta = (sel) => document.querySelector(sel)?.getAttribute("content") ?? null;
      const titulos = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")]
        .filter((h) => !h.closest("[hidden], dialog:not([open])"))
        .map((h) => ({ nivel: Number(h.tagName[1]), texto: h.textContent.trim().slice(0, 60), dentroDoRodape: !!h.closest("footer") }));
      const jsonld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent);
      const imgs = [...document.querySelectorAll("img")].map((i) => ({ src: i.currentSrc || i.getAttribute("src"), alt: i.getAttribute("alt") }));
      const hrefs = [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href"));
      return {
        title: document.title,
        description: meta('meta[name="description"]'),
        robots: meta('meta[name="robots"]'),
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
        ogTitle: meta('meta[property="og:title"]'),
        titulos,
        jsonld,
        imgs,
        hrefs,
        lang: document.documentElement.lang,
      };
    });
    const noindex = /noindex/.test(info.robots ?? "");
    const p = { path, status, noindex, title: info.title, description: info.description, canonical: info.canonical, h1: info.titulos.filter((t) => t.nivel === 1).map((t) => t.texto), jsonldTipos: [] };
    paginas.push(p);
    const erro = (m) => problemas.push(`${path}: ${m}`);
    const aviso = (m) => avisos.push(`${path}: ${m}`);

    if (status !== 200) erro(`respondeu ${status}`);
    if (info.lang !== "pt-BR") erro(`idioma do documento "${info.lang}" (esperado pt-BR)`);
    // Hierarquia de títulos
    const h1 = info.titulos.filter((t) => t.nivel === 1);
    if (h1.length !== 1) erro(`${h1.length} títulos h1 (esperado 1)`);
    let anterior = 0;
    for (const t of info.titulos.filter((t) => !t.dentroDoRodape)) {
      if (anterior && t.nivel > anterior + 1) erro(`título pula de h${anterior} para h${t.nivel} ("${t.texto}")`);
      anterior = t.nivel;
    }
    // Metadados
    if (!info.title) erro("sem título");
    if (!info.description) erro("sem descrição");
    else if (info.description.length < 50 || info.description.length > 170) aviso(`descrição com ${info.description.length} caracteres (ideal: 50 a 160)`);
    if (info.title && info.title.length > 70) aviso(`título com ${info.title.length} caracteres (ideal: até 60–70)`);
    if (!info.canonical) erro("sem endereço canônico");
    else if (caminho(info.canonical) !== path) erro(`canônico aponta para ${caminho(info.canonical)}`);
    if (!info.ogTitle) erro("sem título de compartilhamento (Open Graph)");
    // Dados estruturados
    for (const bruto of info.jsonld) {
      try {
        const d = JSON.parse(bruto);
        const tipos = d["@graph"] ? d["@graph"].map((x) => x["@type"]) : [d["@type"]];
        p.jsonldTipos.push(...tipos);
      } catch {
        erro("JSON-LD inválido");
      }
    }
    if (path !== "/" && !p.jsonldTipos.includes("BreadcrumbList")) erro("sem trilha de navegação nos dados estruturados (BreadcrumbList)");
    // Fotos
    for (const img of info.imgs) if (img.alt == null) erro(`foto sem texto alternativo: ${img.src}`);
    // Links internos
    for (const href of info.hrefs) {
      if (!href || href.startsWith("#") || /^(mailto|tel|https?):/.test(href) && !href.startsWith(BASE)) continue;
      const alvo = caminho(href);
      if (!links.has(alvo)) links.set(alvo, new Set());
      links.get(alvo).add(path);
    }
    // Buscadores × sitemap
    if (sitemap.includes(path) && noindex) erro("está no sitemap mas fora dos buscadores (noindex)");
    if (!sitemap.includes(path) && !noindex) aviso("fora do sitemap, mas aberta aos buscadores");
  }

  // Títulos e descrições únicos (entre todas as páginas auditadas)
  for (const campo of ["title", "description"]) {
    const vistos = new Map();
    for (const p of paginas) if (p[campo]) vistos.set(p[campo], [...(vistos.get(p[campo]) ?? []), p.path]);
    for (const [valor, ps] of vistos) if (ps.length > 1) problemas.push(`${campo === "title" ? "título" : "descrição"} repetido em ${ps.join(", ")}: "${valor.slice(0, 80)}"`);
  }

  // Links internos: cada destino precisa abrir
  const destinos = [...links.keys()].filter((l) => !l.startsWith("/_next") && !l.startsWith("/media"));
  const quebrados = [];
  for (const d of destinos) {
    const r = await fetch(`${BASE}${d}`, { redirect: "manual" });
    if (r.status >= 400) quebrados.push(`${d} (${r.status}) em ${[...links.get(d)].slice(0, 3).join(", ")}`);
  }
  for (const q of quebrados) problemas.push(`link interno quebrado: ${q}`);

  await browser.close();

  const linha = (p) => `${p.noindex ? "fora " : "busca"}  ${String(p.status).padEnd(4)} ${p.path.padEnd(40)} ${p.title}`;
  console.log(`Auditoria de conteúdo e SEO — ${BASE}`);
  console.log(`${paginas.length} páginas (${sitemap.length} no sitemap), ${destinos.length} destinos de links internos conferidos\n`);
  console.log("Situação  HTTP Página                                   Título");
  for (const p of paginas) console.log(linha(p));
  console.log(`\nProblemas: ${problemas.length}`);
  for (const x of problemas) console.log(`  ✗ ${x}`);
  console.log(`Avisos: ${avisos.length}`);
  for (const x of avisos) console.log(`  · ${x}`);
  if (saidaJson) fs.writeFileSync(saidaJson, JSON.stringify({ base: BASE, data: new Date().toISOString(), paginas, problemas, avisos }, null, 2));
  process.exit(problemas.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
