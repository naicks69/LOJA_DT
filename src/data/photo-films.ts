// Gerado por scripts/preparar-fotossensivel.py — não edite à mão.
// Filmes Full HD da Coleção Fotossensível (originais em assets-originais/videos-fotossensivel-fullhd/).
export const photoFilms = {
  creme: {
    src: "/media/fotossensivel/creme-5f0991fb.mp4",
    srcMobile: "/media/fotossensivel/creme-mobile-7f3f8525.mp4",
    poster: "/media/fotossensivel/creme-poster-f2af0153.webp",
    swatch: "/media/fotossensivel/cor-creme-1234dd7d.webp",
    duration: 15.0,
    original: "fotocroma_3_FULL.mp4",
    lensTest: { from: 6.2, to: 9.6, frames: { base: "/media/fotossensivel/teste/creme-1440-714e504b", count: 41 }, framesMobile: { base: "/media/fotossensivel/teste/creme-860-1bfad4b7", count: 41 } },
  },
  dourada: {
    src: "/media/fotossensivel/dourada-a80d82fe.mp4",
    srcMobile: "/media/fotossensivel/dourada-mobile-305fb845.mp4",
    poster: "/media/fotossensivel/dourada-poster-187048cf.webp",
    swatch: "/media/fotossensivel/cor-dourada-5c368cc4.webp",
    duration: 15.0,
    original: "fotocro_1_FULL.mp4",
    lensTest: { from: 4.6, to: 7.6, frames: { base: "/media/fotossensivel/teste/dourada-1440-2f8f1b13", count: 36 }, framesMobile: { base: "/media/fotossensivel/teste/dourada-860-1fb9a51c", count: 36 } },
  },
  marrom: {
    src: "/media/fotossensivel/marrom-078bf2ff.mp4",
    srcMobile: "/media/fotossensivel/marrom-mobile-cc884b6f.mp4",
    poster: "/media/fotossensivel/marrom-poster-2e90ac57.webp",
    swatch: "/media/fotossensivel/cor-marrom-46cc4cde.webp",
    duration: 14.96,
    original: "FOTOCR_2_FULL.mp4",
    lensTest: { from: 3.45, to: 6.4, frames: { base: "/media/fotossensivel/teste/marrom-1440-bd1c6373", count: 35 }, framesMobile: { base: "/media/fotossensivel/teste/marrom-860-1be19f6e", count: 35 } },
  },
} as const;
