import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { ArtigoCard, EditorialVazio } from "@/components/conteudo/Artigo";
import { JsonLd } from "@/components/seo/JsonLd";
import { CATEGORIAS_EDITORIAIS } from "@/data/editorial";
import { artigoHref, artigosPublicados, editorialAtivo } from "@/lib/editorial";
import { listaJsonLd } from "@/lib/dados-estruturados";
import { pageMetadata } from "@/lib/seo";

/** Regera a cada hora: artigos agendados entram sem novo deploy. */
export const revalidate = 3600;

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: "Editorial",
    description: "Conteúdos da DT Log sobre cuidados com armações, tendências de eyewear, estilo, materiais e dicas de conservação.",
    path: "/editorial",
    // Fora dos buscadores e dos menus até o primeiro artigo publicado (src/data/editorial.ts).
    noindex: !editorialAtivo(),
  });
}

export default function EditorialPage() {
  const artigos = artigosPublicados();
  const [destaque, ...demais] = artigos;
  return (
    <>
      {artigos.length > 0 && <JsonLd dados={listaJsonLd(artigos.map((a) => ({ nome: a.titulo, href: artigoHref(a) })))} />}
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { label: "Editorial" }]} eyebrow="Editorial" title="Editorial">
        <p className="mt-6 max-w-[56ch] text-[18px] leading-relaxed text-graphite">
          Cuidados com armações, tendências de eyewear, estilo, materiais e dicas de conservação.
        </p>
      </PageHeader>

      <nav aria-label="Temas do editorial" className="container-dt">
        <ul className="flex flex-wrap gap-2 border-b border-ink/10 pb-8">
          {CATEGORIAS_EDITORIAIS.map((c) => (
            <li key={c.slug}>
              <Link href={`/editorial/${c.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-ink/10 px-5 text-[14px] font-[560] hover:border-ink">
                {c.nome}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-label="Artigos" className="container-dt pb-24 pt-12 md:pb-32">
        {destaque ? (
          <>
            <ArtigoCard artigo={destaque} destaque />
            {demais.length > 0 && (
              <ul className="mt-16 grid gap-x-5 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
                {demais.map((a) => (
                  <li key={`${a.categoria}/${a.slug}`}>
                    <ArtigoCard artigo={a} />
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <EditorialVazio />
        )}
      </section>
    </>
  );
}
