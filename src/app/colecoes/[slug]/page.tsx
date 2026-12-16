import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { ImagemAmpla } from "@/components/conteudo/Blocos";
import { ProductCard } from "@/components/product/ProductCard";
import { ButtonLink } from "@/components/ui/Button";
import { colecoes } from "@/data/colecoes";
import { getBrand } from "@/data/brands";
import { getAllProducts } from "@/lib/catalog";
import { colecaoHref, colecaoPorSlug, colecoesPublicadas } from "@/lib/colecoes";
import { pageMetadata } from "@/lib/seo";
import { todayISO } from "@/lib/format";

/**
 * Modelo comum da página de uma coleção: chamada, nome, resumo, imagem ampla real, texto da DT Log,
 * marcas da coleção, modelos cadastrados (campo `collection` do produto) e as outras coleções.
 * Coleções com página própria (como a Fotossensível) redirecionam para ela.
 */
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return colecoes.map((c) => ({ slug: c.slug }));
}

export const dynamicParams = false;
export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = colecaoPorSlug(slug);
  if (!c) return {};
  const agendada = !!c.lancadaEm && c.lancadaEm > todayISO();
  return pageMetadata({
    title: c.nome,
    description: c.resumo,
    path: colecaoHref(c),
    image: { url: c.capa.src, width: c.capa.width, height: c.capa.height, alt: c.capa.alt },
    noindex: agendada,
  });
}

export default async function ColecaoPage({ params }: Props) {
  const { slug } = await params;
  const c = colecaoPorSlug(slug);
  if (!c || (c.lancadaEm && c.lancadaEm > todayISO())) notFound();
  if (c.href) permanentRedirect(c.href);

  const produtos = getAllProducts().filter((p) => p.collection === c.slug);
  const marcas = (c.marcas ?? []).map((m) => getBrand(m)).filter((b) => !!b);
  const outras = colecoesPublicadas().filter((x) => x.slug !== c.slug);

  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { href: "/colecoes", label: "Coleções" }, { label: c.nome }]} eyebrow={c.chamada ?? "Coleção"} title={c.nome}>
        <p className="mt-6 max-w-[56ch] text-[18px] leading-relaxed text-graphite">{c.resumo}</p>
      </PageHeader>

      <div className="container-dt">
        <ImagemAmpla imagem={c.capa} priority proporcao="aspect-[4/3] sm:aspect-[16/9]" />
      </div>

      {(!!c.descricao?.length || marcas.length > 0) && (
        <section aria-labelledby="sobre-colecao" className="container-dt grid gap-10 py-16 md:grid-cols-12 md:py-24">
          <h2 id="sobre-colecao" className="stretch-semi text-[clamp(1.6rem,3vw,2.4rem)] font-[600] leading-tight tracking-[-0.03em] md:col-span-4">
            Sobre a coleção
          </h2>
          <div className="md:col-span-8">
            <div className="max-w-[64ch] space-y-4 text-[17px] leading-relaxed text-graphite">
              {c.descricao?.map((p, i) => <p key={i}>{p}</p>)}
            </div>
            {marcas.length > 0 && (
              <ul className="mt-8 flex flex-wrap gap-2" aria-label="Marcas da coleção">
                {marcas.map((b) => (
                  <li key={b.slug}>
                    <Link href={`/marcas/${b.slug}`} className="inline-flex min-h-10 items-center rounded-full border border-ink/10 px-4 text-[13px] font-[560] hover:border-ink">
                      {b.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="modelos-colecao" className="container-dt pb-20">
        <div className="flex items-baseline justify-between gap-4 border-b border-ink/10 pb-4">
          <h2 id="modelos-colecao" className="text-[18px] font-[600]">Modelos da coleção</h2>
          <p className="tabular text-[13px] text-steel">{produtos.length}</p>
        </div>
        {produtos.length ? (
          <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
            {produtos.map((p, i) => (
              <li key={p.slug}>
                <ProductCard product={p} priority={i < 4} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-8 flex flex-col items-start gap-4 rounded-[22px] bg-mist p-8 md:p-12">
            <p className="destaque text-[clamp(1.8rem,3.6vw,2.8rem)] font-[600] leading-none tracking-[-0.04em]">Modelos em cadastro.</p>
            <p className="max-w-[52ch] text-[15px] leading-relaxed text-graphite">
              Os modelos da {c.nome} aparecem aqui, com fotos, cores e preços reais, assim que forem cadastrados.
            </p>
            <ButtonLink href="/armacoes" variant="outline" size="sm">Ver o catálogo</ButtonLink>
          </div>
        )}
      </section>

      {outras.length > 0 && (
        <nav aria-label="Outras coleções" className="container-dt pb-24 md:pb-32">
          <p className="label text-steel">Outras coleções</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {outras.map((o) => (
              <li key={o.slug}>
                <Link href={colecaoHref(o)} className="inline-flex min-h-11 items-center rounded-full border border-ink/10 px-5 text-[14px] font-[560] hover:border-ink">
                  {o.nome}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
