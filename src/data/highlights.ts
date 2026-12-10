import type { LaunchSlot } from "./launches";

/**
 * Vitrine de destaques da home: armações que estão vendendo bastante, segundo a
 * DT Log (pedido de 2026-12-10, no lugar da vitrine de lançamentos na home).
 *
 * Mesmo formato da vitrine de lançamentos (ver launches.ts): `productSlug` do
 * produto cadastrado e, se houver, `tina` com a foto dela usando EXATAMENTE
 * esse óculos. Enquanto `productSlug` estiver vazio, o espaço aparece como
 * estrutura (sem nome, sem preço, sem foto de óculos).
 */
export const highlightSlots: LaunchSlot[] = [
  { id: "destaque-01" },
  { id: "destaque-02" },
  { id: "destaque-03" },
];
