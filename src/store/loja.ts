"use client";

import { useEffect } from "react";
import { create } from "zustand";

/**
 * A loja da sessão no navegador (src/app/api/conta/loja/route.ts): se entrou, se é administradora, quantas
 * peças a próxima compra exige e o preço das peças. Fica só na memória da aba (nada no armazenamento do
 * navegador) e é lida uma vez por página aberta; entrar, sair ou fazer um pedido pede uma leitura nova.
 */

export type RespostaDaLoja =
  | { logado: false }
  | {
      logado: true;
      nome: string;
      loja: string;
      admin: boolean;
      temCnpj: boolean;
      /** Peças exigidas na próxima compra: 20 na primeira compra da loja nova, 0 depois. */
      minimo: number;
      /** Centavos por peça do catálogo ("tray-123") que a Tray deixa comprar agora; null = a Tray não respondeu. */
      precos: Record<string, number> | null;
    };

type Estado = { estado: "inicial" | "carregando" | "erro" } | ({ estado: "pronto" } & RespostaDaLoja);

interface LojaState {
  atual: Estado;
  carregar: (forcar?: boolean) => Promise<void>;
}

let andamento: Promise<void> | null = null;

export const useLojaStore = create<LojaState>()((set, get) => ({
  atual: { estado: "inicial" },
  carregar: (forcar = false) => {
    const a = get().atual.estado;
    if (!forcar && (a === "pronto" || a === "carregando")) return andamento ?? Promise.resolve();
    set({ atual: { estado: "carregando" } });
    andamento = fetch("/api/conta/loja", { credentials: "same-origin", cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const corpo = (await r.json()) as RespostaDaLoja;
        set({ atual: { estado: "pronto", ...corpo } });
      })
      .catch(() => set({ atual: { estado: "erro" } }))
      .finally(() => {
        andamento = null;
      });
    return andamento;
  },
}));

/** Lê a loja da sessão (na primeira vez que alguma tela pede). */
export function useLoja(): Estado {
  const atual = useLojaStore((s) => s.atual);
  const carregar = useLojaStore((s) => s.carregar);
  useEffect(() => {
    void carregar();
  }, [carregar]);
  return atual;
}

/** Depois de entrar, sair ou criar um pedido. */
export const recarregarLoja = () => useLojaStore.getState().carregar(true);

export type LojaPronta = Extract<Estado, { estado: "pronto"; logado: true }>;
export const lojaLogada = (e: Estado): e is LojaPronta => e.estado === "pronto" && e.logado;

/** Preço da peça para a loja logada, em reais (ou por que não há preço para mostrar). */
export function precoParaLoja(e: Estado, productId: string): { tipo: "visitante" } | { tipo: "carregando" } | { tipo: "preco"; reais: number } | { tipo: "sem-preco" } | { tipo: "fora" } {
  if (e.estado === "inicial" || e.estado === "carregando") return { tipo: "carregando" };
  if (!lojaLogada(e)) return { tipo: "visitante" };
  if (!e.precos) return { tipo: "fora" };
  const c = e.precos[productId];
  return c == null ? { tipo: "sem-preco" } : { tipo: "preco", reais: c / 100 };
}
