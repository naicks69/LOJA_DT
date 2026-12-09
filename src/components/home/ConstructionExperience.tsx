"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue } from "motion/react";
import { constructionPieces, type ConstructionPiece } from "@/data/media";
import { IconPause, IconPlay } from "@/components/icons/Icons";
import { useIsMobile, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";
import { pad2 } from "@/lib/format";

const ease = [0.16, 1, 0.3, 1] as const;

export function useConstructionState() {
  const [pieceId, setPieceId] = useState(constructionPieces[0].id);
  const [chapter, setChapter] = useState(0);
  const [playing, setPlaying] = useState(true);
  const seekTo = useRef<number | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const progress = useMotionValue(0);
  const piece = constructionPieces.find((p) => p.id === pieceId) ?? constructionPieces[0];
  const jump = (i: number) => {
    const t = piece.chapters[i]?.at ?? 0;
    setChapter(i);
    const v = video.current;
    if (v) {
      v.currentTime = t + 0.02;
      v.play().catch(() => {});
    } else seekTo.current = t;
  };
  const selectPiece = (id: string) => {
    if (id === pieceId) return;
    setPieceId(id);
    setChapter(0);
    progress.set(0);
  };
  return { piece, pieceId, selectPiece, chapter, setChapter, jump, playing, setPlaying, video, seekTo, progress };
}
export type ConstructionState = ReturnType<typeof useConstructionState>;

function currentChapter(p: ConstructionPiece, t: number) {
  let idx = 0;
  p.chapters.forEach((c, i) => {
    if (t >= c.at - 0.05) idx = i;
  });
  return idx;
}

/** Palco: vídeo real da peça, com transição entre peças e linha do tempo com capítulos. */
export function ConstructionStage({ state, inView }: { state: ConstructionState; inView: boolean }) {
  const { piece, video, setChapter, progress, playing, setPlaying, seekTo } = state;
  const isMobile = useIsMobile();
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced, setPlaying]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (inView && playing) v.play().catch(() => {});
    else v.pause();
  }, [inView, playing, piece.id, video]);

  return (
    <div className="absolute inset-0">
      <AnimatePresence initial={false}>
        <motion.div
          key={piece.id}
          className="absolute inset-0"
          initial={{ clipPath: "inset(0 0 0 100%)" }}
          animate={{ clipPath: "inset(0 0 0 0%)" }}
          exit={{ opacity: 0, transition: { duration: 0.6, delay: 0.3 } }}
          transition={{ duration: 1, ease }}
        >
          <video
            ref={(el) => {
              // o vídeo que sai (crossfade) não pode apagar a referência do que entra
              if (el) video.current = el;
              else if (video.current && !video.current.isConnected) video.current = null;
            }}
            className="h-full w-full object-cover"
            src={isMobile ? piece.srcMobile : piece.src}
            poster={piece.poster}
            muted
            playsInline
            loop
            preload="metadata"
            aria-label={`Detalhes de construção da armação ${piece.label}`}
            onLoadedMetadata={(e) => {
              if (seekTo.current != null) {
                e.currentTarget.currentTime = seekTo.current;
                seekTo.current = null;
              }
              if (inView && playing) e.currentTarget.play().catch(() => {});
            }}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              progress.set(t / (e.currentTarget.duration || piece.duration));
              setChapter(currentChapter(piece, t));
            }}
          />
        </motion.div>
      </AnimatePresence>

      {/* Linha do tempo com marcas de capítulo */}
      <div className="absolute inset-x-4 bottom-4 z-10 flex items-center gap-3 md:inset-x-6 md:bottom-6">
        <button
          type="button"
          onClick={() => setPlaying(!playing)}
          aria-label={playing ? "Pausar vídeo" : "Reproduzir vídeo"}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper/85 backdrop-blur hover:bg-paper"
        >
          {playing ? <IconPause size={14} /> : <IconPlay size={14} />}
        </button>
        <div
          className="relative h-10 flex-1 cursor-pointer"
          role="presentation"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const v = video.current;
            if (v) v.currentTime = ((e.clientX - r.left) / r.width) * (v.duration || piece.duration);
          }}
        >
          <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-paper/60" />
          <motion.span className="absolute inset-x-0 top-1/2 h-[2px] origin-left -translate-y-1/2 bg-signal" style={{ scaleX: progress }} />
          {piece.chapters.map((c, i) => (
            <span
              key={c.label}
              className="absolute top-1/2 h-2 w-[2px] -translate-y-1/2 bg-ink/60"
              style={{ left: `${(c.at / piece.duration) * 100}%` }}
              title={c.label}
              aria-hidden={i === 0}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Painel: escolha da peça + capítulos navegáveis. */
export function ConstructionPanel({ state }: { state: ConstructionState }) {
  const { piece, pieceId, selectPiece, chapter, jump } = state;
  return (
    <div>
      <p className="max-w-[44ch] text-[16px] leading-relaxed text-graphite md:text-[17px]">
        Acabamento, estrutura e encaixes vistos de perto. Escolha a peça e navegue pelos detalhes da construção.
      </p>

      <div className="mt-7 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Peça">
        {constructionPieces.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={pieceId === p.id}
            onClick={() => selectPiece(p.id)}
            className={cn(
              "group relative overflow-hidden rounded-2xl border p-1.5 text-left transition-colors duration-300",
              pieceId === p.id ? "border-ink" : "border-ink/10 hover:border-ink/40",
            )}
          >
            <span className="relative block aspect-[16/9] overflow-hidden rounded-xl bg-mist">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.poster} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-expo)] group-hover:scale-105" />
            </span>
            <span className="flex items-center justify-between px-1.5 pb-1 pt-2.5 text-[12px] font-[560]">
              {p.label}
              <span className={cn("h-1.5 w-1.5 rounded-full", pieceId === p.id ? "bg-signal" : "bg-transparent")} />
            </span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.ol
          key={piece.id}
          className="mt-6"
          initial="h"
          animate="v"
          exit="h"
          variants={{ v: { transition: { staggerChildren: 0.05 } }, h: {} }}
          aria-label={`Detalhes da peça ${piece.label}`}
        >
          {piece.chapters.map((c, i) => (
            <motion.li
              key={c.label}
              variants={{ h: { opacity: 0, x: 12 }, v: { opacity: 1, x: 0, transition: { duration: 0.6, ease } } }}
            >
              <button
                type="button"
                onClick={() => jump(i)}
                aria-current={chapter === i ? "step" : undefined}
                className="group flex w-full items-center gap-4 border-b border-ink/[0.08] py-3 text-left"
              >
                <span className={cn("label tabular w-6 transition-colors", chapter === i ? "text-signal" : "text-steel")}>{pad2(i + 1)}</span>
                <span className={cn("flex-1 text-[15px] transition-colors", chapter === i ? "font-[560] text-ink" : "text-graphite group-hover:text-ink")}>
                  {c.label}
                </span>
                <span className="relative h-[2px] w-10 overflow-hidden bg-ink/10">
                  <span
                    className={cn(
                      "absolute inset-0 origin-left bg-ink transition-transform duration-700 ease-[var(--ease-expo)]",
                      chapter === i ? "scale-x-100" : "scale-x-0 group-hover:scale-x-50",
                    )}
                  />
                </span>
              </button>
            </motion.li>
          ))}
        </motion.ol>
      </AnimatePresence>
    </div>
  );
}
