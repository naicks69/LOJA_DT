import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { ArtigoCard, EditorialVazio } from "@/components/conteudo/Artigo";
import { CATEGORIAS_EDITORIAIS } from "@/data/editorial";
import { artigosDaCategoria, categoriaEditorial } from "@/lib/editorial";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ categoria: string }> };

export function generateStaticParams() {
  return CATEGORIAS_EDITORIAIS.map((c) => ({ categoria: c.slug }));
}

export const dynamicParams = false;
export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { categoria } = await params;
  const c = categoriaEditorial(categoria);
  if (!c) return {};
  return pageMetadata({
    title: `${c.nome} · Editorial`,
    description: `${c.descricao} Conteúdo editorial da DT Log.`,
    path: `/editorial/${c.slug}`,
    // Tema sem artigo publicado fica fora dos buscadores.
    noindex: artigosDaCategoria(c.slug).length === 0,
  });
}

export default async function CategoriaEditorialPage({ params }: Props) {
  const { categoria } = await params;
  const c = categoriaEditorial(categoria);
  if (!c) notFound();
  const artigos = artigosDaCategoria(c.slug);
  return (
    <>
      <PageHeader
        crumbs={[{ href: "/", label: "Início" }, { href: "/editorial", label: "Editorial" }, { label: c.nome }]}
        eyebrow="Editorial"
        title={c.nome}
        size="md"
      >
        <p className="mt-6 max-w-[56ch] text-[18px] leading-relaxed text-graphite">{c.descricao}</p>
      </PageHeader>

      <section aria-label={`Artigos: ${c.nome}`} className="container-dt pb-16">
        {artigos.length ? (
          <ul className="grid gap-x-5 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {artigos.map((a) => (
              <li key={a.slug}>
                <ArtigoCard artigo={a} />
              </li>
            ))}
          </ul>
        ) : (
          <EditorialVazio tema={c.nome} />
        )}
      </section>

      <nav aria-label="Outros temas" className="container-dt pb-24 md:pb-32">
        <p className="label text-steel">Outros temas</p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {CATEGORIAS_EDITORIAIS.filter((x) => x.slug !== c.slug).map((x) => (
            <li key={x.slug}>
              <Link href={`/editorial/${x.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-ink/10 px-5 text-[14px] font-[560] hover:border-ink">
                {x.nome}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
