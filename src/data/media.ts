/**
 * Configuração das mídias reais usadas nas experiências da página inicial.
 * Arquivos gerados por scripts/processar-videos.sh a partir de assets-originais/.
 * Os rótulos descrevem apenas o que aparece nos vídeos (cor, acabamento, detalhe);
 * a marca só é citada quando está visível na própria peça.
 */
import { HERO_VERSAO } from "./hero-versao";

export interface ReelItem {
  id: string;
  /** Nome curto exibido no índice da exposição. */
  label: string;
  /** Marca visível no vídeo (quando houver). */
  brand?: string;
  /** Detalhe visível usado como legenda. */
  detail: string;
  src: string;
  srcMobile: string;
  poster: string;
  posterMobile: string;
  /** Cor de fundo do estúdio no vídeo (para a composição flutuante). */
  stage: string;
  /** Arquivo original preservado. */
  original: string;
}

const v = (slug: string) => ({
  src: `/media/apresentacao/${slug}.mp4`,
  srcMobile: `/media/apresentacao/${slug}-mobile.mp4`,
  poster: `/media/apresentacao/${slug}-poster.webp`,
  posterMobile: `/media/apresentacao/${slug}-poster-mobile.webp`,
});

/**
 * Primeira dobra — filme contínuo em que as armações se sucedem, passando pelo cinza do
 * fundo, alternando a peça inteira (de longe) e detalhes de perto em vários ângulos.
 * Montado por scripts/montar-hero.mjs a partir dos vídeos de apresentação em Full HD
 * (paisagem 1920×1080, retrato 720×1080).
 */
const heroV = `?v=${HERO_VERSAO}`; // /media é servido com cache imutável: endereço novo a cada filme
export const heroFilm = {
  src: `/media/apresentacao/hero-continuo.mp4${heroV}`,
  srcMobile: `/media/apresentacao/hero-continuo-mobile.mp4${heroV}`,
  poster: `/media/apresentacao/hero-continuo-poster.webp${heroV}`,
  posterMobile: `/media/apresentacao/hero-continuo-poster-mobile.webp${heroV}`,
  /** Fundo de estúdio comum do filme (emenda com as bordas dos trechos de longe). */
  stage: "#d4d3ce",
  /** Ordem de exibição, descrita só pelo que aparece no vídeo. */
  pieces: [
    "ICON laranja e tartaruga",
    "solar gatinho ICON preta",
    "solar gatinho rosa com hastes lilás",
    "solar infantil azul-marinho com hastes amarelas",
    "solar tartaruga com medalhão dourado",
    "bordô com pingente de coração",
    "preta com hastes de corrente dourada",
    "sem aro com hastes pretas",
    "óculos de segurança transparente com hastes pretas",
    "esportivo DTRACK vermelho com lente espelhada",
  ],
  /** Vídeos Full HD de origem, em assets-originais/videos-apresentacao-fullhd/. */
  originals: [
    "9.mp4",
    "3.mp4",
    "6.mp4",
    "2.mp4",
    "Criar_comercial_de_oculos_luxo_292692cc_1080p.mp4",
    "4.mp4",
    "Eyewear_commercial_video_production_98d69e6d_1080p.mp4",
    "DTRACK_sports_eyewear_commercial_5ff1e781_1080p.mp4",
    "Eyewear_commercial_production_pr__7be67548_1080p.mp4",
    "Children_sunglasses_commercial_p__8d502d75_1080p.mp4",
    "Safety_eyewear_commercial_produc__f0c132d6_1080p.mp4",
  ],
};

/** Interlúdio "Em movimento" — storytelling com dois dos vídeos de apresentação. */
export const interludeReel: ReelItem[] = [
  { id: "bordo-coracao", label: "Bordô e pingente", detail: "Pingente de coração dourado na haste", stage: "#c9c8be", original: "WhatsApp Video 2026-12-08 at 16.08.07.mp4", ...v("bordo-pingente-coracao") },
  { id: "rosa-lilas", label: "Rosa e lilás", detail: "Solar gatinho com hastes lilás", stage: "#d1d1cb", original: "WhatsApp Video 2026-12-08 at 15.00.53.mp4", ...v("gatinho-rosa-lilas") },
];

/* ───────────── Coleção Monocromática ───────────── */

export const lensExperience = {
  /** 37 quadros reais (2,40 s → 3,92 s do vídeo 17.00.44): lente clara → escura. */
  frameCount: 37,
  frame: (i: number) => `/media/monocromatica/lentes-sequencia/${String(i).padStart(2, "0")}.webp`,
  before: "/media/monocromatica/lentes-antes.webp",
  after: "/media/monocromatica/lentes-depois.webp",
  film: {
    src: "/media/monocromatica/lentes-filme.mp4",
    srcMobile: "/media/monocromatica/lentes-filme-mobile.mp4",
    poster: "/media/monocromatica/lentes-filme-poster.webp",
  },
  original: "WhatsApp Video 2026-12-08 at 17.00.44.mp4",
};

export interface Chapter {
  label: string;
  /** Início do trecho, em segundos. */
  at: number;
}

export interface ConstructionPiece {
  id: string;
  label: string;
  src: string;
  srcMobile: string;
  poster: string;
  duration: number;
  chapters: Chapter[];
  original: string;
}

/** Capítulos marcados assistindo aos vídeos quadro a quadro. */
export const constructionPieces: ConstructionPiece[] = [
  {
    id: "dourada",
    label: "Dourada geométrica",
    src: "/media/monocromatica/construcao-dourado-geometrico.mp4",
    srcMobile: "/media/monocromatica/construcao-dourado-geometrico-mobile.mp4",
    poster: "/media/monocromatica/construcao-dourado-geometrico-poster.webp",
    duration: 10.79,
    original: "WhatsApp Video 2026-12-08 at 16.24.54.mp4",
    chapters: [
      { label: "Lente sem aro", at: 0 },
      { label: "Haste com textura geométrica", at: 1.6 },
      { label: "Fixação da lente e ponte", at: 3.9 },
      { label: "Placa pentagonal em relevo", at: 5.9 },
      { label: "Haste e ponteira", at: 8.0 },
      { label: "Vista completa", at: 9.4 },
    ],
  },
  {
    id: "emblema",
    label: "Marrom com emblema",
    src: "/media/monocromatica/construcao-marrom-emblema.mp4",
    srcMobile: "/media/monocromatica/construcao-marrom-emblema-mobile.mp4",
    poster: "/media/monocromatica/construcao-marrom-emblema-poster.webp",
    duration: 6.42,
    original: "WhatsApp Video 2026-12-08 at 16.56.20.mp4",
    chapters: [
      { label: "Vista flutuante", at: 0 },
      { label: "Ponte e plaquetas", at: 0.65 },
      { label: "Emblema metálico na dobradiça", at: 2.35 },
      { label: "Ponteiras", at: 4.45 },
      { label: "Vista completa", at: 5.15 },
    ],
  },
];

export const tinaReference = {
  src: "/media/tina/tina-referencia.webp",
  width: 1023,
  height: 1537,
  original: "Tina - Essencia.webp",
};
