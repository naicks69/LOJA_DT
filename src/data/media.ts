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

/* ───────────── Coleção Fotossensível (antes "Monocromática"; os arquivos seguem em /media/monocromatica) ───────────── */

/**
 * As cores da vitrine Fotossensível: cada uma com o seu filme real (sem áudio). Trocar de cor
 * mantém o segundo do filme (módulo a duração de cada um), então os filmes não recomeçam.
 * Lentes (informado pela DT Log em 2026-12-10): fotocromáticas nas três cores — escurecem em
 * contato com raios UV e clareiam de volta em ambientes fechados ou sem UV.
 */
export interface MonoColor {
  id: string;
  /** Nome da cor, como aparece no seletor. */
  label: string;
  /** O que se vê da peça no filme (sem especificações). */
  piece: string;
  /** Miniatura redonda: recorte real da haste, tirado do próprio filme. */
  swatch: string;
  src: string;
  srcMobile: string;
  poster: string;
  /** Duração do filme, em segundos. */
  duration: number;
  original: string;
}

export const monoColors: MonoColor[] = [
  {
    id: "creme",
    label: "Creme",
    piece: "Sem aro, hastes creme com emblema; as lentes fotocromáticas escurecem quando a luz do sol entra",
    swatch: "/media/monocromatica/cor-creme.webp",
    // Versão Full HD (1920×1080) enviada em 2026-12-10; antes era o 17.00.44, em 1280×720.
    src: "/media/monocromatica/lentes-fotocromaticas.mp4",
    srcMobile: "/media/monocromatica/lentes-fotocromaticas-mobile.mp4",
    poster: "/media/monocromatica/lentes-fotocromaticas-poster.webp",
    duration: 14.92,
    original: "Commercial_for_photochromic_glasses_974c33ea_1080p.mp4",
  },
  {
    id: "dourada",
    label: "Dourada",
    piece: "Sem aro, haste dourada com textura geométrica e placa pentagonal em relevo",
    swatch: "/media/monocromatica/cor-dourada.webp",
    src: "/media/monocromatica/construcao-dourado-geometrico.mp4",
    srcMobile: "/media/monocromatica/construcao-dourado-geometrico-mobile.mp4",
    poster: "/media/monocromatica/construcao-dourado-geometrico-poster.webp",
    duration: 10.79,
    original: "WhatsApp Video 2026-12-08 at 16.24.54.mp4",
  },
  {
    id: "marrom",
    label: "Marrom",
    piece: "Sem aro, hastes marrons com emblema metálico na dobradiça",
    swatch: "/media/monocromatica/cor-marrom.webp",
    src: "/media/monocromatica/construcao-marrom-emblema.mp4",
    srcMobile: "/media/monocromatica/construcao-marrom-emblema-mobile.mp4",
    poster: "/media/monocromatica/construcao-marrom-emblema-poster.webp",
    duration: 6.42,
    original: "WhatsApp Video 2026-12-08 at 16.56.20.mp4",
  },
];

/**
 * Tina, garota-propaganda da DT Log (enviada pela DT Log em 2026-12-10, de corpo
 * inteiro, acenando, com fundo transparente). Ela não usa óculos nesta imagem:
 * as imagens dela com cada lançamento entram nos cards da vitrine.
 */
export const tinaPortrait = {
  src: "/media/tina/tina-acenando.webp",
  width: 941,
  height: 1672,
  original: "Personagem 3D DT LOG Acenando.png",
};

/**
 * Tina da cintura para cima, acenando (fundo transparente). O original termina
 * no quadril e corta o cotovelo direito na borda: deve ficar encostada no canto
 * inferior direito do quadro. Sem óculos. Usada em "Novidades com a Tina".
 */
export const tinaHalf = {
  src: "/media/tina/tina-meio-corpo.webp",
  width: 1024,
  height: 1536,
  original: "tina_acenando_site01.png (de tina_acenando_site01.rar)",
};

/** Rosto da Tina, recortado de tinaHalf (scripts/recortar-tina-rosto.py): avatar ao lado das falas. */
export const tinaFace = { src: "/media/tina/tina-rosto.webp", width: 320, height: 320 };
