"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { motion, useScroll, useTransform } from "motion/react";
import { heroFilm } from "@/data/media";
import { IconPause, IconPlay } from "@/components/icons/Icons";
import { useHydrated, usePortrait, usePrefersReducedMotion } from "@/hooks/useMediaQuery";

const ease = [0.16, 1, 0.3, 1] as const;

/** Frases que se alternam no título — perguntas e sugestões, sem afirmar nada sobre vendas. */
const SLOGANS = [
  "Qual delas é a sua?",
  "Talvez seja esta.",
  "Você ainda não sabe, mas já escolheu.",
  "Uma delas já é sua.",
] as const;
const SLOGAN_MS = 4200; // tempo de cada frase na tela

/**
 * Primeira dobra: um único filme contínuo (montado por scripts/montar-hero.mjs) em tela
 * cheia — passa por trás do menu e da legenda mínima, centralizada sobre a parte de baixo.
 */
export function Hero() {
  const [paused, setPaused] = useState(false);
  const [slogan, setSlogan] = useState(0);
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

  // O título troca de frase junto com o filme: para quando o visitante pausa (e com movimento
  // reduzido, em que o filme já começa pausado).
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setSlogan((i) => (i + 1) % SLOGANS.length), SLOGAN_MS);
    return () => window.clearInterval(id);
  }, [paused]);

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
      {/* O filme ocupa a primeira dobra inteira, sem máscara, com o menu (transparente) e a
          legenda por cima: nos trechos de longe as bordas já são o cinza da seção; nos de perto,
          a peça é cortada pela borda da tela, como uma foto. Paisagem: 1920×1080 | retrato: 720×1080. */}
      <motion.div className="absolute inset-0" style={reduced ? undefined : { y: filmY }}>
        <video
          ref={video}
          className="h-full w-full object-cover object-[50%_46%] portrait:object-center"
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
      </motion.div>

      {/* Legenda mínima, centralizada sobre a parte de baixo do filme */}
      <motion.div
        className="absolute inset-x-0 bottom-[clamp(3.25rem,9svh,5.5rem)] z-10 px-6 text-center"
        style={reduced ? undefined : { opacity: captionOpacity, y: captionY }}
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.1, ease, delay: 0.35 }}
        >
          {/* Todas as frases ocupam a mesma célula da grade: a altura é a da mais longa, então a
              troca não empurra o resto da legenda. Leitores de tela ouvem só a primeira, fixa. */}
          <h1 className="stretch-semi grid items-end justify-items-center text-[clamp(1.3rem,2.1vw,1.85rem)] font-[640] uppercase leading-[1.08] tracking-[0.015em] text-ink">
            <span className="sr-only">{SLOGANS[0]}</span>
            {SLOGANS.map((frase, i) => {
              const ativa = i === slogan;
              const saindo = i === (slogan - 1 + SLOGANS.length) % SLOGANS.length;
              return (
                <span
                  key={frase}
                  aria-hidden="true"
                  className="col-start-1 row-start-1 text-balance transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                  style={{
                    opacity: ativa ? 1 : 0,
                    transform: ativa ? "none" : `translateY(${saindo ? "-0.4em" : "0.4em"})`,
                  }}
                >
                  {frase}
                </span>
              );
            })}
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
