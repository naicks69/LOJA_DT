import { useSyncExternalStore } from "react";

/**
 * Fim do carregamento da página (docs/PERFORMANCE.md): o que não aparece de cara (os filmes grandes,
 * o código do menu, da busca e da sacola) espera o "load" e um respiro da CPU, para não disputar a
 * conexão e o processador com o que aparece primeiro.
 */
let carregou = false;
let ouvindoCarga = false;
const esperandoCarga = new Set<() => void>();

function marcarCarregada() {
  if (carregou) return;
  carregou = true;
  esperandoCarga.forEach((f) => f());
  esperandoCarga.clear();
}

function inscreverCarga(cb: () => void) {
  if (carregou) return () => {};
  esperandoCarga.add(cb);
  if (!ouvindoCarga) {
    ouvindoCarga = true;
    // Depois do "load" (fotos, fontes e scripts da página já chegaram) e de um respiro da CPU
    const depois = () => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(marcarCarregada, { timeout: 1200 });
      else window.setTimeout(marcarCarregada, 200);
    };
    if (document.readyState === "complete") depois();
    else window.addEventListener("load", depois, { once: true });
  }
  return () => {
    esperandoCarga.delete(cb);
  };
}

/**
 * `true` quando a página terminou de carregar: o que não aparece de cara começa a baixar só depois do que
 * aparece primeiro (HTML, CSS, fonte, scripts e a primeira imagem), em vez de disputar a conexão.
 */
export const usePaginaCarregada = () => useSyncExternalStore(inscreverCarga, () => carregou, () => false);
