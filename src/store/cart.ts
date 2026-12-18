"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { armazenamentoLocalSeguro } from "@/lib/armazenamento-seguro";
import { campoSalvo, sanearLinhas } from "@/lib/estado-salvo";

/** Unidades de uma mesma peça na sacola (a loja pode repetir o modelo; o mínimo da primeira compra é 20). */
export const MAX_QTY = 99;
/** Nome do item no armazenamento local (também listado na Política de Cookies). */
export const CHAVE_SACOLA = "dt-carrinho";

export interface CartLine {
  /** Chave única: produto + variação. */
  key: string;
  productId: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  colorName?: string;
  colorHex?: string;
  image?: string;
  /** Preço unitário; `null` = sem preço definido (ex.: demonstração). */
  unitPrice: number | null;
  qty: number;
  demo?: boolean;
  /** Limite de estoque quando informado. */
  maxQty?: number;
}

interface CartState {
  lines: CartLine[];
  add: (line: Omit<CartLine, "key" | "qty">, qty?: number) => void;
  remove: (key: string) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
}

export const lineKey = (productId: string, sku: string) => `${productId}::${sku}`;

const clampQty = (qty: number, max?: number) => Math.max(1, Math.min(qty, max ?? MAX_QTY, MAX_QTY));

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (line, qty = 1) =>
        set((s) => {
          const key = lineKey(line.productId, line.sku);
          const existing = s.lines.find((l) => l.key === key);
          if (existing) {
            return {
              lines: s.lines.map((l) => (l.key === key ? { ...l, qty: clampQty(l.qty + qty, l.maxQty) } : l)),
            };
          }
          return { lines: [...s.lines, { ...line, key, qty: clampQty(qty, line.maxQty) }] };
        }),
      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      setQty: (key, qty) =>
        set((s) => ({
          lines: qty < 1 ? s.lines.filter((l) => l.key !== key) : s.lines.map((l) => (l.key === key ? { ...l, qty: clampQty(qty, l.maxQty) } : l)),
        })),
      clear: () => set({ lines: [] }),
    }),
    {
      name: CHAVE_SACOLA,
      storage: createJSONStorage(armazenamentoLocalSeguro),
      skipHydration: true,
      version: 1,
      // Só a lista vai para o navegador; ao ler de volta, cada item é conferido (src/lib/estado-salvo.ts):
      // um dado quebrado some sozinho em vez de derrubar o site.
      partialize: (s) => ({ lines: s.lines }),
      migrate: (salvo) => ({ lines: sanearLinhas(campoSalvo(salvo, "lines"), MAX_QTY) }),
      merge: (salvo, atual) => ({ ...atual, lines: sanearLinhas(campoSalvo(salvo, "lines"), MAX_QTY) }),
    },
  ),
);

/* Cálculos puros (testados em src/lib/cart-math.test.ts) */
export { cartCount, cartSubtotal, cartHasUnpriced, cartHasDemo } from "@/lib/cart-math";
