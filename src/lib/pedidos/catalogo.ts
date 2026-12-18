import { getAllProducts } from "@/lib/catalog";
import { getCategory } from "@/data/categories";
import type { PecaDoCatalogo } from "./montar";

/** As peças que podem entrar num pedido (só as reais, importadas da Tray). Só no servidor. */
let mapa: Map<string, PecaDoCatalogo> | null = null;

export function pecasDoCatalogo(): ReadonlyMap<string, PecaDoCatalogo> {
  mapa ??= new Map(
    getAllProducts()
      .filter((p) => !p.demo && p.id.startsWith("tray-"))
      .map((p) => [p.id, { id: p.id, slug: p.slug, nome: p.name, marca: getCategory(p.category)?.name ?? p.category }]),
  );
  return mapa;
}
