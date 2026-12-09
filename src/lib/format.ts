const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatPrice(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "Preço a definir";
  return brl.format(value);
}

export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}
