import type { Metadata } from "next";
import Link from "next/link";
import { Foto as Image } from "@/components/media/Foto";
import { PageHeader } from "@/components/ui/PageHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { IconArrowRight } from "@/components/icons/Icons";
import { colecaoHref, colecoesPublicadas } from "@/lib/colecoes";
import { listaJsonLd } from "@/lib/dados-estruturados";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Coleções",
  description: "As coleções e os lançamentos especiais da DT Log, como a Coleção Fotossensível, com filmes e fotografias reais das armações.",
  path: "/colecoes",
});

/** Regera a cada hora: uma coleção agendada (lancadaEm) entra sem novo deploy. */
export const revalidate = 3600;

export default function ColecoesPage() {
  const lista = colecoesPublicadas();
  return (
    <>
      <JsonLd dados={listaJsonLd(lista.map((c) => ({ nome: c.nome, href: colecaoHref(c) })))} />
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { label: "Coleções" }]} eyebrow="Coleções" title="Coleções">
        <p className="mt-6 max-w-[56ch] text-[18px] leading-relaxed text-graphite">
          Os lançamentos especiais da DT Log, cada um com a sua página, filmes e fotografias reais das armações.
        </p>
      </PageHeader>

      <section aria-label="Lista de coleções" className="container-dt pb-24 md:pb-32">
        <ul className="grid gap-14 md:gap-20">
          {lista.map((c, i) => (
            <li key={c.slug}>
              <Link href={colecaoHref(c)} className="group/c grid gap-6 md:grid-cols-12 md:items-end md:gap-8">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[22px] bg-mist md:col-span-8 md:aspect-[16/9] md:rounded-[32px]">
                  <Image
                    src={c.capa.src}
                    alt={c.capa.alt}
                    fill
                    priority={i === 0}
                    sizes="(max-width: 768px) 100vw, 66vw"
                    className="object-cover transition-transform duration-700 ease-[var(--ease-expo)] group-hover/c:scale-[1.02]"
                  />
                </div>
                <div className="md:col-span-4 md:pb-2">
                  {c.chamada && (
                    <p className="label flex items-center gap-2 text-steel">
                      <span className="h-1.5 w-1.5 rounded-full bg-signal" /> {c.chamada}
                    </p>
                  )}
                  <h2 className="stretch-semi mt-4 text-[clamp(1.9rem,3.6vw,3rem)] font-[600] leading-[0.95] tracking-[-0.035em]">{c.nome}</h2>
                  <p className="mt-4 max-w-[44ch] text-[16px] leading-relaxed text-graphite">{c.resumo}</p>
                  <p className="mt-6 inline-flex items-center gap-2 text-[14px] font-[600]">
                    Ver a coleção
                    <IconArrowRight size={16} className="transition-transform duration-500 group-hover/c:translate-x-1" />
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-16 max-w-[60ch] border-t border-ink/10 pt-8 text-[14px] leading-relaxed text-steel">
          Novas coleções entram aqui quando forem lançadas pela DT Log. Os lançamentos apresentados pela Tina ficam em{" "}
          <Link href="/lancamentos" className="link-line text-ink">Lançamentos</Link>.
        </p>
      </section>
    </>
  );
}
