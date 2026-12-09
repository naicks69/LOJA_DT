"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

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
    { name: "dt-favoritos", storage: createJSONStorage(() => localStorage), skipHydration: true, version: 1 },
  ),
);
