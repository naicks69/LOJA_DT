/**
 * Configuração das mídias reais usadas nas experiências da página inicial.
 * Arquivos gerados por scripts/processar-videos.sh a partir de assets-originais/.
 * Os rótulos descrevem apenas o que aparece nos vídeos (cor, acabamento, detalhe);
 * a marca só é citada quando está visível na própria peça.
 */
import { HERO_VERSAO } from "./hero-versao";
import { photoFilms } from "./photo-films";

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
 * (paisagem 1920×1080, retrato 720×1560 — a proporção das telas de celular).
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
    "VDT KIDS cinza translúcida com hastes laranja",
    "solar infantil azul-marinho com hastes amarelas",
    "solar tartaruga com medalhão dourado",
    "bordô com pingente de coração",
    "preta com hastes de corrente dourada",
    "solar OZZY tartaruga com ornamento dourado na haste",
    "sem aro com hastes pretas",
    "óculos de segurança transparente com hastes pretas",
    "esportivo DTRACK vermelho com lente espelhada",
  ],
  /** Vídeos Full HD de origem, em assets-originais/videos-apresentacao-fullhd/. */
  originals: [
    "9.mp4",
    "3.mp4",
    "6.mp4",
    "Eyewear_commercial_video_production_10d04396_1080p.mp4",
    "Criar_comercial_de_oculos_luxo_292692cc_1080p.mp4",
    "4.mp4",
    "Eyewear_commercial_video_production_98d69e6d_1080p.mp4",
    "DTRACK_sports_eyewear_commercial_5ff1e781_1080p.mp4",
    "Eyewear_commercial_production_pr__7be67548_1080p.mp4",
    "Children_sunglasses_commercial_p__8d502d75_1080p.mp4",
    "Safety_eyewear_commercial_produc__f0c132d6_1080p.mp4",
    "Eyewear_commercial_video_production_a3757fab_1080p.mp4",
  ],
};

/**
 * Interlúdio "Em movimento" — storytelling com dois dos vídeos de apresentação. Desde 2026-12-17 o
 * segundo cartão mostra a VDT KIDS cinza (cor diferente do bordô ao lado) no lugar da solar gatinho
 * rosa com hastes lilás; o vídeo começa aos 2,05 s do original (scripts/processar-videos.sh).
 */
export const interludeReel: ReelItem[] = [
  { id: "bordo-coracao", label: "Bordô e pingente", detail: "Pingente de coração dourado na haste", stage: "#c9c8be", original: "WhatsApp Video 2026-12-08 at 16.08.07.mp4", ...v("bordo-pingente-coracao") },
  { id: "vdt-kids-cinza", label: "Cinza e laranja", brand: "VDT KIDS", detail: "VDT KIDS translúcida com hastes laranja", stage: "#cdcccd", original: "Eyewear_commercial_video_production_10d04396_1080p.mp4", ...v("vdt-kids-cinza") },
];

/* ───────────── Coleção Fotossensível (antes "Monocromática") ───────────── */

/**
 * As cores da vitrine Fotossensível: cada uma com o seu filme real (sem áudio). Trocar de cor
 * mantém o segundo do filme (módulo a duração de cada um), então os filmes não recomeçam.
 * Lentes (informado pela DT Log em 2026-12-10): fotocromáticas nas três cores — escurecem em
 * contato com raios UV e clareiam de volta em ambientes fechados ou sem UV.
 * Filmes em Full HD (1920×1080) enviados em 2026-12-11, gerados por scripts/preparar-fotossensivel.py
 * (mapa em photo-films.ts). Antes eram dois filmes em 1280×720 e o da cor Creme de 2026-12-10.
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
  /**
   * Teste virtual: trecho do filme (segundos) que vai da lente clara à escura, escolhido quadro a
   * quadro em 2026-12-11 (scripts/preparar-fotossensivel.py), e os quadros reais desse trecho
   * (12 por segundo) para o computador e para o celular: <base>/00.webp … <base>/<count-1>.webp.
   */
  lensTest: {
    from: number;
    to: number;
    frames: { base: string; count: number };
    framesMobile: { base: string; count: number };
  };
}

export const monoColors: MonoColor[] = [
  {
    id: "creme",
    label: "Creme",
    piece: "Sem aro, hastes creme com emblema; as lentes fotocromáticas escurecem quando a luz do sol entra",
    ...photoFilms.creme,
  },
  {
    id: "dourada",
    label: "Dourada",
    piece: "Sem aro, haste dourada com textura geométrica e placa pentagonal em relevo",
    ...photoFilms.dourada,
  },
  {
    id: "marrom",
    label: "Marrom",
    piece: "Sem aro, hastes marrons com emblema metálico na dobradiça",
    ...photoFilms.marrom,
  },
];

/**
 * Tina da cintura para cima, acenando, com sorriso fechado e fundo transparente (imagem enviada pela DT Log
 * em 2026-12-17). Sem óculos. Termina no quadril: fica sempre apoiada na base do quadro (a mão e o cotovelo
 * não encostam nas bordas da foto). No card de "Novidades com a Tina" (página inicial e /novidades) fica no
 * canto inferior direito; no quadro "Oi! Eu sou a Tina." dos destaques e dos lançamentos, centralizada.
 * A de corpo inteiro de abertura enviada no mesmo dia ("Tina acenando - 2026-12-17.webp") segue guardada.
 */
export const tinaCintura = {
  src: "/media/tina/tina-cintura.webp",
  width: 1024,
  height: 1535,
  original: "Tina meio corpo sorriso fechado - 2026-12-17.webp",
};

/**
 * Tina de corpo inteiro, acenando, com sorriso fechado e fundo transparente (imagem enviada pela DT Log em
 * 2026-12-17). Sem óculos. Usada nas imagens de compartilhamento da página inicial e de Novidades
 * (scripts/gerar-og.ts). Os pés tocam a borda de baixo: fica sempre apoiada na base do quadro.
 */
export const tinaNovidades = {
  src: "/media/tina/tina-novidades.webp",
  width: 1024,
  height: 1535,
  original: "Tina acenando sorriso fechado - 2026-12-17.webp",
};

/**
 * Tina da cintura para cima, acenando (fundo transparente). O original termina
 * no quadril e corta o cotovelo direito na borda: deve ficar encostada no canto
 * inferior direito do quadro. Sem óculos. Até 2026-12-17 ficava em "Novidades com a Tina"; hoje
 * é a imagem das páginas de conteúdo (imagens-conteudo.ts) e a origem do avatar tinaFace.
 */
export const tinaHalf = {
  src: "/media/tina/tina-meio-corpo.webp",
  width: 1024,
  height: 1536,
  original: "tina_acenando_site01.png (de tina_acenando_site01.rar)",
};

/** Rosto da Tina, recortado de tinaHalf (scripts/recortar-tina-rosto.py): avatar ao lado das falas. */
export const tinaFace = { src: "/media/tina/tina-rosto.webp", width: 320, height: 320 };
