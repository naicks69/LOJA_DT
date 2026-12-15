import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { ogImage, pageMetadata } from "@/lib/seo";
import { Foto as Image } from "@/components/media/Foto";
import Link from "next/link";
import { brands } from "@/data/brands";
import { getProductsByBrand } from "@/lib/catalog";
import { PageHeader } from "@/components/ui/PageHeader";
import { Reveal } from "@/components/ui/Reveal";
import { IconArrowRight } from "@/components/icons/Icons";
import { pad2 } from "@/lib/format";

export const metadata: Metadata = pageMetadata({
  title: "Marcas",
  description: "As 17 marcas da DT Log: DT EYEWEAR, VDT, ICON, VDT GOLD, BEE, RIO, DTRACK e mais.",
  path: "/marcas",
  image: ogImage("marcas", "17 marcas DT Log: quatro armações das marcas da casa"),
});

/**
 * As 4 primeiras marcas estão na primeira dobra em qualquer tela: entram com CSS desde o primeiro desenho
 * (antes esperavam o JavaScript, e no celular a primeira foto só aparecia em 2,5 s). As outras continuam
 * surgindo na rolagem, com o mesmo movimento e o mesmo escalonamento.
 */
function Entrada({ i, children }: { i: number; children: ReactNode }) {
  const atraso = `${(i % 4) * 0.06}s`;
  if (i < 4) return <li className="entrada-dobra" style={{ "--entrada-atraso": atraso } as CSSProperties}>{children}</li>;
  return (
    <Reveal as="li" delay={(i % 4) * 0.06} amount={0.2}>
      {children}
    </Reveal>
  );
}

export default function MarcasPage() {
  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { label: "Marcas" }]} eyebrow="17 marcas · uma curadoria DT" title="Compre por" accent="marca.">
        <p className="mt-6 max-w-[52ch] text-[16px] leading-relaxed text-graphite">
          Cada recorte mostra um detalhe real de uma armação da linha. Escolha uma marca para ver os modelos.
        </p>
      </PageHeader>
      <div className="container-dt pb-24 md:pb-32">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
          {brands.map((b, i) => {
            const n = getProductsByBrand(b.slug).length;
            return (
              <Entrada key={b.slug} i={i}>
                <Link href={`/marcas/${b.slug}`} className="group/b block">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-[18px] bg-mist">
                    <Image
                      src={b.tile}
                      alt={b.tileAlt}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      quality={90}
                      priority={i < 2}
                      className="object-cover transition-transform duration-[1200ms] ease-[var(--ease-expo)] group-hover/b:scale-110"
                    />
                    <span className="tabular absolute left-3 top-3 text-[11px] font-[600] text-graphite">{pad2(b.order)}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-[600]">{b.name}</p>
                      <p className="text-[12px] text-steel">{n > 0 ? `${n} ${n === 1 ? "modelo" : "modelos"}` : "Modelos em cadastro"}</p>
                    </div>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-ink/15 transition-colors duration-300 group-hover/b:border-ink group-hover/b:bg-ink group-hover/b:text-paper">
                      <IconArrowRight size={15} />
                    </span>
                  </div>
                </Link>
              </Entrada>
            );
          })}
        </ul>
      </div>
    </>
  );
}
