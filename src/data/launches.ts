import type { ProductImage } from "@/types/catalog";

/**
 * Vitrine de lançamentos com a Tina, embaixadora digital da DT Log.
 *
 * Cada espaço recebe:
 *  - `productSlug`: o slug do produto cadastrado em products.json (fase 2);
 *  - `tina`: a fotografia da Tina usando EXATAMENTE esse óculos
 *    (salvar em public/media/tina/). Sem a foto, o card mostra o aviso
 *    "foto em produção" — nunca outra imagem no lugar.
 *
 * Enquanto `productSlug` estiver vazio, o espaço aparece como estrutura
 * (sem nome, sem preço, sem foto de óculos).
 */
export interface LaunchSlot {
  id: string;
  productSlug?: string;
  /** Foto real da armação quando o produto ainda não está cadastrado (ex.: destaques). */
  frame?: ProductImage;
  tina?: ProductImage;
}

export const launchSlots: LaunchSlot[] = [
  { id: "lancamento-01" },
  { id: "lancamento-02" },
  { id: "lancamento-03" },
];
