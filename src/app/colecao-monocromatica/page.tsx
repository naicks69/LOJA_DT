import type { Metadata } from "next";
import Link from "next/link";
import { lensExperience, constructionPieces } from "@/data/media";
import { getAllProducts } from "@/lib/catalog";
import { MonochromeExplorer } from "@/components/home/MonochromeSection";
import { SmartVideo } from "@/components/media/SmartVideo";
import { ProductCard } from "@/components/product/ProductCard";
import { Reveal, RevealWords } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Coleção Monocromática",
  description: "Lançamento especial DT Eyewear: lentes que escurecem sob o sol e armações com construção à vista.",
  alternates: { canonical: "/colecao-monocromatica" },
  openGraph: { images: [{ url: lensExperience.film.poster }] },
};

export default function MonocromaticaPage() {
  const products = getAllProducts().filter((p) => p.collection === "monocromatica");

  return (
    <>
      <header className="container-dt pb-12 pt-28 md:pb-16 md:pt-36">
        <nav aria-label="Trilha de navegação" className="text-[12px] text-steel">
          <Link href="/" className="link-line hover:text-ink">Início</Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page" className="text-graphite">Coleção Monocromática</span>
        </nav>
        <p className="label mt-8 flex items-center gap-2 text-signal">
          <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Lançamento especial
        </p>
        <h1 className="mt-4">
          <span className="block font-serif text-[clamp(2.2rem,5vw,4.5rem)] italic leading-[0.9] text-graphite">Coleção</span>
          <span className="stretch-wide block text-[clamp(2.6rem,10vw,10rem)] font-[640] leading-[0.86] tracking-[-0.055em]">Monocromática</span>
        </h1>
      </header>

      <section aria-label="Filme da coleção" className="container-dt">
        <Reveal y={40} amount={0.1}>
          <SmartVideo
            src={lensExperience.film.src}
            srcMobile={lensExperience.film.srcMobile}
            poster={lensExperience.film.poster}
            eager
            label="Filme da Coleção Monocromática: lentes que escurecem sob a luz do sol"
            className="aspect-video overflow-hidden rounded-[22px] bg-mist md:rounded-[32px]"
          />
          <p className="mt-3 flex flex-wrap justify-between gap-2 text-[12px] text-steel">
            <span>Filme da coleção · sem áudio</span>
            <span>Lentes que saem do tom claro e escurecem sob o sol</span>
          </p>
        </Reveal>
      </section>

      <section aria-labelledby="explorar" className="container-dt py-24 md:py-36">
        <div className="mb-14 grid gap-6 md:mb-20 md:grid-cols-12 md:items-end">
          <RevealWords
            id="explorar"
            text="Duas formas de explorar."
            accent={["explorar"]}
            className="stretch-semi text-[clamp(2.2rem,5.6vw,5rem)] font-[600] leading-[0.94] tracking-[-0.045em] md:col-span-7"
          />
          <Reveal className="md:col-span-4 md:col-start-9" delay={0.1}>
            <p className="max-w-[38ch] text-[16px] leading-relaxed text-graphite">
              Controle a luz e veja a lente mudar quadro a quadro. Ou percorra, capítulo por capítulo, os detalhes de
              construção das armações.
            </p>
          </Reveal>
        </div>
        <MonochromeExplorer compactIntro />
      </section>

      <section aria-labelledby="pecas" className="bg-ink py-24 text-paper md:py-32">
        <div className="container-dt">
          <RevealWords
            id="pecas"
            text="As peças, de perto."
            accent={["perto."]}
            className="stretch-semi text-[clamp(2.2rem,5.6vw,5rem)] font-[600] leading-[0.94] tracking-[-0.045em]"
          />
          <div className="mt-14 grid gap-5 md:grid-cols-2">
            {constructionPieces.map((p, i) => (
              <Reveal key={p.id} delay={i * 0.1} amount={0.15}>
                <figure>
                  <SmartVideo
                    src={p.src}
                    srcMobile={p.srcMobile}
                    poster={p.poster}
                    label={`Armação ${p.label.toLowerCase()} da Coleção Monocromática em detalhe`}
                    className="aspect-video overflow-hidden rounded-[22px] bg-ink-2 md:rounded-[28px]"
                  />
                  <figcaption className="mt-4 flex items-baseline justify-between gap-4 text-[13px] text-paper/60">
                    <span className="text-paper">{p.label}</span>
                    <span>{p.chapters.filter((c) => c.label !== "Vista completa").map((c) => c.label).slice(0, 2).join(" · ")}</span>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="modelos-mono" className="container-dt py-24 md:py-32">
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
            <p className="font-serif text-[clamp(1.8rem,3.6vw,2.8rem)] italic leading-none">Em breve na loja.</p>
            <p className="max-w-[52ch] text-[15px] leading-relaxed text-graphite">
              Os modelos da Coleção Monocromática aparecem aqui, com fotos, cores e preços reais, assim que forem
              cadastrados.
            </p>
            <ButtonLink href="/armacoes" variant="outline" size="sm">Ver o catálogo</ButtonLink>
          </div>
        )}
      </section>
    </>
  );
}
