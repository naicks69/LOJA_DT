"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { heroReel } from "@/data/media";
import { IconArrowRight, IconDrag, IconPause, IconPlay } from "@/components/icons/Icons";
import { useFinePointer, useHydrated, useIsMobile, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";
import { pad2 } from "@/lib/format";

const ease = [0.16, 1, 0.3, 1] as const;
/** Arrastar a largura inteira do palco percorre este trecho do vídeo (s). */
const DRAG_SPAN = 7;

function ProgressBar({ state, progress }: { state: "done" | "active" | "next"; progress: MotionValue<number> }) {
  return (
    <span className="relative block h-[2px] w-full overflow-hidden bg-ink/15">
      {state === "done" && <span className="absolute inset-0 bg-ink" />}
      {state === "active" && <motion.span className="absolute inset-0 origin-left bg-signal" style={{ scaleX: progress }} />}
    </span>
  );
}

export function Hero() {
  const items = heroReel;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [loaded, setLoaded] = useState<Set<number>>(() => new Set([0]));
  const [dragging, setDragging] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const [cursorOn, setCursorOn] = useState(false);

  const reduced = usePrefersReducedMotion();
  const isMobile = useIsMobile();
  const hydrated = useHydrated();
  const finePointer = useFinePointer();

  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const drag = useRef<{ x: number; t: number; w: number; wasPlaying: boolean; moved: boolean } | null>(null);
  const progress = useMotionValue(0);

  // Pôster da primeira peça com prioridade máxima (LCP).
  preload(items[0].poster, { as: "image", fetchPriority: "high", media: "(orientation: landscape)" });
  preload(items[0].posterMobile, { as: "image", fetchPriority: "high", media: "(orientation: portrait)" });

  /* ── Rolagem: o palco "recolhe" e o conteúdo sobe (transição cinematográfica) ── */
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 0.6], [1, 0.9]);
  const radius = useTransform(scrollYProgress, [0, 0.6], [0, 28]);
  const uiOpacity = useTransform(scrollYProgress, [0, 0.28], [1, 0]);
  const uiY = useTransform(scrollYProgress, [0, 0.4], [0, -70]);
  const videoY = useTransform(scrollYProgress, [0, 1], ["0%", "4%"]);

  /* ── Cursor "Arraste" (desktop) ── */
  const cx = useMotionValue(-200);
  const cy = useMotionValue(-200);
  const sx = useSpring(cx, { stiffness: 520, damping: 40, mass: 0.6 });
  const sy = useSpring(cy, { stiffness: 520, damping: 40, mass: 0.6 });

  const active = items[index];
  const autoplay = !paused;

  const go = useCallback(
    (i: number) => {
      const n = (i + items.length) % items.length;
      setLoaded((s) => new Set(s).add(n).add((n + 1) % items.length));
      setIndex(n);
      progress.set(0);
    },
    [items.length, progress],
  );

  // Movimento reduzido: a exposição começa pausada (o visitante decide).
  useEffect(() => {
    if (reduced) setPaused(true);
  }, [reduced]);

  // Troca de peça: reinicia a ativa e pausa as demais após o crossfade.
  useEffect(() => {
    const timers: number[] = [];
    videos.current.forEach((v, i) => {
      if (!v) return;
      if (i === index) {
        if (v.readyState > 0) v.currentTime = 0;
        if (!paused) v.play().catch(() => {});
      } else {
        timers.push(window.setTimeout(() => v.pause(), 1100));
      }
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // Pausar / reproduzir sem reiniciar.
  useEffect(() => {
    const v = videos.current[index];
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  // Pré-carrega a próxima peça quando a atual passa da metade.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const v = videos.current[index];
      if (v && v.duration) {
        const p = v.currentTime / v.duration;
        progress.set(p);
        if (p > 0.4) setLoaded((s) => (s.has((index + 1) % items.length) ? s : new Set(s).add((index + 1) % items.length)));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [index, items.length, progress]);

  // Pausa tudo quando o hero sai da tela.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      const v = videos.current[index];
      if (!v) return;
      if (e.isIntersecting && autoplay) v.play().catch(() => {});
      else v.pause();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [index, autoplay]);

  /* ── Arrastar para girar: percorre o próprio vídeo real (sem distorção) ── */
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const v = videos.current[index];
    if (!v || !v.duration) return;
    drag.current = { x: e.clientX, t: v.currentTime, w: e.currentTarget.clientWidth, wasPlaying: !v.paused, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (finePointer) {
      const r = e.currentTarget.getBoundingClientRect();
      cx.set(e.clientX - r.left);
      cy.set(e.clientY - r.top);
    }
    const d = drag.current;
    const v = videos.current[index];
    if (!d || !v) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 6) return;
    if (!d.moved) {
      d.moved = true;
      v.pause();
      setDragging(true);
      setInteracted(true);
    }
    const t = d.t + (dx / d.w) * DRAG_SPAN;
    v.currentTime = Math.max(0, Math.min(v.duration - 0.05, t));
    progress.set(v.currentTime / v.duration);
  };
  const endDrag = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    setDragging(false);
    const v = videos.current[index];
    if (v && d.wasPlaying && autoplay) v.play().catch(() => {});
  };
  const onKey = (e: React.KeyboardEvent) => {
    const v = videos.current[index];
    if (!v) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      v.currentTime = Math.max(0, Math.min((v.duration || 0) - 0.05, v.currentTime + (e.key === "ArrowRight" ? 0.5 : -0.5)));
      setInteracted(true);
    }
  };

  const togglePause = () => setPaused((p) => !p);
  const isPlaying = !paused;

  return (
    <section ref={section} aria-label="Exposição de armações" className="relative h-[124svh] bg-paper">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <motion.div
          ref={stage}
          className="absolute inset-0 overflow-hidden transition-[background-color] duration-1000"
          style={reduced ? { backgroundColor: active.stage } : { scale, borderRadius: radius, backgroundColor: active.stage }}
        >
          {/* Vídeos reais — empilhados, com crossfade e leve aproximação */}
          <motion.div className="absolute inset-0" style={reduced ? undefined : { y: videoY }}>
            {items.map((it, i) => (
              <div
                key={it.id}
                aria-hidden={i !== index}
                className={cn(
                  "absolute transition-[opacity,transform] duration-[1200ms] ease-[var(--ease-expo)]",
                  // retrato: faixa ampliada com bordas esfumadas | paisagem: palco inteiro
                  "left-1/2 top-[40%] aspect-video w-[158vw] -translate-x-1/2 -translate-y-1/2 [mask-image:linear-gradient(to_bottom,transparent,black_16%,black_80%,transparent)]",
                  "landscape:inset-0 landscape:top-0 landscape:aspect-auto landscape:w-full landscape:translate-x-0 landscape:translate-y-0 landscape:left-0 landscape:[mask-image:none]",
                  i === index ? "z-10 opacity-100" : "z-0 opacity-0",
                )}
              >
                <div className={cn("h-full w-full", !reduced && "portrait:animate-float")}>
                  <video
                    ref={(el) => {
                      videos.current[i] = el;
                    }}
                    className={cn(
                      "h-full w-full object-cover transition-transform duration-[1600ms] ease-[var(--ease-expo)]",
                      i === index ? "scale-100 landscape:scale-[1.06]" : "scale-[1.06] landscape:scale-[1.12]",
                    )}
                    muted
                    playsInline
                    preload={i === 0 ? "auto" : loaded.has(i) ? "auto" : "none"}
                    poster={isMobile ? it.posterMobile : it.poster}
                    src={hydrated && loaded.has(i) ? (isMobile ? it.srcMobile : it.src) : undefined}
                    onEnded={() => i === index && !dragging && go(index + 1)}
                    onLoadedData={(e) => {
                      if (i === index && autoplay) e.currentTarget.play().catch(() => {});
                    }}
                    disablePictureInPicture
                    aria-label={`${it.brand ? it.brand + " — " : ""}${it.label}: ${it.detail}`}
                  />
                </div>
              </div>
            ))}
          </motion.div>

          {/* Camada de interação: arrastar para girar */}
          <div
            tabIndex={0}
            role="slider"
            aria-label="Girar a armação: arraste para os lados ou use as setas"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress.get() * 100)}
            className={cn(
              "absolute inset-0 z-20 touch-pan-y select-none focus-visible:outline-offset-[-6px]",
              finePointer && "cursor-none",
            )}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerEnter={() => setCursorOn(true)}
            onPointerLeave={() => {
              setCursorOn(false);
              endDrag();
            }}
            onKeyDown={onKey}
          />

          {/* Cursor personalizado */}
          {finePointer && (
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 z-30"
              style={{ x: sx, y: sy }}
            >
              <motion.div
                className="-translate-x-1/2 -translate-y-1/2"
                animate={{ scale: cursorOn ? (dragging ? 0.82 : 1) : 0, opacity: cursorOn ? 1 : 0 }}
                transition={{ duration: 0.35, ease }}
              >
                <div className="grid h-[88px] w-[88px] place-items-center rounded-full bg-ink/90 text-paper backdrop-blur-sm">
                  <span className="flex flex-col items-center gap-1">
                    <IconDrag size={18} />
                    <span className="label text-[9px]">{dragging ? "Girando" : "Arraste"}</span>
                  </span>
                </div>
              </motion.div>
            </motion.div>
          )}
        </motion.div>

        {/* Interface sobre o palco */}
        <motion.div
          className="pointer-events-none absolute inset-0 z-40"
          style={reduced ? undefined : { opacity: uiOpacity, y: uiY }}
        >
          <div className="container-dt flex h-full flex-col justify-end pb-6 pt-24 md:pb-10">
            <div className="grid items-end gap-8 landscape:grid-cols-12">
              {/* Título + chamadas */}
              <div className="pointer-events-auto landscape:col-span-7 xl:landscape:col-span-6">
                <motion.p
                  className="label flex items-center gap-2 text-ink/70"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.9, ease, delay: 0.3 }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-signal" /> DT Eyewear · Em exposição
                </motion.p>
                <h1 className="stretch-semi mt-4 text-[clamp(2.6rem,7.4vw,6.6rem)] font-[600] leading-[0.92] tracking-[-0.045em]">
                  {["Olhar", "é", "só", "o"].map((w, i) => (
                    <span key={w} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                      <motion.span
                        className="inline-block"
                        initial={{ y: "105%" }}
                        animate={{ y: "0%" }}
                        transition={{ duration: 1.2, ease, delay: 0.35 + i * 0.07 }}
                      >
                        {w}&nbsp;
                      </motion.span>
                    </span>
                  ))}
                  <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                    <motion.span
                      className="stretch-normal inline-block font-serif font-normal italic tracking-[-0.01em]"
                      initial={{ y: "105%" }}
                      animate={{ y: "0%" }}
                      transition={{ duration: 1.2, ease, delay: 0.66 }}
                    >
                      começo.
                    </motion.span>
                  </span>
                </h1>
                <motion.div
                  className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 1, ease, delay: 0.9 }}
                >
                  <Link
                    href="/armacoes"
                    className="group inline-flex h-12 items-center gap-3 rounded-full bg-ink pl-6 pr-5 text-[14px] font-[560] text-paper transition-colors duration-300 hover:bg-signal"
                  >
                    Explorar armações
                    <IconArrowRight size={16} className="transition-transform duration-500 ease-[var(--ease-expo)] group-hover:translate-x-1" />
                  </Link>
                  <Link href="#marcas" className="link-line text-[14px] font-[560]">
                    Ver as 17 marcas
                  </Link>
                </motion.div>
              </div>

              {/* Índice da exposição */}
              <motion.nav
                aria-label="Peças em exposição"
                className="pointer-events-auto landscape:col-span-5 xl:landscape:col-span-4 xl:landscape:col-start-9"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1, delay: 1.05 }}
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="label tabular text-ink/60">
                    {pad2(index + 1)} <span className="text-ink/30">/ {pad2(items.length)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={togglePause}
                    aria-label={isPlaying ? "Pausar exposição" : "Reproduzir exposição"}
                    className="grid h-9 w-9 place-items-center rounded-full border border-ink/20 transition-colors hover:border-ink hover:bg-ink hover:text-paper"
                  >
                    {isPlaying ? <IconPause size={14} /> : <IconPlay size={14} />}
                  </button>
                </div>
                <ol className="grid grid-cols-4 gap-2.5 landscape:gap-3">
                  {items.map((it, i) => (
                    <li key={it.id}>
                      <button
                        type="button"
                        onClick={() => go(i)}
                        aria-current={i === index ? "true" : undefined}
                        className="group block w-full pt-2 text-left"
                      >
                        <ProgressBar state={i < index ? "done" : i === index ? "active" : "next"} progress={progress} />
                        <span
                          className={cn(
                            "mt-3 hidden text-[12px] leading-tight transition-colors duration-300 landscape:block",
                            i === index ? "text-ink" : "text-ink/45 group-hover:text-ink/80",
                          )}
                        >
                          {it.brand && <span className="label block pb-1 text-[10px] text-ink/50">{it.brand}</span>}
                          {it.label}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={active.id}
                    className="mt-3 text-[12px] text-ink/60 landscape:hidden"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.4 }}
                  >
                    {active.brand ? `${active.brand} · ` : ""}
                    {active.label} — {active.detail}
                  </motion.p>
                </AnimatePresence>
              </motion.nav>
            </div>
          </div>
        </motion.div>

        {/* Dica de interação (some após o primeiro arraste) */}
        <AnimatePresence>
          {!interacted && (
            <motion.div
              className="pointer-events-none absolute left-1/2 top-[21%] z-30 -translate-x-1/2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, delay: 1.6 }}
            >
              <span className="flex items-center gap-2 rounded-full bg-paper/70 px-4 py-2 text-[12px] font-[500] text-ink/80 backdrop-blur-md">
                <motion.span animate={reduced ? undefined : { x: [-3, 3, -3] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}>
                  <IconDrag size={16} />
                </motion.span>
                Arraste para girar
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
