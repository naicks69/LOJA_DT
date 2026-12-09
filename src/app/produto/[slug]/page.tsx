import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllProducts, getProductBySlug, getRelated, effectivePrice, isPurchasable } from "@/lib/catalog";
import { demoProducts, getDemoProduct } from "@/data/demo";
import { brandName } from "@/data/brands";
import { ProductDetail } from "@/components/product/ProductDetail";
import { ProductCard } from "@/components/product/ProductCard";
import { SITE } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

function resolve(slug: string) {
  return getProductBySlug(slug) ?? getDemoProduct(slug);
}

export function generateStaticParams() {
  return [...getAllProducts(), ...demoProducts].map((p) => ({ slug: p.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = resolve(slug);
  if (!p) return {};
  const image = p.images[0]?.src;
  return {
    title: p.demo ? `${p.name} (demonstração)` : `${p.name} · ${brandName(p.brand)}`,
    description: p.demo ? "Página de demonstração da estrutura de produto DT Eyewear." : p.description,
    alternates: { canonical: `/produto/${p.slug}` },
    robots: p.demo ? { index: false, follow: false } : undefined,
    openGraph: image ? { images: [{ url: image }] } : undefined,
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = resolve(slug);
  if (!product) notFound();

  const pool = product.demo ? demoProducts : getAllProducts();
  const related = getRelated(product, pool, 4);
  const price = effectivePrice(product);

  const jsonLd =
    !product.demo && price != null
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          sku: product.code,
          brand: { "@type": "Brand", name: brandName(product.brand) },
          image: product.images.map((i) => `${SITE.url}${i.src}`),
          description: product.description,
          offers: {
            "@type": "Offer",
            priceCurrency: "BRL",
            price: price.toFixed(2),
            url: `${SITE.url}/produto/${product.slug}`,
            availability: isPurchasable(product) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          },
        }
      : null;

  return (
    <div className="container-dt pb-24 pt-28 md:pb-32 md:pt-32">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />}
      <nav aria-label="Trilha de navegação" className="mb-8 text-[12px] text-steel">
        <Link href="/" className="link-line hover:text-ink">Início</Link>
        <span aria-hidden="true"> / </span>
        <Link href={product.demo ? "/armacoes?demonstracao=1" : "/armacoes"} className="link-line hover:text-ink">Armações</Link>
        <span aria-hidden="true"> / </span>
        <Link href={`/marcas/${product.brand}`} className="link-line hover:text-ink">{brandName(product.brand)}</Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page" className="text-graphite">{product.name}</span>
      </nav>

      <ProductDetail product={product} />

      {related.length > 0 && (
        <section aria-labelledby="relacionados" className="mt-24 border-t border-ink/10 pt-14 md:mt-32">
          <h2 id="relacionados" className="stretch-semi text-[clamp(1.8rem,3.6vw,3rem)] font-[600] tracking-[-0.04em]">
            {product.demo ? "Outros itens de demonstração" : "Você também pode gostar"}
          </h2>
          <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-4 md:gap-x-5">
            {related.map((p) => (
              <li key={p.slug}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
