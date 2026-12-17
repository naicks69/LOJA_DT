"use client";

import { Foto as Image } from "@/components/media/Foto";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import { brands } from "@/data/brands";
import { catalogoDaCategoria } from "@/data/categories";
import { IconArrowLeft, IconArrowRight } from "@/components/icons/Icons";
import { RevealWords, Reveal } from "@/components/ui/Reveal";
import { cn } from "@/lib/cn";

const ease = [0.16, 1, 0.3, 1] as const;

/**
 * "Compre por marca" — referência: seção de cores da Warby Parker.
 * Cada recorte mostra o canto real da armação de uma das 17 marcas, todos no
 * mesmo padrão (de frente, mesma altura e posição), gerados com os pixels
 * reais das fotos originais por scripts/recortar-marcas.py.
 *
 * A faixa rola só para o lado (setas, arrasto ou gesto). Ela nunca rola na vertical
 * (overflow-y-hidden) e a entrada dos recortes não os desloca para baixo: assim a roda
 * do mouse passa direto para a página e a rolagem não "prende" aqui.
 */
export function BrandRail() {
  const rail = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const progress = useMotionValue(0);
  const smooth = useSpring(progress, { stiffness: 200, damping: 30 });
  const dragState = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);

  const update = useCallback(() => {
    const el = rail.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft >= max - 4);
    progress.set(max > 0 ? el.scrollLeft / max : 1);
  }, [progress]);

  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [update]);

  const page = (dir: 1 | -1) => {
    const el = rail.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  // Arrastar com o mouse (no toque, a rolagem nativa já funciona)
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !rail.current) return;
    dragState.current = { x: e.clientX, left: rail.current.scrollLeft, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragState.current;
    if (!d || !rail.current) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 5) {
      d.moved = true;
      setDragging(true);
    }
    if (d.moved) rail.current.scrollLeft = d.left - dx;
  };
  const endDrag = () => {
    const d = dragState.current;
    dragState.current = null;
    if (d?.moved) window.setTimeout(() => setDragging(false), 0);
  };

  return (
    <section id="marcas" aria-labelledby="marcas-title" className="relative overflow-hidden bg-mist py-16 md:py-20">
      <div className="container-dt">
        <div className="flex items-end justify-between gap-6">
          <div>
            <Reveal>
              <p className="label text-steel">17 marcas · uma curadoria DT</p>
            </Reveal>
            <RevealWords
              as="h2"
              id="marcas-title"
              text="Compre por marca"
              className="stretch-semi mt-4 text-[clamp(2rem,4.6vw,3.6rem)] font-[600] leading-[0.95] tracking-[-0.04em]"
            />
          </div>
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => page(-1)}
              disabled={atStart}
              aria-label="Marcas anteriores"
              className="grid h-12 w-12 place-items-center rounded-full border border-ink/15 bg-paper/0 transition-[background-color,border-color,opacity] duration-300 hover:border-ink hover:bg-paper disabled:opacity-30"
            >
              <IconArrowLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => page(1)}
              disabled={atEnd}
              aria-label="Próximas marcas"
              className="grid h-12 w-12 place-items-center rounded-full border border-ink/15 transition-[background-color,border-color,opacity] duration-300 hover:border-ink hover:bg-paper disabled:opacity-30"
            >
              <IconArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>

      <ul
        ref={rail}
        onScroll={update}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        className={cn(
          "no-scrollbar mt-8 flex gap-2.5 overflow-x-auto overflow-y-hidden overscroll-x-contain px-5 md:mt-10 md:gap-3 md:px-10 xl:px-14",
          "scroll-px-5 md:scroll-px-10 xl:scroll-px-14",
          dragging ? "cursor-grabbing select-none" : "snap-x snap-mandatory",
        )}
        aria-label="Marcas da DT Log"
      >
        {brands.map((b, i) => (
          <motion.li
            key={b.slug}
            className="relative w-[42vw] shrink-0 snap-start xs:w-[38vw] sm:w-[27vw] md:w-[21vw] lg:w-[15.6vw] 3xl:w-[236px]"
            initial={{ opacity: 0, scale: 0.96 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.9, ease, delay: Math.min(i, 7) * 0.05 }}
          >
            <Link
              href={catalogoDaCategoria(b.slug)}
              draggable={false}
              onClick={(e) => dragging && e.preventDefault()}
              className="group peer relative block aspect-[4/5] overflow-hidden bg-mist"
              aria-label={`${b.name} — ver produtos da marca`}
            >
              {/* A foto é decorativa aqui: o nome do link é o da marca (a descrição da foto ficaria repetida e,
                  com ela, o nome lido pelo leitor de tela deixaria de bater com o texto visível — WCAG 2.5.3).
                  A descrição completa continua na página da marca. */}
              <Image
                src={b.tile}
                alt=""
                fill
                draggable={false}
                sizes="(max-width: 640px) 42vw, (max-width: 768px) 27vw, (max-width: 1024px) 21vw, (max-width: 1920px) 18vw, 270px"
                quality={90}
                className="object-cover transition-transform duration-[1100ms] ease-[var(--ease-expo)] group-hover:scale-[1.12] group-focus-visible:scale-[1.12]"
                style={{ transformOrigin: "40% 40%" }}
              />
              {/* O nome aparece sempre inteiro: se não couber numa linha, a pílula quebra em duas.
                  No hover a largura não muda (o texto desliza e a seta entra no espaço do recuo),
                  para nenhum nome ser cortado nem a pílula pular de tamanho. */}
              <span className="absolute inset-x-0 bottom-[11%] flex justify-center px-2">
                <span className="relative inline-flex min-h-10 max-w-full items-center overflow-hidden rounded-full bg-paper px-4 py-2 text-center text-[12px] font-[600] leading-[1.15] tracking-[0.01em] shadow-[0_6px_20px_-12px_rgba(0,0,0,0.35)] transition-[background-color,color] duration-500 ease-[var(--ease-expo)] group-hover:bg-ink group-hover:text-paper group-focus-visible:bg-ink group-focus-visible:text-paper sm:text-[13px]">
                  {/* O texto desliza 8 px com transform (antes, mudando o recuo, o que recalculava o layout) */}
                  <span className="text-balance transition-transform duration-500 ease-[var(--ease-expo)] group-hover:-translate-x-2 group-focus-visible:-translate-x-2">{b.name}</span>
                  <span className="absolute right-2 top-1/2 -translate-x-1 -translate-y-1/2 opacity-0 transition-[opacity,translate] duration-500 ease-[var(--ease-expo)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
                    <IconArrowRight size={12} />
                  </span>
                </span>
              </span>
            </Link>
            {/* Número da vitrine fora do link: o texto visível do link fica sendo só o nome da marca, igual ao
                nome lido pelo leitor de tela (WCAG 2.5.3). Não recebe toque nem clique. */}
            <span aria-hidden="true" className="label tabular pointer-events-none absolute left-3 top-3 text-ink/40 transition-colors peer-hover:text-signal peer-focus-visible:text-signal">
              {String(b.order).padStart(2, "0")}
            </span>
          </motion.li>
        ))}
        <li className="w-1 shrink-0" aria-hidden="true" />
      </ul>

      {/* Só a barra de progresso: a vitrine já mostra as 17 marcas, então não há "ver todas". */}
      <div className="container-dt mt-6 md:mt-8">
        <div className="relative h-[2px] overflow-hidden bg-ink/10">
          <motion.span className="absolute inset-0 origin-left bg-ink" style={{ scaleX: smooth }} />
        </div>
      </div>
    </section>
  );
}
