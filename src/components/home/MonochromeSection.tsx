"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { monoColors } from "@/data/media";
import { Reveal } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { useHydrated, useIsMobile, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";

const CROSSFADE_MS = 700;

/**
 * Coleção Fotossensível (até 2026-12-11 chamada "Monocromática") — uma só vitrine (referência: "Explore the Tech" da Gentle Monster):
 * filme grande à esquerda; à direita, título curto, as cores e um texto sobre a lente.
 *
 * Os filmes das três cores ficam empilhados. Trocar a cor leva o filme novo para o MESMO segundo
 * do anterior (módulo a duração dele) e cruza as imagens: nada recomeça. Sem controles de vídeo.
 * Fora da tela, o filme pausa; com movimento reduzido, fica parado no primeiro quadro.
 */
export function MonochromeExplorer({
  cta = { href: "/colecao-fotossensivel", label: "Conhecer a coleção" },
}: {
  cta?: { href: string; label: string };
}) {
  const [active, setActive] = useState(0);
  const [near, setNear] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const swatches = useRef<(HTMLButtonElement | null)[]>([]);
  const visible = useRef(false);
  const activeRef = useRef(0);
  const reduced = usePrefersReducedMotion();
  const isMobile = useIsMobile();
  const hydrated = useHydrated();

  /** Toca só o filme da cor escolhida, e só com a vitrine na tela. */
  const sync = useCallback(() => {
    const v = videos.current[activeRef.current];
    if (!v) return;
    if (visible.current && !reduced) v.play().catch(() => {});
    else v.pause();
  }, [reduced]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setNear(true);
        visible.current = e.intersectionRatio > 0.1;
        sync();
      },
      { rootMargin: "400px 0px", threshold: [0, 0.1, 0.3] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [sync]);

  const choose = (i: number) => {
    if (i === activeRef.current) return;
    const from = videos.current[activeRef.current];
    const to = videos.current[i];
    const t = from?.currentTime ?? 0;
    if (to) {
      const seek = () => {
        to.currentTime = to.duration ? t % to.duration : t;
      };
      if (to.readyState >= 1) seek();
      else to.addEventListener("loadedmetadata", seek, { once: true });
    }
    activeRef.current = i;
    setActive(i);
    sync();
    // O anterior para depois da fusão (se o visitante não voltou para ele).
    window.setTimeout(() => {
      if (activeRef.current !== i) return;
      videos.current.forEach((v, k) => k !== i && v?.pause());
    }, CROSSFADE_MS);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + monoColors.length) % monoColors.length;
    choose(next);
    swatches.current[next]?.focus();
  };

  const color = monoColors[active];

  return (
    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
      {/* Filme (referência: imagem grande arredondada à esquerda) */}
      <Reveal className="@container lg:col-span-7" y={40}>
        <div
          ref={stage}
          role="img"
          aria-label={`Filme da Coleção Fotossensível, cor ${color.label.toLowerCase()}: ${color.piece}`}
          className="relative h-[min(calc(100svh-7rem),85cqw)] overflow-hidden rounded-[22px] bg-mist sm:h-[min(calc(100svh-7rem),68.75cqw)] md:rounded-[28px]"
        >
          {monoColors.map((c, i) => (
            <video
              key={c.id}
              ref={(el) => {
                videos.current[i] = el;
              }}
              className={cn(
                "absolute inset-0 h-full w-full object-cover transition-opacity ease-out motion-reduce:transition-none",
                i === active ? "opacity-100" : "opacity-0",
              )}
              style={{ transitionDuration: `${CROSSFADE_MS}ms` }}
              muted
              loop
              playsInline
              disablePictureInPicture
              preload={near ? "auto" : "none"}
              poster={c.poster}
              src={hydrated && near ? (isMobile ? c.srcMobile : c.src) : undefined}
              onLoadedData={i === active ? sync : undefined}
              aria-hidden="true"
            />
          ))}
        </div>
      </Reveal>

      {/* Painel (referência: título curto, seletor e texto, centralizados) */}
      <Reveal className="flex flex-col items-center text-center lg:col-span-5" y={20}>
        <p className="label flex items-center gap-2 text-signal">
          <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Coleção Fotossensível
        </p>
        <h2 id="mono-title" className="stretch-semi mt-4 text-balance text-[clamp(1.6rem,2.5vw,2.15rem)] font-[600] leading-[1.05] tracking-[-0.03em]">
          A lente que acompanha a luz.
        </h2>

        {/* Cores (referência: nome + amostras redondas) */}
        <p className="mt-8 font-serif text-[22px] italic leading-none">
          {color.label}
        </p>
        <div role="radiogroup" aria-label="Cor" onKeyDown={onKey} className="mt-3 flex items-center gap-2">
          {monoColors.map((c, i) => (
            <button
              key={c.id}
              ref={(el) => {
                swatches.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={i === active}
              aria-label={c.label}
              tabIndex={i === active ? 0 : -1}
              onClick={() => choose(i)}
              className="group relative grid h-10 w-10 place-items-center rounded-full"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-[3px] rounded-full border transition-colors duration-300",
                  i === active ? "border-ink" : "border-transparent group-hover:border-ink/25",
                )}
              />
              <Image src={c.swatch} alt="" width={26} height={26} unoptimized className="h-[26px] w-[26px] rounded-full object-cover" />
            </button>
          ))}
        </div>

        <p className="mt-8 max-w-[42ch] text-pretty text-[15.5px] leading-relaxed text-graphite md:text-[16px]">
          Lentes fotocromáticas, nas três cores: em contato com os raios ultravioleta (UV), escurecem; em ambientes
          fechados ou sem UV, clareiam de volta. Os mesmos óculos servem dentro e fora, sem precisar trocar. Na armação,
          nada de aro: hastes trabalhadas e detalhes em metal.
        </p>
        <p className="mt-5 text-[16px] font-[600] text-ink">A cor, você escolhe. A luz, a lente resolve.</p>

        <div className="mt-8">
          <ButtonLink href={cta.href} variant="outline">
            {cta.label}
          </ButtonLink>
        </div>
      </Reveal>
    </div>
  );
}

export function MonochromeSection() {
  return (
    <section id="fotossensivel" aria-labelledby="mono-title" className="relative z-10 bg-paper py-16 md:py-20">
      <div className="container-dt">
        <MonochromeExplorer />
      </div>
    </section>
  );
}
