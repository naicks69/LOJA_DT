/**
 * Gera as imagens de compartilhamento (Open Graph, 1200×630, JPEG) de cada página principal e de cada
 * marca, com a identidade do site: fundo branco, logo OFICIAL DT LOG todo em preto (dtlog-paths.ts),
 * rótulo com o ponto vermelho, título na Archivo e uma FOTO REAL do próprio site à direita
 * (recortada com object-fit: cover — nunca esticada nem distorcida).
 *
 * Regras seguidas: nenhuma foto genérica, nenhuma imagem gerada, nenhum logotipo de terceiros
 * (a página de fornecedores usa só fotos da DT Log), e a Tina aparece só nas imagens da página
 * inicial e de Novidades, sem óculos, como no site — não sugere que ela esteja usando os lançamentos.
 *
 * Saídas: public/media/og/<nome>-<hash>.jpg e src/data/og-files.ts (mapa gerado; não editar à mão).
 * O hash no nome faz a imagem nova ganhar endereço novo (a pasta /media tem cache de 1 ano).
 *
 * Uso: npm run og:gerar   (precisa do Playwright com o Chromium instalado na máquina)
 */
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DTLOG_LETTERS, DTLOG_SMILE, DTLOG_VIEWBOX } from "../src/components/brand/dtlog-paths.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "public/media/og");
const FONT = join(ROOT, "node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2");

/** Lê de um .ts gerado o valor de uma chave de texto (os arquivos de dados importam outros módulos,
 *  então não dá para importá-los direto aqui). */
function pick(file: string, pattern: RegExp): string {
  const m = readFileSync(join(ROOT, file), "utf8").match(pattern);
  if (!m) throw new Error(`Não encontrei ${pattern} em ${file}`);
  return m[1];
}

// Fotos reais já usadas no site.
const FOTOSSENSIVEL = pick("src/data/photo-films.ts", /creme:[\s\S]*?poster: "([^"]+)"/);
const DESTAQUE_1 = pick("src/data/highlight-files.ts", /"destaque-01": \{ frame: \{ src: "([^"]+)"/);
const DESTAQUE_3 = pick("src/data/highlight-files.ts", /"destaque-03": \{ frame: \{ src: "([^"]+)"/);
const TINA = pick("src/data/media.ts", /tinaNovidades = \{\s*src: "([^"]+)"/);
const BORDO = "/media/apresentacao/bordo-pingente-coracao-poster.webp";

const brandsSrc = readFileSync(join(ROOT, "src/data/brands.ts"), "utf8");
const filesSrc = readFileSync(join(ROOT, "src/data/brand-files.ts"), "utf8");
const brands = [...brandsSrc.matchAll(/\{ slug: "([^"]+)", name: "([^"]+)"/g)].map(([, slug, name]) => {
  const photo = filesSrc.match(new RegExp(`"${slug}": \\{ tile: "[^"]+", photo: "([^"]+)"`))?.[1];
  if (!photo) throw new Error(`Foto da marca ${slug} não encontrada`);
  return { slug, name, photo };
});

type Card = {
  key: string;
  label: string;
  /** "\n" força a quebra de linha. */
  title: string;
  sub: string;
  /** Uma foto ou um mosaico de 4. */
  photos: string[];
  /** Posição do recorte (CSS object-position). */
  position?: string;
  /** Foto com fundo transparente (Tina de corpo inteiro): vai num fundo cinza, em pé na base, centralizada. */
  cutout?: boolean;
  /** Tamanho do título em px, quando a quebra automática deixaria uma palavra sozinha numa linha. */
  titleSize?: number;
};

const cards: Card[] = [
  // Página inicial (o link mais compartilhado): a Tina e o slogan escolhido em 2026-12-17, um convite
  // para escolher a armação (sem prometer preço, estoque nem prazo).
  { key: "inicio", label: "DT Log", title: "Escolha a sua\nVDT com a Tina.", titleSize: 54, sub: "Lançamentos, promoções e as 17 marcas da DT Log.", photos: [TINA], cutout: true },
  { key: "armacoes", label: "Catálogo", title: "Armações.", sub: "Grau, solar e clip-on das 17 marcas da DT Log, com filtros por cor e preço.", photos: [DESTAQUE_1] },
  { key: "marcas", label: "Nossas marcas", title: "17 marcas. Uma assinatura.", sub: "DT EYEWEAR, VDT, ICON, VDT GOLD, BEE, RIO, DTRACK e mais.", photos: brands.slice(0, 4).map((b) => b.photo) },
  { key: "colecao-fotossensivel", label: "Lançamento especial", title: "Coleção Fotossensível.", sub: "Lentes que escurecem com os raios UV e clareiam em ambientes fechados.", photos: [FOTOSSENSIVEL] },
  { key: "lancamentos", label: "Lançamentos", title: "Lançamentos.", sub: "As novidades da DT Log, apresentadas pela Tina, nossa embaixadora digital.", photos: [DESTAQUE_3] },
  { key: "novidades", label: "Novidades", title: "Novidades com a Tina.", sub: "Notícias e promoções da DT Log.", photos: [TINA], cutout: true },
  { key: "fornecedores", label: "Fornecedores", title: "Fornecedores homologados.", sub: "Como pedir, pedido mínimo, pagamento e acesso aos catálogos.", photos: [BORDO] },
  ...brands.map((b) => ({
    key: `marca-${b.slug}`,
    label: "Marca DT Log",
    title: `${b.name}.`,
    sub: `Armações ${b.name} na DT Log.`,
    photos: [b.photo],
  })),
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fileUrl = (publicPath: string) => pathToFileURL(join(ROOT, "public", publicPath.split("?")[0])).href;

function html(c: Card): string {
  const long = c.title.length > 18;
  const photo =
    c.photos.length === 4
      ? `<div class="grid">${c.photos.map((p) => `<img src="${fileUrl(p)}" alt="">`).join("")}</div>`
      : `<img class="${c.cutout ? "cutout" : "cover"}" src="${fileUrl(c.photos[0])}" alt="" style="object-position:${c.position ?? "center"}">`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
@font-face{font-family:Archivo;src:url("${pathToFileURL(FONT).href}") format("woff2");font-weight:100 900;font-stretch:62% 125%}
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;overflow:hidden;background:#fff}
body{font-family:Archivo,sans-serif;color:#0b0b0c;display:grid;grid-template-columns:560px 640px}
.left{display:flex;flex-direction:column;justify-content:space-between;padding:58px 56px 54px 64px}
.logo{width:260px;height:auto;display:block}
.label{display:flex;align-items:center;gap:12px;font-size:17px;letter-spacing:.16em;text-transform:uppercase;font-stretch:82%;font-weight:560;color:#8a8a87}
.dot{width:9px;height:9px;border-radius:50%;background:#e3141b}
h1{margin-top:22px;font-size:${c.titleSize ?? (long ? 58 : 72)}px;line-height:.95;letter-spacing:-.04em;font-weight:600;font-stretch:112%}
.sub{margin-top:22px;font-size:22px;line-height:1.35;color:#3a3a3c;max-width:30ch}
.foot{font-size:15px;color:#8a8a87;letter-spacing:.02em}
.right{position:relative;overflow:hidden;background:#f0f0f0}
.cover{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cutout{position:absolute;left:50%;bottom:0;height:96%;width:auto;transform:translateX(-50%);object-fit:contain;object-position:center bottom}
.grid{position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:6px;background:#fff}
.grid img{width:100%;height:100%;object-fit:cover;display:block}
</style></head><body>
<div class="left">
  <svg class="logo" viewBox="${DTLOG_VIEWBOX}" aria-label="DT Log"><path d="${DTLOG_LETTERS}" fill="#0b0b0c" fill-rule="evenodd"/><path d="${DTLOG_SMILE}" fill="#0b0b0c" fill-rule="evenodd"/></svg>
  <div class="meio">
    <p class="label"><span class="dot"></span>${esc(c.label)}</p>
    <h1>${esc(c.title).replace(/\n/g, "<br>")}</h1>
    <p class="sub">${esc(c.sub)}</p>
  </div>
  <p class="foot">Armações de grau, óculos de sol e clip-on</p>
</div>
<div class="right">${photo}</div>
</body></html>`;
}

rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });
const tmp = join(ROOT, ".og-tmp");
mkdirSync(tmp, { recursive: true });

const map: Record<string, string> = {};
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const c of cards) {
    const file = join(tmp, `${c.key}.html`);
    writeFileSync(file, html(c));
    await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const broken = await page.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src));
    if (broken.length) throw new Error(`Foto não carregou em ${c.key}: ${broken.join(", ")}`);
    // Logo maior (pedido de 2026-12-17): garante que logo, texto e rodapé não se encostam em nenhuma imagem.
    const encosta = await page.evaluate(() => {
      const r = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      const logo = r(".logo"), meio = r(".meio"), foot = r(".foot");
      return logo.bottom + 24 > meio.top || meio.bottom + 24 > foot.top;
    });
    if (encosta) throw new Error(`Em ${c.key} o logo, o texto e o rodapé ficaram encostados`);
    const jpg: Buffer = await page.screenshot({ type: "jpeg", quality: 86 });
    const hash = createHash("sha256").update(jpg).digest("hex").slice(0, 8);
    const name = `${c.key}-${hash}.jpg`;
    writeFileSync(join(OUT_DIR, name), jpg);
    map[c.key] = `/media/og/${name}`;
    console.log(`  ${name}  (${Math.round(jpg.length / 1024)} KB)`);
  }
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}

const body = Object.entries(map)
  .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
  .join("\n");
writeFileSync(
  join(ROOT, "src/data/og-files.ts"),
  `// Gerado por scripts/gerar-og.ts — não editar à mão.\n// Imagens de compartilhamento 1200×630 (fotos reais do site + logo oficial DT LOG).\nexport const ogFiles: Record<string, string> = {\n${body}\n};\n`,
);
console.log(`${readdirSync(OUT_DIR).length} imagens em public/media/og e o mapa em src/data/og-files.ts`);
