import type { Metadata } from "next";
import { ogImage, pageMetadata } from "@/lib/seo";
import { CatalogView } from "@/components/catalog/CatalogView";
import { JsonLd } from "@/components/seo/JsonLd";
import { trilhaJsonLd } from "@/lib/dados-estruturados";
import { getAllProducts, resumoParaLista } from "@/lib/catalog";

export const metadata: Metadata = pageMetadata({
  title: "Armações",
  description:
    "Catálogo DT Log por categoria: DT Eyewear, VDT, ICON e as demais marcas da casa, além de Essência, Acessórios, Elo e Vew. Filtros por cor e preço.",
  path: "/armacoes",
  image: ogImage("armacoes", "Armações DT Log: armação estilo gatinho cinza translúcida"),
});

/**
 * Lê os filtros da URL no servidor: assim o catálogo vem inteiro no HTML (com a categoria, a cor ou a busca do
 * link). Antes, a página saía com um esqueleto cinza e só era montada quando o JavaScript chegava: no
 * celular, o conteúdo aparecia cerca de 3 s depois, e a troca empurrava o rodapé (docs/PERFORMANCE.md).
 * Sem Suspense aqui: com a página montada no servidor, o esqueleto não tem mais função.
 */
export default async function ArmacoesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await searchParams;
  return (
    <>
      <JsonLd dados={trilhaJsonLd([{ href: "/", label: "Início" }, { label: "Armações" }])} />
      <CatalogView produtos={getAllProducts().map(resumoParaLista)} />
    </>
  );
}
