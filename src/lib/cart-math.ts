export interface PricedLine {
  unitPrice: number | null;
  qty: number;
  demo?: boolean;
}

export const cartCount = (lines: PricedLine[]) => lines.reduce((n, l) => n + l.qty, 0);

/** Soma em centavos para evitar erros de ponto flutuante. */
export const cartSubtotal = (lines: PricedLine[]) =>
  lines.reduce((sum, l) => sum + (l.unitPrice == null ? 0 : Math.round(l.unitPrice * 100) * l.qty), 0) / 100;

export const cartHasUnpriced = (lines: PricedLine[]) => lines.some((l) => l.unitPrice == null);
export const cartHasDemo = (lines: PricedLine[]) => lines.some((l) => l.demo);
