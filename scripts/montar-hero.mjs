#!/usr/bin/env node
/**
 * Monta o filme contínuo da primeira dobra juntando os vídeos de apresentação em Full HD
 * (assets-originais/videos-apresentacao-fullhd, 1920×1080).
 *
 * - Intercala, para cada armação, a amostra de longe (peça inteira) e duas ou três de perto,
 *   variando o ângulo (frente e aros, ponte, dobradiça por dentro e por trás, hastes e
 *   ponteiras, ornamentos), sempre em trechos sem cortes internos.
 * - Câmera lenta suave por interpolação de movimento só onde o plano original é curto demais;
 *   trechos em velocidade normal (speed 1) entram com os quadros originais, sem interpolar.
 * - Iguala a cor do fundo de estúdio entre os vídeos.
 * - Reenquadra cada trecho com escala uniforme + deslocamento (sem distorcer a peça)
 *   para que todas as armações ocupem o mesmo lugar e tamanho no quadro; as bordas
 *   se dissolvem num cinza de estúdio uniforme (emenda com o fundo da página).
 * - Os detalhes de perto ocupam o quadro todo, sem esfumado: no site o filme ocupa a primeira
 *   dobra inteira (passa por trás do menu e da legenda), então a peça é cortada pela própria
 *   borda da tela, como uma foto.
 * - Passa de um trecho ao outro pelo cinza do fundo: a peça que sai se dissolve no fundo e a
 *   próxima surge dele (curva suave), sem sobrepor duas imagens.
 * - O fim do filme emenda exatamente no começo (loop sem costura).
 * - Trabalha e entrega em 1920×1080 (resolução dos originais) para telas em paisagem e
 *   720×1080 para celulares em retrato (detalhes de perto em recorte nativo, sem ampliar).
 *
 * Os originais em assets-originais/ são apenas lidos; nada é sobrescrito.
 * Uso: node scripts/montar-hero.mjs [--limpar]   (requer ffmpeg e ffprobe no PATH)
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "assets-originais/videos-apresentacao-fullhd");
const OUT = join(ROOT, "public/media/apresentacao");
const TMP = join(tmpdir(), "dtlog-hero");

const W = 1920;
const H = 1080;
const K = W / 1280; // medidas em px abaixo foram afinadas num quadro de 1280 px; escalam com ele
const FADE = 1.1; // passagem entre armações, pelo cinza do fundo (s)
const TARGET = { x: 0.5, y: 0.46 }; // centro da armação no quadro final
const STAGE = [212, 211, 206]; // cinza de estúdio comum (RGB) — o mesmo de heroFilm.stage
const MATCH = 1; // fração da correção de cor aplicada (fundo junto da peça → STAGE)
const FEATHER = 110 * K; // px de transição padrão entre o quadro original e o fundo estendido
const REACH = 90 * K; // px em que o fundo estendido ainda segue o vídeo antes de virar cinza comum
const MARGIN = { x: 64 * K, y: 44 * K }; // folga (px) em volta da armação antes de o fundo se dissolver
const FADE_OUT = 0.5; // comprimento da dissolução do fundo (fração do semieixo)
// Retrato (celular, tela cheia): quadro 720×1080. Os detalhes de perto entram em recorte nativo
// de 720×1080; os trechos de longe, num recorte de `longe` px de largura completado em cima e
// embaixo pelo cinza do fundo e reduzido ao quadro (a armação inteira cabe na tela estreita).
const RETRATO = { w: 720, h: 1080, longe: 1080 };
const WIDE_ZOOM = 0.82; // escala extra dos trechos de longe (o filme é exibido de ponta a ponta)
const FADE_CLOSE = 0.8; // passagem entre dois detalhes da mesma armação (s)
const FLAT_MAX = { longe: 1.2, perto: 1.5 }; // ganho máximo da correção de vinheta

/** Vídeos de origem (ver assets-originais/videos-apresentacao-fullhd/LEIA-ME.md). */
const VIDEOS = {
  laranja: "9.mp4",
  preto: "3.mp4",
  preto2: "6.mp4",
  kids: "Eyewear_commercial_video_production_10d04396_1080p.mp4",
  medalhao: "Criar_comercial_de_oculos_luxo_292692cc_1080p.mp4",
  bordo: "4.mp4",
  semaro: "Eyewear_commercial_video_production_98d69e6d_1080p.mp4",
  dtrack: "DTRACK_sports_eyewear_commercial_5ff1e781_1080p.mp4",
  corrente: "Eyewear_commercial_production_pr__7be67548_1080p.mp4",
  infantil: "Children_sunglasses_commercial_p__8d502d75_1080p.mp4",
  seguranca: "Safety_eyewear_commercial_produc__f0c132d6_1080p.mp4",
  ozzy: "Eyewear_commercial_video_production_a3757fab_1080p.mp4",
};
const file = (k) => join(SRC, VIDEOS[k]);

/**
 * Ordem de exibição. from/to: trecho do original (s); speed: velocidade;
 * cx/cy: centro da armação no original (fração do quadro); s: escala;
 * box: caixa que contém a armação durante todo o trecho [x0, x1, y0, y1] (fração);
 * flat: iluminação do fundo do original, L(u,v) = c0 + c1·u + c2·v + c3·u² + c4·v² + c5·uv
 *   (ajuste quadrático nos pixels de fundo), usada para tirar a vinheta das laterais;
 * ring: cor medida do fundo junto da peça (RGB); fadeIn: fusão de entrada (padrão FADE);
 * feather: borda esfumada por lado (px num quadro de 1280) — menor onde a armação chega perto da
 *   borda do original; cut: { b } descarta o original abaixo dessa fração da altura (chão claro
 *   do estúdio), que passa a ser fundo estendido.
 * perto: quadro inteiro (sem reenquadrar nem esfumar), cor corrigida pelo fundo — detalhes de perto e
 *   os giros em que a parede do estúdio não é lisa; o ajuste `flat` é normalizado no centro do quadro.
 * mx: centro (fração da largura) do recorte usado nas telas em retrato (padrão 0,5).
 * sobe: px que o quadro inteiro sobe (a peça de longe fica acima da legenda do site).
 * inteiro: largura (px do original) que aparece inteira no retrato, em vez do recorte 1:1 — para
 *   os giros em que a armação ocupa quase toda a largura do quadro.
 * O primeiro trecho é dividido em `split` para fechar o loop sem costura.
 * from/to nunca atravessam um corte de cena nem uma emenda forte da geração do vídeo (salto de um
 * quadro, que a câmera lenta transforma em tranco visível): p. ex. 9.mp4 em 5,15 s e o corte de
 * 2.mp4 em 9,08 s. Para conferir um original: diferença de 2ª ordem entre quadros reduzidos a 96×54.
 */
const CLIPS = [
  // ICON laranja e tartaruga
  { id: "icon-laranja", perto: true, src: "laranja", from: 0.0, to: 3.9, speed: 0.7, flat: [189.8, 89.0, -21.8, -92.5, 33.6, -0.2], ring: [213, 212, 206], mx: 0.51, inteiro: 1920, split: 2.8 },
  { id: "icon-laranja-aros", perto: true, src: "laranja", from: 5.21, to: 6.42, speed: 0.4, flat: [213.9, -3.5, -13.3, -27.6, 10.6, 18.3], ring: [208, 207, 202], mx: 0.5 },
  { id: "icon-laranja-haste-interna", perto: true, src: "laranja", from: 12.05, to: 13.95, speed: 0.6, flat: [211.3, 6.1, -15.0, -20.0, 16.4, 14.4], ring: [212, 212, 205], mx: 0.55, fadeIn: FADE_CLOSE },
  // Solar gatinho ICON preta (a mesma peça em dois vídeos)
  { id: "icon-preto", perto: true, src: "preto", from: 6.1, to: 10.1, speed: 1, flat: [190.1, 88.7, 29.3, -89.9, -28.8, 1.3], ring: [216, 222, 221], mx: 0.49, inteiro: 1920 },
  { id: "icon-preto-haste", perto: true, src: "preto2", from: 2.0, to: 3.9, speed: 0.8, flat: [141.3, 116.4, 40.3, -73.8, -28.5, 14.1], ring: [195, 199, 199], mx: 0.6 },
  { id: "icon-preto-haste-interna", perto: true, src: "preto", from: 13.05, to: 14.9, speed: 0.8, flat: [194.9, 74.3, 23.2, -74.7, -23.6, 1.0], ring: [215, 222, 220], mx: 0.45, fadeIn: FADE_CLOSE },
  // VDT KIDS cinza translúcida com hastes laranja (2026-12-17, no lugar da solar gatinho rosa, que saiu
  // a pedido da DT Log). Cortes do original em 2, 4, 6, 8 e 10 s.
  { id: "kids-frente", perto: true, src: "kids", from: 10.1, to: 14.0, speed: 1, flat: [195.0, 35.2, -2.7, -34.3, 17.7, 3.9], ring: [207, 207, 207], mx: 0.5, inteiro: 1920 },
  { id: "kids-aro", perto: true, src: "kids", from: 2.05, to: 3.95, speed: 0.6, flat: [204.5, 37.8, -7.9, -38.0, 3.5, 6.3], ring: [211, 214, 210], mx: 0.66 },
  { id: "kids-dobradica", perto: true, src: "kids", from: 6.05, to: 7.95, speed: 0.6, flat: [189.1, 49.2, -2.3, -47.8, 15.2, 10.7], ring: [212, 212, 212], mx: 0.52, fadeIn: FADE_CLOSE },
  // Solar infantil azul-marinho com hastes amarelas (fundo com vinheta: corrigida pelo `flat`)
  { id: "infantil-giro", perto: true, src: "infantil", from: 0.5, to: 4.4, speed: 1, flat: [151.0, 195.8, 34.5, -200.8, -9.8, -4.4], ring: [212, 212, 212], mx: 0.5, inteiro: 1920 },
  { id: "infantil-frente", perto: true, src: "infantil", from: 4.55, to: 6.5, speed: 0.8, flat: [155.5, 140.6, 40.0, -94.1, -17.6, -24.4], ring: [212, 212, 211], mx: 0.66 },
  { id: "infantil-ponteira", perto: true, src: "infantil", from: 10.6, to: 12.45, speed: 0.8, flat: [140.2, 149.1, 43.6, -88.4, -20.1, -22.9], ring: [204, 204, 203], mx: 0.8, fadeIn: FADE_CLOSE },
  // Solar tartaruga com medalhão dourado
  { id: "medalhao", perto: true, src: "medalhao", from: 0.6, to: 1.98, speed: 0.42, flat: [205.8, 30.6, 20.1, -24.6, -26.8, 9.9], ring: [215, 215, 210], mx: 0.54, inteiro: 1920, sobe: 110 },
  { id: "medalhao-traseira", perto: true, src: "medalhao", from: 6.03, to: 7.88, speed: 0.6, flat: [203.4, 44.1, 2.5, -33.0, -13.7, 7.7], ring: [219, 219, 213], mx: 0.48 },
  { id: "medalhao-ornamento", perto: true, src: "medalhao", from: 12.03, to: 13.95, speed: 0.6, flat: [207.6, 26.2, 14.2, -20.5, -25.8, 6.4], ring: [221, 221, 215], mx: 0.45, fadeIn: FADE_CLOSE },
  // Bordô com pingente de coração
  { id: "bordo-coracao", perto: true, src: "bordo", from: 12.0, to: 14.9, speed: 0.7, flat: [165.7, 106.0, 32.5, -50.2, -13.8, -55.2], ring: [202, 201, 193], mx: 0.49, inteiro: 1920 },
  { id: "bordo-pingente", perto: true, src: "bordo", from: 4.03, to: 5.75, speed: 0.55, flat: [172.6, 87.6, 40.2, -43.6, -24.4, -31.2], ring: [215, 214, 206], mx: 0.62 },
  { id: "bordo-haste", perto: true, src: "bordo", from: 8.6, to: 10.9, speed: 0.65, flat: [143.5, 133.6, 55.4, -60.7, -29.8, -39.7], ring: [209, 208, 200], mx: 0.62, fadeIn: FADE_CLOSE },
  // Preta com hastes de corrente dourada (luz de janela no fundo: só o tom é igualado)
  { id: "corrente-giro", perto: true, src: "corrente", from: 0.05, to: 2.95, speed: 1, ring: [194, 194, 194], mx: 0.5, inteiro: 1920 },
  { id: "corrente-haste", perto: true, src: "corrente", from: 3.05, to: 5.85, speed: 1, ring: [188, 188, 188], mx: 0.58 },
  { id: "corrente-frente", perto: true, src: "corrente", from: 9.0, to: 11.5, speed: 1, ring: [195, 195, 195], mx: 0.5, inteiro: 1920 },
  // Solar tartaruga com ornamento dourado na haste, OZZY na lente (2026-12-17). Fundo liso: só o tom.
  // Cortes do original em 2, 4, 5,17, 6, 8,42, 10,46 e 12,79 s; de 5,17 a 6 s a câmera gira rápido demais.
  { id: "ozzy-giro", perto: true, src: "ozzy", from: 10.55, to: 12.6, speed: 0.7, ring: [200, 200, 200], mx: 0.5, inteiro: 1920 },
  { id: "ozzy-ornamento", perto: true, src: "ozzy", from: 6.05, to: 8.35, speed: 0.7, ring: [200, 200, 200], mx: 0.5 },
  { id: "ozzy-lente", perto: true, src: "ozzy", from: 4.03, to: 5.14, speed: 0.4, ring: [199, 199, 199], mx: 0.56, fadeIn: FADE_CLOSE },
  // Sem aro, hastes pretas
  { id: "sem-aro-giro", perto: true, src: "semaro", from: 2.6, to: 5.6, speed: 1, ring: [195, 201, 201], mx: 0.5, inteiro: 1920 },
  { id: "sem-aro-haste", perto: true, src: "semaro", from: 6.05, to: 8.4, speed: 0.8, flat: [171.8, 56.1, 26.0, -12.8, -2.6, -26.0], ring: [199, 205, 204], mx: 0.5 },
  { id: "sem-aro-ponte", perto: true, src: "semaro", from: 8.6, to: 10.9, speed: 0.8, flat: [165.6, 80.2, -5.1, -30.5, 39.7, -29.4], ring: [195, 201, 200], mx: 0.45, fadeIn: FADE_CLOSE },
  // Óculos de segurança transparente com hastes pretas (luz de janela no fundo: só o tom)
  { id: "seguranca-giro", perto: true, src: "seguranca", from: 0.5, to: 4.4, speed: 1, ring: [188, 195, 196], mx: 0.5, inteiro: 1920 },
  { id: "seguranca-lateral", perto: true, src: "seguranca", from: 4.55, to: 6.95, speed: 1, ring: [191, 198, 198], mx: 0.55 },
  { id: "seguranca-perfil", perto: true, src: "seguranca", from: 7.1, to: 9.6, speed: 1, ring: [192, 198, 198], mx: 0.5, inteiro: 1920 },
  // Esportivo DTRACK vermelho
  { id: "dtrack-giro", perto: true, src: "dtrack", from: 4.0, to: 7.9, speed: 1, ring: [198, 208, 211], mx: 0.5, inteiro: 1920 },
  { id: "dtrack-frente", perto: true, src: "dtrack", from: 12.05, to: 13.35, speed: 0.6, flat: [197.0, 69.8, -11.7, -111.8, 7.3, 14.0], ring: [196, 204, 208], mx: 0.5 },
];

const run = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });
const probe = (f) =>
  Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());
const even = (n) => Math.round(n / 2) * 2;
const f3 = (n) => n.toFixed(3);
const hex = STAGE.map((v) => v.toString(16).padStart(2, "0")).join("");
const smoothstep = (t) => `st(0,clip(${t},0,1));ld(0)*ld(0)*(3-2*ld(0))`;
const mezzanine = ["-an", "-c:v", "libx264", "-preset", "medium", "-crf", "10", "-pix_fmt", "yuv420p"];

if (process.argv.includes("--limpar")) rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
mkdirSync(OUT, { recursive: true });

/** 1) Trecho em câmera lenta por interpolação de movimento (etapa lenta; fica em cache). */
function slowClip(c) {
  const out = join(TMP, `lento-${c.src}-${c.from}-${c.to}-${c.speed}.mp4`);
  if (existsSync(out)) return out;
  const part = `${out}.parcial.mp4`;
  const vf =
    c.speed === 1
      ? `trim=start=${c.from}:end=${c.to},setpts=PTS-STARTPTS`
      : `trim=start=${c.from}:end=${c.to},setpts=(PTS-STARTPTS)/${c.speed},` +
        `minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`;
  run(["-i", file(c.src), "-vf", vf, ...mezzanine, part]);
  renameSync(part, out); // só entra no cache quando termina
  return out;
}

/**
 * 2) Tira a vinheta, iguala a cor pelo fundo junto da peça, reenquadra (escala uniforme + deslocamento),
 *    estende o fundo além das bordas do original e o dissolve no cinza comum logo
 *    depois da armação (máscara superelíptica com folga), para que só a peça mude na fusão.
 */
function toneOf(c, cx, cy, max) {
  // Sem `flat` (giros em quadro inteiro): só leva o tom do fundo ao cinza comum, sem mexer na luz —
  // a queda de luz da parede do estúdio fica como numa foto (corrigi-la clarearia a peça também).
  // Tudo é limitado a 0–255: brilhos fortes não podem "dar a volta" e virar pontos coloridos.
  if (!c.flat) {
    return ["r", "g", "b"].map((ch, k) => `${ch}='clip(${ch}(X,Y)*${f3(1 + MATCH * (STAGE[k] / c.ring[k] - 1))},0,255)'`).join(":");
  }
  // Correção de vinheta (flat-field): divide pela iluminação do fundo, normalizada em (cx, cy).
  const [c0, c1, c2, c3, c4, c5] = c.flat;
  const ref = c0 + c1 * cx + c2 * cy + c3 * cx ** 2 + c4 * cy ** 2 + c5 * cx * cy;
  // Depois dela, o fundo tem a luminância `ref` e o tom do anel medido: leva esse fundo ao cinza comum.
  const ringMean = (c.ring[0] + c.ring[1] + c.ring[2]) / 3;
  const gain = c.ring.map((v, k) => 1 + MATCH * (STAGE[k] / ((ref * v) / ringMean) - 1));
  const flat = `clip(${f3(ref)}/(${c0}+${c1}*X/W+${c2}*Y/H+${c3}*(X/W)*(X/W)+${c4}*(Y/H)*(Y/H)+${c5}*(X/W)*(Y/H)),0.85,${max})`;
  return ["r", "g", "b"].map((ch, k) => `${ch}='clip(${ch}(X,Y)*${f3(gain[k])}*${flat},0,255)'`).join(":");
}

function frameClip(c, i, slow) {
  const tone = toneOf(c, c.cx, c.cy, FLAT_MAX.longe);
  const scale = c.s * WIDE_ZOOM;
  const sw = even(W * scale);
  const sh = even(H * scale);
  const ox = Math.round(TARGET.x * W - c.cx * sw);
  const oy = Math.round(TARGET.y * H - c.cy * sh);
  const x0 = Math.max(0, -ox);
  const y0 = Math.max(0, -oy);
  const cw = (Math.min(sw, W - ox) - x0) & ~1; // dimensões pares (yuv420p)
  const cutB = c.cut?.b ?? 1; // abaixo disso o original vira fundo estendido (chão do estúdio)
  const ch = (Math.min(Math.floor(sh * cutB), H - oy) - y0) & ~1;
  const px = Math.max(0, ox);
  const py = Math.max(0, oy);
  const pad = { l: px, t: py, r: W - px - cw, b: H - py - ch };

  // Borda esfumada só nos lados em que o fundo foi estendido.
  const fe = { l: FEATHER, r: FEATHER, t: FEATHER, b: FEATHER };
  for (const [k, v] of Object.entries(c.feather ?? {})) fe[k] = v * K;
  const side = (v, p, f) => (p > 0 ? `(${smoothstep(`${v}/${f}`)})` : "1");
  const mask = join(TMP, `borda-${i}.png`);
  run([
    "-f", "lavfi", "-i", `color=c=black:s=${cw}x${ch}:d=1`,
    "-vf", `format=gray,geq=lum='255*${[side("X", pad.l, fe.l), side("(W-1-X)", pad.r, fe.r), side("Y", pad.t, fe.t), side("(H-1-Y)", pad.b, fe.b)].join("*")}'`,
    "-frames:v", "1", mask,
  ]);

  // Dissolução do fundo: opaca na caixa da armação + folga, some até o cinza comum.
  const [bx0, bx1, by0, by1] = c.box;
  const xc = ox + ((bx0 + bx1) / 2) * sw;
  const yc = oy + ((by0 + by1) / 2) * sh;
  const ax = ((bx1 - bx0) / 2) * sw + MARGIN.x;
  const ay = ((by1 - by0) / 2) * sh + MARGIN.y;
  const shape = join(TMP, `forma-${i}.png`);
  const d = `pow(pow(abs(X-${f3(xc)})/${f3(ax)},4)+pow(abs(Y-${f3(yc)})/${f3(ay)},4),0.25)`;
  run([
    "-f", "lavfi", "-i", `color=c=black:s=${W}x${H}:d=1`,
    "-vf", `format=gray,geq=lum='255*(1-(${smoothstep(`(${d}-1)/${FADE_OUT}`)}))'`,
    "-frames:v", "1", shape,
  ]);

  // Alcance do fundo estendido: segue o vídeo junto da borda e vira cinza comum ao se afastar
  // (assim a vinheta das bordas originais não vira "mancha" escura em volta da peça).
  const reach = join(TMP, `alcance-${i}.png`);
  run([
    "-f", "lavfi", "-i", `color=c=black:s=${W}x${H}:d=1`,
    "-vf", `format=yuv420p,drawbox=x=${px - REACH}:y=${py - REACH}:w=${cw + 2 * REACH}:h=${ch + 2 * REACH}:color=white:t=fill,format=gray,gblur=sigma=${REACH / 1.6}`,
    "-frames:v", "1", reach,
  ]);

  // Fundo estendido: repete a borda do próprio vídeo (estúdio liso) e desfoca;
  // o quadro original entra por cima; a forma em volta da peça leva o resto ao cinza comum.
  const graph =
    `color=c=0x${hex}:s=${W}x${H}:r=24,format=gbrp,split[st1][st2];` +
    `[0:v]format=gbrp,geq=${tone},` +
    `scale=${sw}:${sh}:flags=lanczos,crop=${cw}:${ch}:${x0}:${y0},split[f][e];` +
    `[e]pad=${W}:${H}:${px}:${py},fillborders=left=${pad.l}:right=${pad.r}:top=${pad.t}:bottom=${pad.b}:mode=smear,gblur=sigma=${40 * K}[ext];` +
    `[3:v]format=gray[r];[ext][r]alphamerge[exta];[st1][exta]overlay=0:0:format=gbrp:shortest=1[ext2];` +
    `[1:v]format=gray[m];[f][m]alphamerge[fa];` +
    `[ext2][fa]overlay=${px}:${py}:format=gbrp:shortest=1[comp];` +
    `[2:v]format=gray[g];[comp][g]alphamerge[compa];` +
    `[st2][compa]overlay=0:0:format=gbrp:shortest=1,format=yuv420p[v]`;
  const out = join(TMP, `quadro-${c.id}.mp4`);
  const loop = (f) => ["-loop", "1", "-framerate", "24", "-i", f];
  run([
    "-i", slow, ...loop(mask), ...loop(shape), ...loop(reach),
    "-filter_complex", graph, "-map", "[v]", "-t", f3(probe(slow)), ...mezzanine, out,
  ]);
  return out;
}

/**
 * 2b) Detalhe de perto: quadro inteiro do original (escala 1:1, sem reenquadrar, distorcer
 *     nem esfumar as bordas), com a mesma correção de vinheta e cor dos trechos de longe.
 */
function closeClip(c, i, slow) {
  const tone = toneOf(c, 0.5, 0.5, FLAT_MAX.perto);
  const out = join(TMP, `quadro-${c.id}.mp4`);
  // `sobe`: desloca o quadro para cima (px), longe da legenda; a faixa de baixo é o chão do próprio
  // estúdio estendido (última linha repetida, desfocada só na horizontal), com a emenda esfumada.
  const sobe = (c.sobe ?? 0) & ~1;
  const desloca = sobe
    ? `,crop=${W}:${H - sobe}:0:${sobe},split[fg0][bg0];` +
      `[bg0]pad=${W}:${H}:0:0,fillborders=bottom=${sobe}:mode=smear,gblur=sigma=40:sigmaV=0[bg];` +
      `[fg0]format=yuva420p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*clip((H-1-Y)/80,0,1)'[fg];` +
      `[bg][fg]overlay=0:0:format=yuv420,format=yuv420p`
    : "";
  run(["-i", slow, "-vf", `format=gbrp,geq=${tone},scale=${W}:${H}:flags=lanczos,format=yuv420p${desloca}`, ...mezzanine, out]);
  return out;
}

// --testar=id1,id2: só gera esses trechos (em TMP/quadro-<id>.mp4) para conferência, sem montar o filme.
const teste = process.argv.find((a) => a.startsWith("--testar="))?.slice(9).split(",");
if (teste) {
  CLIPS.forEach((c, i) => {
    if (!teste.includes(c.id)) return;
    const f = (c.perto ? closeClip : frameClip)(c, i, slowClip(c));
    process.stdout.write(`${c.id}: ${f} (${probe(f).toFixed(2)} s)\n`);
  });
  process.exit(0);
}

// --reusar: aproveita os trechos já gerados em TMP (quadro-<id>.mp4) e gera só os que faltam — use
// apenas quando os parâmetros desses trechos não mudaram. --so-retrato: além disso, reaproveita o
// master de paisagem (quando só o corte para retrato mudou).
const soRetrato = process.argv.includes("--so-retrato");
const reusar = soRetrato || process.argv.includes("--reusar");
const parts = CLIPS.map((c, i) => {
  process.stdout.write(`trecho ${i + 1}/${CLIPS.length} (${c.id})…\n`);
  const pronto = join(TMP, `quadro-${c.id}.mp4`);
  const f = reusar && existsSync(pronto) ? pronto : (c.perto ? closeClip : frameClip)(c, i, slowClip(c));
  return { ...c, file: f, dur: probe(f) };
});

/**
 * 3) Sequência: [2ª parte do 1º] → 2º … último → [1ª parte do 1º] = loop sem costura.
 *    `crop(p)` recorta cada trecho antes da fusão (usado no corte para retrato, centrado em `mx`).
 */
const first = parts[0];
/**
 * Passagem pelo fundo: o trecho que sai se dissolve no cinza de estúdio nos primeiros 60% da
 * passagem e o próximo surge dele nos últimos 60% (curvas smoothstep). No meio, cada imagem pesa
 * menos de 8%: nunca há duas armações sobrepostas. P vai de 1 a 0; S = cinza do fundo (Y, U, V).
 *   saída = A·(1 − sm(u)) + B·sm(v) + S·(sm(u) − sm(v)),  u = (1−P)/0,6,  v = (0,6−P)/0,6
 * Os registradores st/ld são compartilhados pelas threads do xfade: só guardam valores iguais
 * para o quadro inteiro (u e v); o que depende do plano fica em linha.
 */
const S_YUV = stageYUV();
const sm = (r) => `ld(${r})*ld(${r})*(3-2*ld(${r}))`;
const passagem =
  `st(0,clip((1-P)/0.6,0,1));st(1,clip((0.6-P)/0.6,0,1));` +
  `if(eq(PLANE,0),${S_YUV[0]},if(eq(PLANE,1),${S_YUV[1]},${S_YUV[2]}))*(${sm(0)}-${sm(1)})` +
  `+A*(1-${sm(0)})+B*${sm(1)}`;

/** Cinza do fundo em Y'CbCr, convertido pelo mesmo caminho (swscale) que os trechos. */
function stageYUV() {
  const raw = execFileSync("ffmpeg", [
    "-v", "error", "-f", "lavfi", "-i", `color=c=0x${hex}:s=16x16,format=rgb24,format=yuv420p`,
    "-frames:v", "1", "-f", "rawvideo", "-",
  ]);
  return [raw[0], raw[256], raw[320]];
}
function combine(out, crop = () => "") {
  const inputs = parts.flatMap((p) => ["-i", p.file]);
  const norm = (p) => `fps=24,settb=AVTB,format=yuv420p${crop(p)}`;
  let graph =
    `[0:v]${norm(first)},split[s0][s1];` +
    `[s0]trim=start=${first.split},setpts=PTS-STARTPTS[a2];` +
    `[s1]trim=end=${first.split},setpts=PTS-STARTPTS[a1];`;
  const seq = [{ label: "a2", dur: first.dur - first.split }];
  parts.slice(1).forEach((p, k) => {
    graph += `[${k + 1}:v]${norm(p)}[c${k + 1}];`;
    seq.push({ label: `c${k + 1}`, dur: p.dur, fadeIn: p.fadeIn ?? FADE });
  });
  seq.push({ label: "a1", dur: first.split, fadeIn: first.fadeIn ?? FADE });

  let acc = seq[0].label;
  let total = seq[0].dur;
  seq.slice(1).forEach((s, k) => {
    const label = k === seq.length - 2 ? "out" : `x${k}`;
    graph += `[${acc}][${s.label}]xfade=transition=custom:expr='${passagem}':duration=${s.fadeIn}:offset=${f3(total - s.fadeIn)}[${label}];`;
    total += s.dur - s.fadeIn;
    acc = label;
  });
  graph = graph.replace(/;$/, "");
  process.stdout.write(`fundindo ${seq.length} trechos (${total.toFixed(2)} s) → ${out}…\n`);
  run([...inputs, "-filter_complex", graph, "-map", "[out]", ...mezzanine, join(TMP, out)]);
  return { file: join(TMP, out), total };
}

const master =
  soRetrato && existsSync(join(TMP, "master.mp4"))
    ? { file: join(TMP, "master.mp4") }
    : combine("master.mp4");
const mobileX = (p, w) => Math.min(W - w, Math.max(0, Math.round((p.mx ?? TARGET.x) * W - w / 2)));
const retrato = (p) => {
  if (p.inteiro) {
    // Giro inteiro: reduz a largura `inteiro` ao retrato e estende acima e abaixo a parede e o chão
    // do próprio estúdio (última linha repetida, desfocada só na horizontal para não riscar), que
    // se dissolve no cinza comum à medida que se afasta da imagem; a imagem nítida tem as bordas
    // de cima e de baixo esfumadas.
    const w = p.inteiro;
    const h = Math.round((H * RETRATO.w) / w) & ~1;
    const top = ((RETRATO.h - h) / 2) & ~1;
    const bottom = RETRATO.h - h - top;
    const L = `r${p.id.replace(/\W/g, "")}`;
    return (
      `,crop=${w}:${H}:${mobileX(p, w)}:0,scale=${RETRATO.w}:${h}:flags=lanczos+accurate_rnd,split[${L}a][${L}b];` +
      `[${L}a]pad=${RETRATO.w}:${RETRATO.h}:0:${top},fillborders=top=${top}:bottom=${bottom}:mode=smear,` +
      `gblur=sigma=28:sigmaV=0[${L}e];` +
      `color=c=0x${hex}:s=${RETRATO.w}x${RETRATO.h}:r=24,format=yuva420p,` +
      `geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*clip((max(${top}-Y,Y-${top + h})-24)/240,0,1)'[${L}c];` +
      `[${L}e][${L}c]overlay=0:0:shortest=1:format=yuv420[${L}f];` +
      `[${L}b]format=yuva420p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*clip(min(Y,H-1-Y)/56,0,1)'[${L}p];` +
      `[${L}f][${L}p]overlay=0:${top}:format=yuv420,format=yuv420p`
    );
  }
  if (p.perto) return `,crop=${RETRATO.w}:${RETRATO.h}:${mobileX(p, RETRATO.w)}:0`; // 1:1, nativo
  // Longe: as bordas já são o cinza do fundo; completa a altura e reduz ao quadro de retrato.
  const w = RETRATO.longe;
  const h = Math.round((w * RETRATO.h) / RETRATO.w);
  return (
    `,crop=${w}:${H}:${mobileX(p, w)}:0,pad=${w}:${h}:0:${(h - H) / 2}:color=0x${hex},` +
    `scale=${RETRATO.w}:${RETRATO.h}:flags=lanczos+accurate_rnd`
  );
};
const masterMobile = combine("master-retrato.mp4", retrato);

/** 4) Entregas: paisagem 1920×1080, retrato 720×1080 e pôsteres (1º quadro), sem ampliar nada. */
const tags = ["-colorspace", "smpte170m", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1", "-color_range", "tv"];
const h264 = (crf) => [
  "-an", "-c:v", "libx264", "-preset", "slow", "-crf", String(crf), "-profile:v", "high",
  "-pix_fmt", "yuv420p", "-g", "48", ...tags, "-movflags", "+faststart",
];
const webp = (q) => ["-frames:v", "1", "-c:v", "libwebp", "-quality", String(q)];
const HERO_FILES = ["hero-continuo.mp4", "hero-continuo-mobile.mp4", "hero-continuo-poster.webp", "hero-continuo-poster-mobile.webp"];
run(["-i", master.file, ...h264(21), join(OUT, HERO_FILES[0])]);
run(["-i", masterMobile.file, ...h264(23), join(OUT, HERO_FILES[1])]);
run(["-i", master.file, ...webp(86), join(OUT, HERO_FILES[2])]);
run(["-i", masterMobile.file, ...webp(84), join(OUT, HERO_FILES[3])]);

/**
 * 5) Versão: /media é servido com cache imutável de 1 ano, então cada filme novo precisa de
 *    endereço novo. O código (hash do conteúdo das entregas) vai como ?v= nas URLs do heroFilm.
 */
const hash = createHash("sha1");
for (const f of HERO_FILES) hash.update(readFileSync(join(OUT, f)));
const versao = hash.digest("hex").slice(0, 10);
writeFileSync(
  join(ROOT, "src/data/hero-versao.ts"),
  `// Gerado por scripts/montar-hero.mjs — não editar à mão.\n` +
    `// Muda a cada filme gerado, para o navegador não reaproveitar o vídeo antigo do cache.\n` +
    `export const HERO_VERSAO = "${versao}";\n`,
);

process.stdout.write(`pronto: public/media/apresentacao/hero-continuo* (${masterMobile.total.toFixed(2)} s, fundo #${hex}, versão ${versao})\n`);
