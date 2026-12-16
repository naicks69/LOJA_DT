import { brands } from "@/data/brands";
import { descricoesMarcas } from "@/data/conteudo";

/**
 * Descrição única de cada marca para os buscadores: o texto oficial da marca, quando a DT Log enviar
 * (src/data/conteudo.ts → descricoesMarcas); até lá, uma frase só com fatos do site.
 */
export function descricaoDaMarca(slug: string, nome: string): string {
  const oficial = descricoesMarcas[slug]?.paragrafos[0];
  if (oficial) return resumir(oficial);
  return `${nome}: uma das ${brands.length} marcas da DT Log. Fotografias reais de uma armação da linha e os modelos ${nome} à medida que entram no catálogo.`;
}

/** Corta um texto em até `max` caracteres sem partir palavra. */
export function resumir(texto: string, max = 160): string {
  const t = texto.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

/**
 * Descrição do produto para os buscadores: o primeiro parágrafo do texto oficial do modelo (cortado em
 * 160 caracteres) ou, sem texto, uma frase só com o nome e a marca.
 */
export function descricaoDoProduto(p: { name: string; description?: string }, marca: string): string {
  const primeiro = p.description?.split(/\n\s*\n/)[0]?.trim();
  return primeiro ? resumir(primeiro) : `${p.name}, da ${marca}: fotos e cores do modelo na DT Log.`;
}
