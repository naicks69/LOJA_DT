/**
 * Gera os ícones do site a partir do logo OFICIAL DT LOG (as mesmas curvas de
 * src/components/brand/dtlog-paths.ts, vetorizadas do arquivo enviado pela DT Log
 * assets-originais/identidade/DT LOG - logo oficial 02.png). Nada é redesenhado: o logo
 * inteiro (letras + sorriso) só é centralizado num quadrado branco, com as letras
 * em preto e o sorriso no vermelho da loja, como no cabeçalho do site.
 *
 * Saídas:
 *   src/app/icon.svg                     ícone vetorial (navegadores modernos)
 *   src/app/favicon.ico                  16, 32 e 48 px (navegadores antigos, Windows)
 *   src/app/apple-icon.png               180 px (tela inicial do iPhone/iPad)
 *   public/icones/icone-192.png          manifesto (Android)
 *   public/icones/icone-512.png          manifesto (Android, tela de abertura)
 *   public/icones/icone-maskable-512.png manifesto, versão "maskable" (logo dentro da área segura)
 *
 * Uso: npm run icones:gerar   (precisa do Playwright com o Chromium instalado na máquina)
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DTLOG_LETTERS, DTLOG_SMILE, DTLOG_VIEWBOX } from "../src/components/brand/dtlog-paths.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const INK = "#0b0b0c";
const SIGNAL = "#e3141b";
const PAPER = "#ffffff";

// Caixa do logo no espaço do arquivo original.
const [lx, ly, lw, lh] = DTLOG_VIEWBOX.split(" ").map(Number);
const LOGO = { x: lx, y: ly, w: lw, h: lh };

/**
 * Quadrado com o logo centralizado.
 * @param widthRatio largura do logo em relação ao lado do quadrado
 * @param radiusRatio raio dos cantos do fundo (0 = quadrado cheio, para iOS e "maskable")
 */
function squareSvg(widthRatio: number, radiusRatio: number): string {
  const side = LOGO.w / widthRatio;
  const x0 = LOGO.x - (side - LOGO.w) / 2;
  const y0 = LOGO.y - (side - LOGO.h) / 2;
  const r = side * radiusRatio;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(2)} ${y0.toFixed(2)} ${side.toFixed(2)} ${side.toFixed(2)}">`,
    `<rect x="${x0.toFixed(2)}" y="${y0.toFixed(2)}" width="${side.toFixed(2)}" height="${side.toFixed(2)}" rx="${r.toFixed(2)}" fill="${PAPER}"/>`,
    `<path d="${DTLOG_LETTERS}" fill="${INK}" fill-rule="evenodd"/>`,
    `<path d="${DTLOG_SMILE}" fill="${SIGNAL}" fill-rule="evenodd"/>`,
    `</svg>`,
  ].join("");
}

// Favicon: o logo ocupa quase toda a largura, para continuar legível em 16–48 px.
const FAVICON = squareSvg(0.92, 0.2);
// Ícones de aplicativo: margem confortável; iOS e "maskable" recebem fundo cheio (o sistema recorta).
const APP_ROUNDED = squareSvg(0.8, 0.2);
const APP_FULL = squareSvg(0.8, 0);
// Área segura do "maskable": círculo de 80% do lado. Logo de ~2,6:1 cabe com 66% de largura.
const MASKABLE = squareSvg(0.66, 0);

async function render(page: { setContent: Function; screenshot: Function; setViewportSize: Function }, svg: string, size: number) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${svg}</body></html>`,
  );
  return (await page.screenshot({ type: "png", omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } })) as Buffer;
}

/** Arquivo .ico com imagens PNG embutidas (aceito por todos os navegadores atuais e pelo Windows Vista+). */
function ico(images: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const dir = Buffer.alloc(16 * images.length);
  let offset = 6 + dir.length;
  images.forEach(({ size, png }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o);
    dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt8(0, o + 2);
    dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(png.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += png.length;
  });
  return Buffer.concat([header, dir, ...images.map((i) => i.png)]);
}

function save(rel: string, data: Buffer | string) {
  const path = join(ROOT, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
  console.log(`  ${rel}  (${Buffer.byteLength(data)} bytes)`);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  console.log("Ícones gerados a partir do logo oficial DT LOG:");
  save("src/app/icon.svg", FAVICON + "\n");
  const small = [];
  for (const size of [16, 32, 48]) small.push({ size, png: await render(page, FAVICON, size) });
  save("src/app/favicon.ico", ico(small));
  save("src/app/apple-icon.png", await render(page, APP_FULL, 180));
  save("public/icones/icone-192.png", await render(page, APP_ROUNDED, 192));
  save("public/icones/icone-512.png", await render(page, APP_ROUNDED, 512));
  save("public/icones/icone-maskable-512.png", await render(page, MASKABLE, 512));
} finally {
  await browser.close();
}
