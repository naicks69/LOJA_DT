"use client";

import { useSyncExternalStore } from "react";

/** matchMedia reativo, seguro para SSR (servidor assume `false`). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const useIsMobile = () => useMediaQuery("(max-width: 767px)");
export const useFinePointer = () => useMediaQuery("(hover: hover) and (pointer: fine)");
export const usePrefersReducedMotion = () => useMediaQuery("(prefers-reduced-motion: reduce)");

const noop = () => () => {};
/** `false` no servidor e na hidratação; `true` depois. Evita que o HTML do
 *  servidor escolha a versão errada (desktop/celular) de um vídeo. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

/** Tela em retrato (celular em pé, tablet em pé). */
export const usePortrait = () => useMediaQuery("(orientation: portrait)");
