"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { armazenamentoLocalSeguro } from "@/lib/armazenamento-seguro";
import { campoSalvo, sanearSlugs } from "@/lib/estado-salvo";

/** Nome do item no armazenamento local (também listado na Política de Cookies). */
export const CHAVE_FAVORITOS = "dt-favoritos";

interface FavoritesState {
  slugs: string[];
  toggle: (slug: string) => boolean;
  has: (slug: string) => boolean;
  clear: () => void;
}

export const useFavorites = create<FavoritesState>()(
  persist(
    (set, get) => ({
      slugs: [],
      toggle: (slug) => {
        const on = !get().slugs.includes(slug);
        set((s) => ({ slugs: on ? [slug, ...s.slugs] : s.slugs.filter((x) => x !== slug) }));
        return on;
      },
      has: (slug) => get().slugs.includes(slug),
      clear: () => set({ slugs: [] }),
    }),
    {
      name: CHAVE_FAVORITOS,
      storage: createJSONStorage(armazenamentoLocalSeguro),
      skipHydration: true,
      version: 1,
      // Ao ler de volta, a lista é conferida (src/lib/estado-salvo.ts): dado quebrado não derruba a página.
      partialize: (s) => ({ slugs: s.slugs }),
      migrate: (salvo) => ({ slugs: sanearSlugs(campoSalvo(salvo, "slugs")) }),
      merge: (salvo, atual) => ({ ...atual, slugs: sanearSlugs(campoSalvo(salvo, "slugs")) }),
    },
  ),
);
