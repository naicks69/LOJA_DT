"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { motion, useScroll, useTransform } from "motion/react";
import { heroFilm } from "@/data/media";
import { IconPause, IconPlay } from "@/components/icons/Icons";
import { useHydrated, usePortrait, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";

const ease = [0.16, 1, 0.3, 1] as const;

/**
 * Primeira dobra: um único filme contínuo em que as seis armações se fundem
 * uma na outra (montado por scripts/montar-hero.mjs), com legenda mínima
 * centralizada abaixo da peça.
 */
export function Hero() {
  const [paused, setPaused] = useState(false);
  const reduced = usePrefersReducedMotion();
  const portrait = usePortrait();
  const hydrated = useHydrated();

  const section = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const visible = useRef(true);
  const pausedRef = useRef(paused);

  // Pôster (primeiro quadro do filme) com prioridade máxima — é o LCP.
  preload(heroFilm.poster, { as: "image", fetchPriority: "high", media: "(orientation: landscape)" });
  preload(heroFilm.posterMobile, { as: "image", fetchPriority: "high", media: "(orientation: portrait)" });

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  const filmY = useTransform(scrollYProgress, [0, 1], ["0%", "14%"]);
  const captionOpacity = useTransform(scrollYProgress, [0, 0.35], [1, 0]);
  const captionY = useTransform(scrollYProgress, [0, 0.35], [0, -24]);

  /** Reproduz só quando não está pausado e o hero está na tela. */
  const sync = useCallback(() => {
    const v = video.current;
    if (!v) return;
    if (!pausedRef.current && visible.current) v.play().catch(() => {});
    else v.pause();
  }, []);

  // Movimento reduzido: o filme fica parado no primeiro quadro até o visitante pedir.
  useEffect(() => {
    if (reduced) setPaused(true);
  }, [reduced]);

  useEffect(() => {
    pausedRef.current = paused;
    sync();
  }, [paused, sync]);

  // Fora da tela, o filme pausa (economia de bateria e dados).
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      visible.current = e.isIntersecting;
      sync();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [sync]);

  return (
    <section
      ref={section}
      aria-label="Armações em exposição"
      className="relative h-[100svh] min-h-[560px] overflow-hidden"
      style={{ backgroundColor: heroFilm.stage }}
    >
      <motion.div className="absolute inset-0" style={reduced ? undefined : { y: filmY }}>
        <div
          className={cn(
            // As bordas do filme já são o cinza de estúdio do fundo da seção, então ele pode ser
            // exibido menor que a tela sem corte; a máscara só suaviza a emenda.
            // retrato: recorte central 768×720 | paisagem: quadro 16:9 inteiro.
            "absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2",
            "aspect-[16/15] w-[106vw] [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)]",
            "landscape:top-[45%] landscape:aspect-video landscape:w-[min(92vw,140svh)]",
            "landscape:[mask-image:radial-gradient(closest-side,black_80%,transparent)]",
          )}
        >
          <video
            ref={video}
            className="h-full w-full object-cover"
            muted
            loop
            playsInline
            preload="auto"
            poster={hydrated && portrait ? heroFilm.posterMobile : heroFilm.poster}
            src={hydrated ? (portrait ? heroFilm.srcMobile : heroFilm.src) : undefined}
            onLoadedData={sync}
            disablePictureInPicture
            aria-label={`Armações em exposição, de longe e em detalhes de perto, em sequência: ${heroFilm.pieces.join(", ")}`}
          />
        </div>
      </motion.div>

      {/* Legenda mínima, centralizada abaixo da armação */}
      <motion.div
        className="absolute inset-x-0 bottom-[18svh] z-10 px-6 text-center landscape:bottom-[clamp(2.75rem,10svh,6.5rem)]"
        style={reduced ? undefined : { opacity: captionOpacity, y: captionY }}
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.1, ease, delay: 0.35 }}
        >
          <h1 className="stretch-semi text-[clamp(1.3rem,2.1vw,1.85rem)] font-[640] uppercase leading-none tracking-[0.015em] text-ink">
            Armações em movimento
          </h1>
          <p className="mt-3.5 flex items-center justify-center gap-3 text-[11px] font-[540] uppercase tracking-[0.18em] text-ink/65 md:text-[12px]">
            <span>Grau</span>
            <span aria-hidden="true" className="h-3 w-px bg-ink/35" />
            <span>Solar</span>
          </p>
        </motion.div>
      </motion.div>

      {/* Único controle: pausar o movimento (acessibilidade) */}
      <div className="container-dt pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-end md:bottom-8">
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Reproduzir vídeo" : "Pausar vídeo"}
          className="pointer-events-auto grid h-8 w-8 place-items-center rounded-full border border-ink/15 text-ink/55 transition-colors duration-300 hover:border-ink/40 hover:text-ink"
        >
          {paused ? <IconPlay size={11} /> : <IconPause size={11} />}
        </button>
      </div>
    </section>
  );
}
