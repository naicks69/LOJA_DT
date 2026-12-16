import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { ogImage, pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { monoColors } from "@/data/media";
import { getAllProducts } from "@/lib/catalog";
import { MonochromeExplorer } from "@/components/home/MonochromeSection";
import { LimiteDeErro } from "@/components/estabilidade/LimiteDeErro";
import { SmartVideo } from "@/components/media/SmartVideo";
import { ProductCard } from "@/components/product/ProductCard";
import { Reveal, RevealWords } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { JsonLd } from "@/components/seo/JsonLd";
import { trilhaJsonLd } from "@/lib/dados-estruturados";

export const metadata: Metadata = pageMetadata({
  title: "Coleção Fotossensível",
  description: "Lançamento especial DT Log: lentes fotocromáticas, que escurecem com os raios UV e clareiam de volta em ambientes fechados, em armações sem aro.",
  path: "/colecao-fotossensivel",
  image: ogImage("colecao-fotossensivel", "Coleção Fotossensível DT Log: armação sem aro com lentes fotocromáticas"),
});

export default function FotossensivelPage() {
  const products = getAllProducts().filter((p) => p.collection === "fotossensivel");

  return (
    <>
      <JsonLd dados={trilhaJsonLd([{ href: "/", label: "Início" }, { href: "/colecoes", label: "Coleções" }, { label: "Coleção Fotossensível" }])} />
      <header className="container-dt pb-10 pt-28 md:pb-12 md:pt-32">
        <nav aria-label="Trilha de navegação" className="text-[12px] text-steel">
          <Link href="/" className="link-line hover:text-ink">Início</Link>
          <span aria-hidden="true"> / </span>
          <Link href="/colecoes" className="link-line hover:text-ink">Coleções</Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page" className="text-graphite">Coleção Fotossensível</span>
        </nav>
        <p className="label mt-8 flex items-center gap-2 text-signal">
          <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Lançamento especial
        </p>
        <h1 className="mt-4">
          <span className="destaque block text-[clamp(2.2rem,5vw,4.5rem)] leading-[0.9] text-graphite">Coleção</span>
          <span className="stretch-wide block text-[clamp(2.25rem,10vw,10rem)] font-[640] leading-[0.86] tracking-[-0.055em]">Fotossensível</span>
        </h1>
      </header>

      <section aria-label="Filme da coleção" className="container-dt">
        {/* Primeira dobra: entra com CSS desde o primeiro desenho (antes, esperava o JavaScript e o filme
            só aparecia depois de 5 s no celular — docs/PERFORMANCE.md). */}
        <div className="entrada-dobra @container" style={{ "--entrada-y": "40px" } as CSSProperties}>
          <SmartVideo
            src={monoColors[0].src}
            srcMobile={monoColors[0].srcMobile}
            poster={monoColors[0].poster}
            eager
            label="Filme da Coleção Fotossensível: lentes fotocromáticas escurecendo sob a luz do sol"
            className="h-[min(calc(100svh-8rem),56.25cqw)] overflow-hidden rounded-[22px] bg-mist md:rounded-[32px]"
          />
          <p className="mt-3 flex flex-wrap justify-between gap-2 text-[12px] text-steel">
            <span>Filme da coleção · sem áudio</span>
            <span>Lentes fotocromáticas: escurecem com os raios UV e clareiam de volta sem eles</span>
          </p>
        </div>
      </section>

      <section aria-labelledby="mono-title" className="container-dt py-16 md:py-24">
        <LimiteDeErro nome="fotossensivel-teste" titulo="Teste virtual da lente">
          <MonochromeExplorer cta={{ href: "#modelos-mono", label: "Ver os modelos" }} />
        </LimiteDeErro>
      </section>

      <section aria-labelledby="pecas" className="bg-ink py-16 text-paper md:py-24">
        <div className="container-dt">
          <RevealWords
            id="pecas"
            text="As peças, de perto."
            accent={["perto."]}
            className="stretch-semi text-[clamp(2.2rem,5.6vw,5rem)] font-[600] leading-[0.94] tracking-[-0.045em]"
          />
          <div className="mt-14 grid gap-5 md:grid-cols-2">
            {monoColors.slice(1).map((p, i) => (
              <Reveal key={p.id} delay={i * 0.1} amount={0.15}>
                <figure className="@container">
                  <SmartVideo
                    src={p.src}
                    srcMobile={p.srcMobile}
                    poster={p.poster}
                    label={`Armação ${p.label.toLowerCase()} da Coleção Fotossensível em detalhe: ${p.piece}`}
                    className="h-[min(calc(100svh-10rem),56.25cqw)] overflow-hidden rounded-[22px] bg-ink-2 md:rounded-[28px]"
                  />
                  <figcaption className="mt-4 flex items-baseline justify-between gap-4 text-[13px] text-paper/60">
                    <span className="text-paper">{p.label}</span>
                    <span className="text-right">{p.piece}</span>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="modelos-mono" className="container-dt py-16 md:py-24">
        <div className="flex items-baseline justify-between gap-4 border-b border-ink/10 pb-4">
          <h2 id="modelos-mono" className="text-[18px] font-[600]">Modelos da coleção</h2>
          <p className="tabular text-[13px] text-steel">{products.length}</p>
        </div>
        {products.length ? (
          <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
            {products.map((p) => (
              <li key={p.slug}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-8 flex flex-col items-start gap-4 rounded-[22px] bg-mist p-8 md:p-12">
            <p className="destaque font-[600] tracking-[-0.04em] text-[clamp(1.8rem,3.6vw,2.8rem)] leading-none">Em breve na loja.</p>
            <p className="max-w-[52ch] text-[15px] leading-relaxed text-graphite">
              Os modelos da Coleção Fotossensível aparecem aqui, com fotos, cores e preços reais, assim que forem
              cadastrados.
            </p>
            <ButtonLink href="/armacoes" variant="outline" size="sm">Ver o catálogo</ButtonLink>
          </div>
        )}
      </section>
    </>
  );
}
