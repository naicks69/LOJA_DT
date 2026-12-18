const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Decisão da DT Log (2026-12-18): o preço das peças aparece só para a loja que entrou com login.
 * O catálogo público (products.json, importado da Tray) não leva preço; sem preço, o site mostra este aviso.
 */
export const PRECO_PARA_LOJISTAS = "Preço para lojistas";

export function formatPrice(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return PRECO_PARA_LOJISTAS;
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

const dateLong = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const dateShort = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
const isoInBrazil = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Sao_Paulo" });

/** Data AAAA-MM-DD → meio-dia UTC (evita trocar de dia por fuso). */
function fromISODate(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

/** "2026-12-10" → "10 de dezembro de 2026". */
export function formatDateLong(iso: string): string {
  return dateLong.format(fromISODate(iso));
}

/** "2026-12-10" → "10/12/2026". */
export function formatDateShort(iso: string): string {
  return dateShort.format(fromISODate(iso));
}

/** Hoje no horário de Brasília, como AAAA-MM-DD. */
export function todayISO(now: Date = new Date()): string {
  return isoInBrazil.format(now);
}
