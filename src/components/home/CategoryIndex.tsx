"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { categories } from "@/data/categories";
import { getBrand } from "@/data/brands";
import type { BrandSlug, CategorySlug } from "@/types/catalog";
import { Reveal, RevealWords } from "@/components/ui/Reveal";
import { IconArrowUpRight } from "@/components/icons/Icons";
import { useFinePointer } from "@/hooks/useMediaQuery";
import { pad2 } from "@/lib/format";

/**
 * Prévia ao passar o mouse: só nas categorias que coincidem com o nome de uma
 * linha (VDT SOLAR, ICON CLIPON, VDT KIDS, VDT TEENS, ÓCULOS DE SEGURANÇA).
 * As demais ficam só tipográficas — sem foto genérica.
 */
const preview: Partial<Record<CategorySlug, BrandSlug>> = {
  solar: "vdt-solar",
  "clip-on": "icon-clipon",
  infantil: "vdt-kids",
  teens: "vdt-teens",
  seguranca: "oculos-de-seguranca",
};

/** Exploração do catálogo por categoria (índice editorial, referência Aesop). */
export function CategoryIndex() {
  const fine = useFinePointer();
  const box = useRef<HTMLUListElement>(null);
  const [hover, setHover] = useState<CategorySlug | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 30, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 260, damping: 30, mass: 0.6 });
  const brand = hover && preview[hover] ? getBrand(preview[hover]!) : undefined;

  return (
    <section aria-labelledby="categorias-title" className="relative bg-paper pb-24 md:pb-36">
      <div className="container-dt">
        <div className="grid gap-6 border-t border-ink/10 pt-16 md:grid-cols-12 md:pt-24">
          <div className="md:col-span-4">
            <Reveal>
              <p className="label flex items-center gap-2 text-steel">
                <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Explore
              </p>
            </Reveal>
            <RevealWords
              id="categorias-title"
              text="Para cada rosto, um caminho."
              accent={["caminho"]}
              className="stretch-semi mt-5 max-w-[12ch] text-[clamp(2rem,4.4vw,3.8rem)] font-[600] leading-[0.95] tracking-[-0.04em]"
            />
            <Reveal delay={0.15}>
              <p className="mt-6 max-w-[34ch] text-[15px] leading-relaxed text-steel">
                Navegue pelo catálogo por categoria e refine por marca, cor e faixa de preço.
              </p>
            </Reveal>
          </div>

          <ul
            ref={box}
            className="relative md:col-span-8"
            onPointerMove={(e) => {
              if (!fine || !box.current) return;
              const r = box.current.getBoundingClientRect();
              x.set(e.clientX - r.left);
              y.set(e.clientY - r.top);
            }}
            onPointerLeave={() => setHover(null)}
          >
            {categories.map((c, i) => (
              <Reveal as="li" key={c.slug} delay={0.04 * i} amount={0.5}>
                <Link
                  href={`/armacoes?categoria=${c.slug}`}
                  onPointerEnter={() => setHover(c.slug)}
                  onFocus={() => setHover(null)}
                  className="group/cat relative flex items-center gap-5 border-b border-ink/10 py-5 transition-colors duration-500 hover:text-ink md:gap-8 md:py-6"
                >
                  <span className="tabular w-8 text-[12px] font-[600] text-steel transition-colors group-hover/cat:text-signal">
                    {pad2(i + 1)}
                  </span>
                  <span className="stretch-semi flex-1 text-[clamp(1.6rem,3.6vw,3rem)] font-[560] leading-none tracking-[-0.035em] transition-[transform,letter-spacing] duration-700 ease-[var(--ease-expo)] group-hover/cat:translate-x-2 group-hover/cat:tracking-[-0.02em]">
                    {c.name}
                  </span>
                  <span className="grid h-10 w-10 place-items-center rounded-full border border-ink/15 transition-[background-color,border-color,color,transform] duration-500 ease-[var(--ease-expo)] group-hover/cat:rotate-45 group-hover/cat:border-ink group-hover/cat:bg-ink group-hover/cat:text-paper">
                    <IconArrowUpRight size={16} />
                  </span>
                </Link>
              </Reveal>
            ))}

            {fine && (
              <AnimatePresence>
                {brand && (
                  <motion.div
                    key={brand.slug}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-0 z-10 hidden w-[200px] overflow-hidden rounded-[18px] bg-mist shadow-[0_30px_60px_-30px_rgba(0,0,0,.45)] lg:block"
                    style={{ x: sx, y: sy, translateX: "-50%", translateY: "-115%" }}
                    initial={{ opacity: 0, scale: 0.85, rotate: -4 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <div className="relative aspect-[4/5]">
                      <Image src={brand.tile} alt="" fill sizes="200px" className="object-cover" />
                    </div>
                    <p className="label px-3 py-2.5 text-[10px] text-graphite">Linha {brand.name}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </ul>
        </div>
      </div>
    </section>
  );
}
