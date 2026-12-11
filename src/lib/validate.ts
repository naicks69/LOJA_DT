import type { Product } from "@/types/catalog";
import { categories } from "@/data/categories";

const catSet = new Set<string>(categories.map((c) => c.slug));

export interface ValidationIssue {
  index: number;
  id?: string;
  problem: string;
}

/**
 * Valida o JSON do catálogo. Itens inválidos são descartados (com aviso no
 * servidor) em vez de quebrar a loja — assim um erro de cadastro na fase 2
 * nunca derruba a página.
 */
export function validateProducts(input: unknown): { products: Product[]; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  if (!Array.isArray(input)) return { products: [], issues: [{ index: -1, problem: "products.json deve ser uma lista" }] };
  const seen = new Set<string>();
  const products: Product[] = [];
  input.forEach((raw, index) => {
    const p = raw as Partial<Product>;
    const fail = (problem: string) => issues.push({ index, id: typeof p?.id === "string" ? p.id : undefined, problem });
    if (!p || typeof p !== "object") return fail("item não é um objeto");
    for (const k of ["id", "code", "slug", "name"] as const) {
      if (typeof p[k] !== "string" || !p[k]) return fail(`campo obrigatório ausente: ${k}`);
    }
    if (!/^[a-z0-9-]+$/.test(p.slug!)) return fail("slug deve conter apenas letras minúsculas, números e hífens");
    if (seen.has(p.slug!)) return fail(`slug duplicado: ${p.slug}`);
    if (!p.category || !catSet.has(p.category)) return fail(`categoria desconhecida: ${String(p.category)}`);
    if (p.price !== null && (typeof p.price !== "number" || p.price < 0)) return fail("preço deve ser número ≥ 0 ou null");
    if (!Array.isArray(p.colors) || !Array.isArray(p.images) || !Array.isArray(p.variants)) return fail("colors, images e variants devem ser listas");
    if (!["disponivel", "sob-encomenda", "indisponivel"].includes(p.availability as string)) return fail("availability inválido");
    if (p.demo) return fail("itens de demonstração não podem ser cadastrados no catálogo real");
    seen.add(p.slug!);
    products.push(p as Product);
  });
  return { products, issues };
}
