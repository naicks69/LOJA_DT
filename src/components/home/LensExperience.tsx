"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, type MotionValue } from "motion/react";
import { lensExperience } from "@/data/media";
import { IconPause, IconPlay, IconShade, IconSun } from "@/components/icons/Icons";
import { usePrefersReducedMotion, useIsMobile } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";

/** Estado compartilhado entre o palco (canvas) e o painel (controles). */
export function useLensState() {
  const light = useMotionValue(0);
  const [pct, setPct] = useState(0);
  const [interacted, setInteracted] = useState(false);
  const [film, setFilm] = useState(false);
  useMotionValueEvent(light, "change", (v) => {
    const p = Math.round(v * 100);
    setPct((old) => (old === p ? old : p));
  });
  return { light, pct, interacted, setInteracted, film, setFilm };
}
export type LensState = ReturnType<typeof useLensState>;

/**
 * Palco: desenha em canvas os 37 quadros reais da transição (lente clara → escura).
 * Reversível e sem distorção: cada posição do controle corresponde a um quadro do filme.
 */
export function LensStage({ state, inView }: { state: LensState; inView: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frames = useRef<HTMLImageElement[]>([]);
  const [ready, setReady] = useState(0);
  const reduced = usePrefersReducedMotion();
  const isMobile = useIsMobile();
  const { light, interacted, film } = state;
  const filmRef = useRef<HTMLVideoElement>(null);
  const [filmPlaying, setFilmPlaying] = useState(true);

  // Carrega os quadros só quando a seção se aproxima.
  useEffect(() => {
    if (!inView || frames.current.length) return;
    const N = lensExperience.frameCount;
    let loaded = 0;
    frames.current = Array.from({ length: N }, (_, i) => {
      const img = new Image();
      img.decoding = "async";
      img.src = lensExperience.frame(i);
      img.onload = () => {
        loaded++;
        setReady(loaded);
        if (i === 0 || i === Math.round(light.get() * (N - 1))) draw(light.get());
      };
      return img;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView]);

  const draw = (v: number) => {
    const c = canvas.current;
    if (!c) return;
    const N = lensExperience.frameCount;
    let i = Math.round(v * (N - 1));
    // usa o quadro carregado mais próximo enquanto os demais chegam
    while (i > 0 && !frames.current[i]?.complete) i--;
    const img = frames.current[i];
    if (!img?.complete || !img.naturalWidth) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const s = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
  };

  useMotionValueEvent(light, "change", draw);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ro = new ResizeObserver(() => draw(light.get()));
    ro.observe(c);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Demonstração automática (vai e volta) até o visitante interagir.
  useEffect(() => {
    if (!inView || interacted || reduced || film || ready < lensExperience.frameCount) return;
    let cancelled = false;
    let ctrl: ReturnType<typeof animate> | undefined;
    const run = async () => {
      while (!cancelled) {
        ctrl = animate(light, 1, { duration: 2.4, ease: [0.65, 0, 0.35, 1] });
        await ctrl;
        if (cancelled) break;
        await new Promise((r) => setTimeout(r, 1400));
        if (cancelled) break;
        ctrl = animate(light, 0, { duration: 1.8, ease: [0.65, 0, 0.35, 1] });
        await ctrl;
        await new Promise((r) => setTimeout(r, 900));
      }
    };
    run();
    return () => {
      cancelled = true;
      ctrl?.stop();
    };
  }, [inView, interacted, reduced, film, ready, light]);

  useEffect(() => {
    if (film) {
      filmRef.current?.play().catch(() => setFilmPlaying(false));
      setFilmPlaying(true);
    }
  }, [film]);

  return (
    <div className="absolute inset-0">
      {/* Pôster (quadro 0) enquanto os quadros carregam */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={lensExperience.before}
        alt=""
        aria-hidden="true"
        className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-700", ready > 0 && "opacity-0")}
      />
      <canvas
        ref={canvas}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label={`Armação da Coleção Monocromática com lentes ${state.pct < 15 ? "claras, sem sol" : state.pct > 85 ? "escuras, sob o sol" : "em transição"}`}
      />
      <SunGauge light={light} />
      <p className="label absolute bottom-4 left-4 text-ink/55 md:bottom-6 md:left-6">Quadros reais do filme da coleção</p>

      {/* Filme completo */}
      {film && (
        <motion.div
          className="absolute inset-0 z-10 bg-mist"
          initial={{ clipPath: "inset(0 0 0 100%)" }}
          animate={{ clipPath: "inset(0 0 0 0%)" }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        >
          <video
            ref={filmRef}
            className="h-full w-full object-cover"
            src={isMobile ? lensExperience.film.srcMobile : lensExperience.film.src}
            poster={lensExperience.film.poster}
            muted
            playsInline
            loop
            aria-label="Filme completo da Coleção Monocromática: transição das lentes e detalhes da armação"
            onPlay={() => setFilmPlaying(true)}
            onPause={() => setFilmPlaying(false)}
          />
          <button
            type="button"
            onClick={() => (filmRef.current?.paused ? filmRef.current.play() : filmRef.current?.pause())}
            aria-label={filmPlaying ? "Pausar filme" : "Reproduzir filme"}
            className="absolute bottom-4 right-4 grid h-11 w-11 place-items-center rounded-full bg-paper/85 backdrop-blur hover:bg-paper md:bottom-6 md:right-6"
          >
            {filmPlaying ? <IconPause size={15} /> : <IconPlay size={15} />}
          </button>
        </motion.div>
      )}
    </div>
  );
}

function SunGauge({ light }: { light: MotionValue<number> }) {
  return (
    <div className="absolute left-4 top-4 flex items-center gap-3 rounded-full bg-paper/75 py-2 pl-2 pr-4 backdrop-blur-md md:left-6 md:top-6" aria-hidden="true">
      <span className="relative grid h-8 w-8 place-items-center rounded-full bg-ink text-paper">
        <motion.span style={{ opacity: light }} className="absolute inset-0 grid place-items-center text-signal">
          <IconSun size={18} />
        </motion.span>
        <motion.span style={{ opacity: useInverse(light) }} className="absolute inset-0 grid place-items-center">
          <IconShade size={16} />
        </motion.span>
      </span>
      <span className="relative h-[2px] w-16 overflow-hidden bg-ink/15">
        <motion.span className="absolute inset-0 origin-left bg-signal" style={{ scaleX: light }} />
      </span>
    </div>
  );
}

function useInverse(v: MotionValue<number>) {
  const inv = useMotionValue(1 - v.get());
  useMotionValueEvent(v, "change", (x) => inv.set(1 - x));
  return inv;
}

/** Painel de controle: condição de luz + filme completo. */
export function LensPanel({ state }: { state: LensState }) {
  const { light, pct, setInteracted, film, setFilm } = state;
  const status = pct < 15 ? "Sem sol" : pct > 85 ? "Sob o sol" : "Em transição";
  const go = (to: number) => {
    setInteracted(true);
    setFilm(false);
    animate(light, to, { duration: 1.6, ease: [0.65, 0, 0.35, 1] });
  };
  return (
    <div>
      <p className="max-w-[44ch] text-[16px] leading-relaxed text-graphite md:text-[17px]">
        Sob a luz do sol, as lentes mudam de tonalidade: saem do tom claro e escurecem. Arraste o controle para
        acompanhar a transformação, quadro a quadro, como ela aparece no filme da coleção.
      </p>

      <div className="mt-8">
        <div className="flex items-center justify-between text-[12px]">
          <span className="flex items-center gap-1.5 text-graphite"><IconShade size={14} /> Sem sol</span>
          <span className="label tabular text-ink" aria-live="polite">{status}</span>
          <span className="flex items-center gap-1.5 text-graphite">Sob o sol <IconSun size={14} /></span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={pct}
          onChange={(e) => {
            setInteracted(true);
            setFilm(false);
            light.stop();
            light.set(Number(e.target.value) / 100);
          }}
          className="range-dt mt-1"
          style={{ ["--fill" as string]: `${pct}%` }}
          aria-label="Condição de luz sobre as lentes"
          aria-valuetext={status}
        />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => go(0)}
            aria-pressed={pct < 15}
            className={cn(
              "flex h-11 items-center justify-center gap-2 rounded-full border text-[13px] font-[560] transition-colors",
              pct < 15 ? "border-ink bg-ink text-paper" : "border-ink/15 hover:border-ink",
            )}
          >
            <IconShade size={15} /> Sem sol
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-pressed={pct > 85}
            className={cn(
              "flex h-11 items-center justify-center gap-2 rounded-full border text-[13px] font-[560] transition-colors",
              pct > 85 ? "border-ink bg-ink text-paper" : "border-ink/15 hover:border-ink",
            )}
          >
            <IconSun size={15} /> Sob o sol
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          setInteracted(true);
          setFilm(!film);
        }}
        className="group mt-8 inline-flex items-center gap-3 text-[14px] font-[560]"
        aria-pressed={film}
      >
        <span className="grid h-10 w-10 place-items-center rounded-full border border-ink/20 transition-colors group-hover:border-signal group-hover:bg-signal group-hover:text-paper">
          {film ? <IconPause size={14} /> : <IconPlay size={14} />}
        </span>
        <span className="link-line">{film ? "Voltar ao controle de luz" : "Assistir ao filme completo"}</span>
      </button>
    </div>
  );
}
