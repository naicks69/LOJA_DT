import type { Metadata } from "next";
import { ogImage, pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllProducts, getProductBySlug, getRelated, effectivePrice, isPurchasable } from "@/lib/catalog";
import { demoProducts, getDemoProduct } from "@/data/demo";
import { categoryName, getCategory } from "@/data/categories";
import { ProductDetail } from "@/components/product/ProductDetail";
import { ProductCard } from "@/components/product/ProductCard";
import { SITE } from "@/lib/site";
import { jsonLdSeguro } from "@/lib/seguranca/cabecalhos";
import { JsonLd } from "@/components/seo/JsonLd";
import { trilhaJsonLd } from "@/lib/dados-estruturados";
import { descricaoDoProduto } from "@/lib/descricoes";

type Props = { params: Promise<{ slug: string }> };

function resolve(slug: string) {
  return getProductBySlug(slug) ?? getDemoProduct(slug);
}

export function generateStaticParams() {
  return [...getAllProducts(), ...demoProducts].map((p) => ({ slug: p.slug }));
}

// Só os produtos gerados no build. Endereço inventado vai direto para 404, sem montar a página nem
// gravar nada em cache — com `true`, cada endereço inventado era montado e gravado em disco, e um robô
// pedindo milhões de endereços podia encher o disco do servidor (auditoria de segurança, 2026-12-15).
// O catálogo de hoje vem de um arquivo do repositório, então nenhum produto aparece depois do build.
// Quando produtos vierem da plataforma em tempo real, reative junto com uma checagem de existência no
// proxy, antes de montar a página (veja docs/SEGURANCA.md).
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = resolve(slug);
  if (!p) return {};
  // Foto real do produto quando houver; sem foto (ou item de demonstração), a imagem do catálogo.
  const photo = p.demo ? undefined : p.images[0];
  return pageMetadata({
    title: p.demo ? `${p.name} (demonstração)` : `${p.name} · ${categoryName(p.category)}`,
    description: p.demo ? "Página de demonstração da estrutura de produto DT Log." : descricaoDoProduto(p, categoryName(p.category)),
    path: `/produto/${p.slug}`,
    image: photo ? { url: photo.src, alt: photo.alt ?? p.name } : ogImage("armacoes", "Armações DT Log"),
    noindex: p.demo,
  });
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = resolve(slug);
  if (!product) notFound();

  const pool = product.demo ? demoProducts : getAllProducts();
  const related = getRelated(product, pool, 4);
  const price = effectivePrice(product);
  const category = getCategory(product.category);
  // Categoria que é marca leva à página da marca; as demais (Essência, Acessórios, Elo, Vew) ao catálogo filtrado.
  const categoryHref = category?.brand ? `/marcas/${category.brand}` : `/armacoes?categoria=${product.category}`;

  const jsonLd =
    !product.demo && price != null
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          sku: product.code,
          ...(category?.brand ? { brand: { "@type": "Brand", name: category.name } } : {}),
          image: product.images.map((i) => `${SITE.url}${i.src}`),
          ...(product.description ? { description: product.description.replace(/\s+/g, " ").trim() } : {}),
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
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(jsonLd) }} />}
      {!product.demo && (
        <JsonLd
          dados={trilhaJsonLd([
            { href: "/", label: "Início" },
            { href: "/armacoes", label: "Armações" },
            { href: categoryHref, label: categoryName(product.category) },
            { label: product.name },
          ])}
        />
      )}
      <nav aria-label="Trilha de navegação" className="mb-8 text-[12px] text-steel">
        <Link href="/" className="link-line hover:text-ink">Início</Link>
        <span aria-hidden="true"> / </span>
        <Link href={product.demo ? "/armacoes?demonstracao=1" : "/armacoes"} className="link-line hover:text-ink">Armações</Link>
        <span aria-hidden="true"> / </span>
        <Link href={categoryHref} className="link-line hover:text-ink">{categoryName(product.category)}</Link>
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
