"use client";

import { create } from "zustand";

export interface Toast {
  id: number;
  message: string;
  /** "erro": falha (ícone de alerta, nunca o de "certo") e fica mais tempo na tela. */
  tone?: "default" | "signal" | "erro";
  action?: { label: string; href?: string; onClick?: "open-cart" };
}

interface UIState {
  cartOpen: boolean;
  searchOpen: boolean;
  menuOpen: boolean;
  /** Teste virtual da lente aberto no celular: o botão "voltar ao topo" sai para não cobrir o controle. */
  lensTestOpen: boolean;
  hydrated: boolean;
  toasts: Toast[];
  cartBump: number;
  setCart: (open: boolean) => void;
  setSearch: (open: boolean) => void;
  setMenu: (open: boolean) => void;
  setLensTest: (open: boolean) => void;
  setHydrated: () => void;
  toast: (t: Omit<Toast, "id">) => void;
  dismiss: (id: number) => void;
  bumpCart: () => void;
}

let seq = 0;

export const useUI = create<UIState>()((set) => ({
  cartOpen: false,
  searchOpen: false,
  menuOpen: false,
  lensTestOpen: false,
  hydrated: false,
  toasts: [],
  cartBump: 0,
  setCart: (cartOpen) => set({ cartOpen, searchOpen: false, menuOpen: false }),
  setSearch: (searchOpen) => set({ searchOpen, cartOpen: false, menuOpen: false }),
  setMenu: (menuOpen) => set({ menuOpen }),
  setLensTest: (lensTestOpen) => set({ lensTestOpen }),
  setHydrated: () => set({ hydrated: true }),
  toast: (t) => {
    const id = ++seq;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...t, id }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), t.tone === "erro" ? 6000 : 3800);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
  bumpCart: () => set((s) => ({ cartBump: s.cartBump + 1 })),
}));
