"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { brands } from "@/data/brands";
import { IconArrowRight } from "@/components/icons/Icons";
import { RevealWords, Reveal } from "@/components/ui/Reveal";

const ease = [0.16, 1, 0.3, 1] as const;

/**
 * "Compre por marca" — referência: seção de cores da Warby Parker.
 * Cada recorte mostra o canto real da armação de uma das 17 marcas, todos no
 * mesmo padrão (de frente, mesma escala e posição), gerados com os pixels
 * reais das fotos originais por scripts/recortar-marcas.py.
 *
 * Grade estática (sem rolagem lateral): as 17 marcas ficam à vista e a rolagem
 * da página nunca "prende" aqui. 3 por linha no celular, 5–6 no tablet e 9 no computador
 * (duas linhas, que cabem inteiras na tela); a última linha fica centralizada.
 */
export function BrandRail() {
  return (
    <section id="marcas" aria-labelledby="marcas-title" className="relative bg-mist py-16 md:py-20">
      <div className="container-dt">
        <Reveal>
          <p className="label text-steel">17 marcas · uma curadoria DT</p>
        </Reveal>
        <RevealWords
          as="h2"
          id="marcas-title"
          text="Compre por marca"
          className="stretch-semi mt-4 text-[clamp(2rem,4.6vw,3.6rem)] font-[600] leading-[0.95] tracking-[-0.04em]"
        />

        <ul
          className="mt-8 flex flex-wrap justify-center gap-2 sm:gap-2.5 md:mt-10 md:gap-3"
          aria-label="Marcas da DT Log"
        >
          {brands.map((b, i) => (
            <motion.li
              key={b.slug}
              className="w-[calc((100%-1rem)/3)] sm:w-[calc((100%-2.5rem)/5)] md:w-[calc((100%-3.75rem)/6)] lg:w-[calc((100%-6rem)/9)]"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.8, ease, delay: (i % 9) * 0.035 }}
            >
              <Link
                href={`/marcas/${b.slug}`}
                className="group relative block aspect-[4/5] overflow-hidden bg-mist"
                aria-label={`${b.name} — ver produtos da marca`}
              >
                <Image
                  src={b.tile}
                  alt={b.tileAlt}
                  fill
                  sizes="(max-width: 640px) 32vw, (max-width: 768px) 19vw, (max-width: 1024px) 16vw, (max-width: 1792px) 10vw, 190px"
                  quality={90}
                  className="object-cover transition-transform duration-[1100ms] ease-[var(--ease-expo)] will-change-transform group-hover:scale-[1.12] group-focus-visible:scale-[1.12]"
                  style={{ transformOrigin: "40% 40%" }}
                />
                {/* O nome aparece sempre inteiro: se não couber numa linha, a pílula quebra em duas.
                    No hover a largura não muda (o texto desliza e a seta entra no espaço do recuo),
                    para nenhum nome ser cortado nem a pílula pular de tamanho. */}
                <span className="absolute inset-x-0 bottom-[9%] flex justify-center px-1.5 sm:px-2">
                  <span className="relative inline-flex min-h-8 max-w-full items-center overflow-hidden rounded-full bg-paper px-2.5 py-1.5 text-center text-[10px] font-[600] leading-[1.15] tracking-[0.01em] shadow-[0_6px_20px_-12px_rgba(0,0,0,0.35)] transition-[background-color,color,padding] duration-500 ease-[var(--ease-expo)] group-hover:bg-ink group-hover:pl-1.5 group-hover:pr-5 group-hover:text-paper group-focus-visible:bg-ink group-focus-visible:pl-1.5 group-focus-visible:pr-5 group-focus-visible:text-paper sm:px-3 sm:text-[11px] xl:min-h-10 xl:px-4 xl:py-2 xl:text-[12px] xl:group-hover:pl-2 xl:group-hover:pr-6 xl:group-focus-visible:pl-2 xl:group-focus-visible:pr-6 2xl:text-[13px]">
                    <span className="text-balance">{b.name}</span>
                    <span className="absolute right-1.5 top-1/2 -translate-x-1 -translate-y-1/2 opacity-0 transition-[opacity,translate] duration-500 ease-[var(--ease-expo)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 xl:right-2">
                      <IconArrowRight size={12} />
                    </span>
                  </span>
                </span>
                <span className="label tabular absolute left-2 top-2 text-ink/40 transition-colors group-hover:text-signal sm:left-3 sm:top-3">
                  {String(b.order).padStart(2, "0")}
                </span>
              </Link>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
