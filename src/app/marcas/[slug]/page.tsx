import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { ogImage, pageMetadata } from "@/lib/seo";
import { Foto as Image } from "@/components/media/Foto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brands, getBrand } from "@/data/brands";
import { getProductsByBrand, resumoParaLista } from "@/lib/catalog";
import { ProductCard } from "@/components/product/ProductCard";
import { ButtonLink } from "@/components/ui/Button";
import { IconArrowLeft, IconArrowRight } from "@/components/icons/Icons";
import { pad2 } from "@/lib/format";
import { cn } from "@/lib/cn";
import { BrandStory } from "@/components/product/ProductInfo";
import { JsonLd } from "@/components/seo/JsonLd";
import { descricaoDaMarca } from "@/lib/descricoes";
import { trilhaJsonLd } from "@/lib/dados-estruturados";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return brands.map((b) => ({ slug: b.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const b = getBrand(slug);
  if (!b) return {};
  return pageMetadata({
    title: b.name,
    description: descricaoDaMarca(b.slug, b.name),
    path: `/marcas/${b.slug}`,
    image: ogImage(`marca-${b.slug}`, b.photoAlt),
  });
}

/** Tamanho, em letras, da palavra mais longa do nome da marca. */
/** A página da marca mostra uma amostra; a lista completa (com filtros e "Ver mais") fica no catálogo. */
const NA_PAGINA_DA_MARCA = 12;

const palavraMaisLonga = (nome: string) => Math.max(...nome.split(/\s+/).map((p) => p.length));

export default async function BrandPage({ params }: Props) {
  const { slug } = await params;
  const brand = getBrand(slug);
  if (!brand) notFound();
  const products = getProductsByBrand(brand.slug);
  const idx = brand.order - 1;
  const prev = brands[(idx - 1 + brands.length) % brands.length];
  const next = brands[(idx + 1) % brands.length];

  return (
    <>
      <JsonLd dados={trilhaJsonLd([{ href: "/", label: "Início" }, { href: "/marcas", label: "Marcas" }, { label: brand.name }])} />
      <section className="container-dt pb-16 pt-28 md:pt-32">
        <nav aria-label="Trilha de navegação" className="text-[12px] text-steel">
          <Link href="/" className="link-line hover:text-ink">Início</Link>
          <span aria-hidden="true"> / </span>
          <Link href="/marcas" className="link-line hover:text-ink">Marcas</Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page" className="text-graphite">{brand.name}</span>
        </nav>

        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="min-w-0 lg:col-span-7">
            <p className="label flex items-center gap-2 text-steel">
              <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Marca {pad2(brand.order)} de {brands.length}
            </p>
            <h1
              className={cn(
                "stretch-wide mt-4 break-words font-[700] leading-[0.86] tracking-[-0.04em]",
                // Nome com palavra muito longa ("SEGURANÇA") não cabia em celulares de 320–360 px no tamanho mínimo
                // padrão e empurrava a página para o lado; só esses nomes descem um pouco no celular.
                palavraMaisLonga(brand.name) >= 9 ? "text-[clamp(2.1rem,9vw,8.5rem)]" : "text-[clamp(2.8rem,9vw,8.5rem)]",
              )}
            >
              {brand.name}
            </h1>
          </div>
          <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
            <ButtonLink href={`/armacoes?categoria=${brand.slug}`} variant="outline" size="sm">
              Ver no catálogo
            </ButtonLink>
          </div>
        </div>

        <div className="mt-10 grid gap-3 md:mt-14 md:grid-cols-12 md:gap-5">
          {/* Primeira dobra: entrada em CSS, sem esperar o JavaScript (docs/PERFORMANCE.md) */}
          <div className="entrada-dobra @container md:col-span-7">
            {/* Quadrada, mas nunca mais alta que a tela; e nunca mais baixa que 75% da largura, para a armação
                continuar inteira à vista (os clip-ons ocupam mais altura na foto). */}
            <figure className="relative h-[max(min(calc(100svh-8rem),100cqw),75cqw)] overflow-hidden rounded-[22px] bg-mist md:rounded-[28px]">
              <Image src={brand.photo} alt={brand.photoAlt} fill priority sizes="(max-width: 768px) 100vw, 58vw" className="object-cover" />
            </figure>
          </div>
          <div className="entrada-dobra @container md:col-span-5" style={{ "--entrada-atraso": "0.1s" } as CSSProperties}>
            <figure className="relative h-[min(calc(100svh-9rem),125cqw)] overflow-hidden rounded-[22px] bg-mist md:rounded-[28px]">
              <Image src={brand.tile} alt={brand.tileAlt} fill sizes="(max-width: 768px) 100vw, 42vw" quality={90} className="object-cover" />
            </figure>
            <p className="mt-3 text-[12px] leading-relaxed text-steel">Fotografias reais de uma armação da linha {brand.name}.</p>
          </div>
        </div>
      </section>

      <BrandStory slug={brand.slug} nome={brand.name} className="container-dt pb-16 md:pb-20" />

      <section aria-labelledby="modelos" className="container-dt pb-20">
        <div className="flex items-baseline justify-between gap-4 border-b border-ink/10 pb-4">
          <h2 id="modelos" className="text-[18px] font-[600]">Modelos {brand.name}</h2>
          <p className="tabular text-[13px] text-steel">{products.length}</p>
        </div>
        {products.length ? (
          <>
            <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
              {products.slice(0, NA_PAGINA_DA_MARCA).map((p, i) => (
                <li key={p.slug}>
                  <ProductCard product={resumoParaLista(p)} priority={i < 4} />
                </li>
              ))}
            </ul>
            {products.length > NA_PAGINA_DA_MARCA && (
              <div className="mt-14 flex justify-center">
                <ButtonLink href={`/armacoes?categoria=${brand.slug}`} variant="outline" arrow>
                  Ver as {products.length} peças {brand.name}
                </ButtonLink>
              </div>
            )}
          </>
        ) : (
          <div className="mt-8 flex flex-col items-start gap-4 rounded-[22px] bg-mist p-8 md:p-12">
            <p className="destaque font-[600] tracking-[-0.04em] text-[clamp(1.8rem,3.6vw,2.8rem)] leading-none">Modelos em cadastro.</p>
            <p className="max-w-[52ch] text-[15px] leading-relaxed text-graphite">
              Os modelos {brand.name} entram aqui, com fotos e ficha técnica, assim que forem publicados no catálogo.
            </p>
            <ButtonLink href="/marcas" variant="outline" size="sm">Ver outras marcas</ButtonLink>
          </div>
        )}
      </section>

      <nav aria-label="Outras marcas" className="container-dt grid grid-cols-2 gap-3 pb-24 md:pb-32">
        <Link href={`/marcas/${prev.slug}`} className="group/n flex items-center gap-4 rounded-[18px] border border-ink/10 p-4 transition-colors hover:border-ink md:p-6">
          <IconArrowLeft size={18} className="shrink-0 transition-transform duration-500 group-hover/n:-translate-x-1" />
          <span className="min-w-0">
            <span className="label block text-[10px] text-steel">Anterior</span>
            <span className="block truncate text-[15px] font-[600]">{prev.name}</span>
          </span>
        </Link>
        <Link href={`/marcas/${next.slug}`} className="group/n flex items-center justify-end gap-4 rounded-[18px] border border-ink/10 p-4 text-right transition-colors hover:border-ink md:p-6">
          <span className="min-w-0">
            <span className="label block text-[10px] text-steel">Próxima</span>
            <span className="block truncate text-[15px] font-[600]">{next.name}</span>
          </span>
          <IconArrowRight size={18} className="shrink-0 transition-transform duration-500 group-hover/n:translate-x-1" />
        </Link>
      </nav>
    </>
  );
}
