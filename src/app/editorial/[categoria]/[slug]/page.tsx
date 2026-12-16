import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArtigoView } from "@/components/conteudo/Artigo";
import { JsonLd } from "@/components/seo/JsonLd";
import { artigos } from "@/data/editorial";
import { artigoHref, artigoPorSlug } from "@/lib/editorial";
import { artigoJsonLd } from "@/lib/dados-estruturados";
import { todayISO } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ categoria: string; slug: string }> };

export function generateStaticParams() {
  return artigos.map((a) => ({ categoria: a.categoria, slug: a.slug }));
}

export const dynamicParams = false;
/** Regera a cada hora: o artigo só abre a partir da data de publicação. */
export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { categoria, slug } = await params;
  const a = artigoPorSlug(categoria, slug);
  if (!a) return {};
  return pageMetadata({
    title: a.titulo,
    description: a.resumo,
    path: artigoHref(a),
    type: "article",
    image: { url: a.capa.src, width: a.capa.width, height: a.capa.height, alt: a.capa.alt },
  });
}

export default async function ArtigoPage({ params }: Props) {
  const { categoria, slug } = await params;
  const a = artigoPorSlug(categoria, slug);
  if (!a || a.data > todayISO()) notFound();
  return (
    <>
      <JsonLd
        dados={artigoJsonLd({ titulo: a.titulo, resumo: a.resumo, path: artigoHref(a), data: a.data, atualizadoEm: a.atualizadoEm, autor: a.autor, imagem: a.capa.src })}
      />
      <ArtigoView artigo={a} />
    </>
  );
}
