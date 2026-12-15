"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useTransform, type MotionValue } from "motion/react";
import { IconClose, IconShade, IconSun } from "@/components/icons/Icons";
import { cn } from "@/lib/cn";
import { AvisoDeFalha } from "@/components/estabilidade/AvisoDeFalha";

/**
 * Teste virtual da lente fotossensível (pedido da DT Log, 2026-12-11).
 *
 * O trecho do filme em que a lente escurece vira uma sequência de quadros reais (12 por segundo,
 * gerados por scripts/preparar-fotossensivel.py). O controle ao lado do filme escolhe o quadro e o
 * canvas o desenha na mesma hora — sem esperar o vídeo buscar o ponto, como no primeiro teste.
 * Entre dois quadros vizinhos (1/12 s) as imagens se fundem, para a passagem ficar contínua.
 * Nada é pintado sobre a lente: são só os quadros do filme.
 */

export interface FrameSet {
  base: string;
  count: number;
}

const frameUrl = (set: FrameSet, i: number) => `${set.base}/${String(i).padStart(2, "0")}.webp`;

/* ───────────── Carregamento dos quadros (cache por conjunto) ───────────── */

interface FrameEntry {
  imgs: HTMLImageElement[];
  ready: boolean[];
  loaded: number;
  /** Quadros que não chegaram (rede caiu, arquivo faltando): contam para o aviso e o "tentar de novo". */
  failed: boolean[];
  falhas: number;
  listeners: Set<() => void>;
}

const cache = new Map<string, FrameEntry>();

/** Primeiro as pontas e o meio, depois o resto: o controle já funciona enquanto o resto chega. */
function loadOrder(n: number): number[] {
  const order: number[] = [];
  const seen = new Set<number>();
  const push = (i: number) => {
    if (i >= 0 && i < n && !seen.has(i)) {
      seen.add(i);
      order.push(i);
    }
  };
  push(0);
  push(n - 1);
  for (let parts = 2; parts < n * 2; parts *= 2) {
    for (let k = 1; k < parts; k++) push(Math.round(((n - 1) * k) / parts));
  }
  for (let i = 0; i < n; i++) push(i);
  return order;
}

function loadFrame(set: FrameSet, e: FrameEntry, i: number) {
  const img = new Image();
  img.decoding = "async";
  img.src = frameUrl(set, i);
  e.imgs[i] = img;
  const notify = () => e.listeners.forEach((fn) => fn());
  const done = () => {
    if (e.ready[i]) return;
    e.ready[i] = true;
    e.loaded++;
    if (e.failed[i]) {
      e.failed[i] = false;
      e.falhas--;
    }
    notify();
  };
  const fail = () => {
    if (e.ready[i] || e.failed[i]) return;
    e.failed[i] = true;
    e.falhas++;
    notify();
  };
  // decode() deixa o quadro pronto para desenhar sem travar o arraste
  img.decode().then(done, () => (img.complete && img.naturalWidth > 0 ? done() : fail()));
}

export function preloadFrames(set: FrameSet): FrameEntry {
  let entry = cache.get(set.base);
  if (entry) return entry;
  const e: FrameEntry = { imgs: [], ready: Array(set.count).fill(false), loaded: 0, failed: Array(set.count).fill(false), falhas: 0, listeners: new Set() };
  entry = e;
  cache.set(set.base, e);
  for (const i of loadOrder(set.count)) loadFrame(set, e, i);
  return e;
}

/** Pede de novo só os quadros que falharam (botão "Tentar novamente" do teste). */
export function retryFrames(set: FrameSet): void {
  const e = cache.get(set.base);
  if (!e) return;
  const falharam = e.failed.flatMap((f, i) => (f ? [i] : []));
  for (const i of falharam) {
    e.failed[i] = false;
    e.falhas--;
  }
  e.listeners.forEach((fn) => fn());
  for (const i of falharam) loadFrame(set, e, i);
}

/** Quantos quadros falharam (0..count). */
export function useFramesFailed(set: FrameSet, enabled: boolean): number {
  const [falhas, setFalhas] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const e = preloadFrames(set);
    const update = () => setFalhas(e.falhas);
    update();
    e.listeners.add(update);
    return () => {
      e.listeners.delete(update);
    };
  }, [set, enabled]);
  return falhas;
}

/** Quantos quadros do conjunto já chegaram (0..count). */
export function useFramesLoaded(set: FrameSet, enabled: boolean): number {
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const e = preloadFrames(set);
    const update = () => setLoaded(e.loaded);
    update();
    e.listeners.add(update);
    return () => {
      e.listeners.delete(update);
    };
  }, [set, enabled]);
  return loaded;
}

/* ───────────── Canvas: desenha o quadro da posição atual ───────────── */

export function LensCanvas({
  set,
  light,
  active,
  className,
}: {
  set: FrameSet;
  light: MotionValue<number>;
  /** Só a cor escolhida desenha; as outras guardam o último quadro enquanto somem. */
  active: boolean;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<number | null>(null);
  const [drawn, setDrawn] = useState(false);
  const entry = useRef<FrameEntry | null>(null);

  const draw = useCallback(() => {
    frame.current = null;
    const c = canvas.current;
    const e = entry.current;
    if (!c || !e) return;
    const n = set.count;
    const pos = Math.min(1, Math.max(0, light.get())) * (n - 1);
    const i0 = Math.floor(pos);
    const i1 = Math.min(n - 1, i0 + 1);
    const f = pos - i0;
    let a = -1;
    let b = -1;
    if (e.ready[i0] && e.ready[i1]) {
      a = i0;
      b = i1;
    } else {
      // Enquanto nem todos chegaram: o quadro pronto mais perto da posição
      const target = Math.round(pos);
      for (let d = 0; d < n && a < 0; d++) {
        if (e.ready[target - d]) a = target - d;
        else if (e.ready[target + d]) a = target + d;
      }
    }
    if (a < 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(c.clientWidth * dpr);
    const h = Math.round(c.clientHeight * dpr);
    if (!w || !h) return;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const paint = (img: HTMLImageElement, alpha: number) => {
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    };
    ctx.imageSmoothingQuality = "high";
    paint(e.imgs[a], 1);
    if (b >= 0 && b !== a && f > 0.001) paint(e.imgs[b], f);
    ctx.globalAlpha = 1;
    setDrawn(true);
  }, [set.count, light]);

  const schedule = useCallback(() => {
    if (frame.current === null) frame.current = requestAnimationFrame(draw);
  }, [draw]);

  useEffect(() => {
    const e = preloadFrames(set);
    entry.current = e;
    setDrawn(false);
    if (!active) return;
    e.listeners.add(schedule);
    schedule();
    return () => {
      e.listeners.delete(schedule);
    };
  }, [set, active, schedule]);

  useMotionValueEvent(light, "change", () => {
    if (active) schedule();
  });

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ro = new ResizeObserver(() => active && schedule());
    ro.observe(c);
    return () => {
      ro.disconnect();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, [active, schedule]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={cn(
        "absolute inset-0 h-full w-full transition-opacity duration-700 ease-out motion-reduce:transition-none",
        drawn && active ? "opacity-100" : "opacity-0",
        className,
      )}
    />
  );
}

/* ───────────── Selo sobre o filme (só mostra, não se arrasta) ───────────── */

export function LensBadge({ light, label }: { light: MotionValue<number>; label: string }) {
  const sun = light;
  const shade = useTransform(light, (v) => 1 - v);
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-3 top-3 flex items-center gap-2.5 rounded-full bg-paper/80 py-1.5 pl-1.5 pr-3.5 backdrop-blur-md md:left-5 md:top-5"
    >
      <span className="relative grid h-7 w-7 place-items-center rounded-full bg-ink text-paper">
        <motion.span style={{ opacity: shade }} className="absolute inset-0 grid place-items-center">
          <IconShade size={14} />
        </motion.span>
        <motion.span style={{ opacity: sun }} className="absolute inset-0 grid place-items-center text-signal">
          <IconSun size={16} />
        </motion.span>
      </span>
      <span className="text-[12px] font-[600] text-ink">Teste virtual · {label}</span>
    </div>
  );
}

/* ───────────── Controle (fica ao lado do filme, nunca sobre ele) ───────────── */

const KNOB = 30;
const TICKS = 11;

export type LensStatus = "sem-sol" | "escurecendo" | "clareando" | "sob-o-sol";

export const statusOf = (pct: number, rising: boolean): LensStatus =>
  pct <= 3 ? "sem-sol" : pct >= 97 ? "sob-o-sol" : rising ? "escurecendo" : "clareando";

const STATUS_LABEL: Record<LensStatus, string> = {
  "sem-sol": "Sem sol",
  escurecendo: "Escurecendo",
  clareando: "Clareando",
  "sob-o-sol": "Sob o sol",
};

export function LensControl({
  light,
  pct,
  status,
  loading,
  failed = 0,
  total = 0,
  onRetry,
  sliderRef,
  onUserSet,
  onGo,
  onExit,
  controls,
  className,
}: {
  light: MotionValue<number>;
  pct: number;
  status: LensStatus;
  /** Fração dos quadros que já chegou (0..1). */
  loading: number;
  /** Quadros que não chegaram e o total, para o aviso de falha com "Tentar novamente". */
  failed?: number;
  total?: number;
  onRetry?: () => void;
  sliderRef: React.RefObject<HTMLDivElement | null>;
  /** Posição escolhida pela pessoa (arraste ou teclado). */
  onUserSet: (v: number) => void;
  /** Botões "Sem sol" / "Sob o sol": leva a linha até a ponta, passando pelos quadros. */
  onGo: (v: 0 | 1) => void;
  onExit: () => void;
  controls: string;
  className?: string;
}) {
  const dragging = useRef(false);
  // A linha recebe o foco assim que aparece: quem abriu o teste pelo teclado já usa as setas.
  // No computador ela entra depois que o texto do painel sai, por isso o foco fica aqui e não em quem abre o teste.
  useEffect(() => {
    sliderRef.current?.focus({ preventScroll: true });
  }, [sliderRef]);
  const knobLeft = useTransform(light, (v) => `calc(${KNOB / 2}px + (100% - ${KNOB}px) * ${v})`);
  const clip = useTransform(light, (v) => `inset(0 ${((1 - v) * 100).toFixed(3)}% 0 0)`);
  const fillScale = light;
  const dotOpacity = useTransform(light, [0, 0.15, 1], [0.15, 0.6, 1]);

  const fromX = (el: HTMLElement, x: number) => {
    const r = el.getBoundingClientRect();
    onUserSet((x - r.left - KNOB / 2) / Math.max(1, r.width - KNOB));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.2 : 0.05;
    let v = light.get();
    switch (e.key) {
      case "ArrowRight":
      case "ArrowUp":
        v += step;
        break;
      case "ArrowLeft":
      case "ArrowDown":
        v -= step;
        break;
      case "PageUp":
        v += 0.2;
        break;
      case "PageDown":
        v -= 0.2;
        break;
      case "Home":
        v = 0;
        break;
      case "End":
        v = 1;
        break;
      case "Escape":
        e.preventDefault();
        onExit();
        return;
      default:
        return;
    }
    e.preventDefault();
    onUserSet(v);
  };

  const dark = status === "sob-o-sol";
  const clear = status === "sem-sol";

  return (
    <div className={cn("w-full rounded-[22px] border border-ink/10 bg-paper p-5 text-left md:p-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="label flex items-center gap-2 text-steel">
          <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Teste virtual
        </p>
        <button
          type="button"
          onClick={onExit}
          className="-mr-2 flex h-9 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-[560] text-graphite transition-colors hover:bg-mist hover:text-ink"
        >
          <IconClose size={13} /> Sair do teste
        </button>
      </div>

      <p className="mt-3 text-[15px] leading-snug text-graphite">
        Arraste a linha para a direita e veja a lente escurecer como sob o sol. Volte para a esquerda e ela clareia.
      </p>

      {/* Pontas e estado atual */}
      <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[12.5px]">
        <span className={cn("flex items-center gap-1.5 transition-colors", clear ? "text-ink" : "text-steel")}>
          <IconShade size={15} /> Sem sol
        </span>
        <span className="relative grid h-5 min-w-[7.5rem] place-items-center overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={status}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -12, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={cn("label whitespace-nowrap", dark ? "text-signal" : "text-ink")}
            >
              {STATUS_LABEL[status]}
            </motion.span>
          </AnimatePresence>
        </span>
        <span className={cn("flex items-center justify-end gap-1.5 transition-colors", dark ? "text-ink" : "text-steel")}>
          Sob o sol
          <motion.span animate={{ rotate: dark ? 90 : 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className={cn("grid", dark && "text-signal")}>
            <IconSun size={15} />
          </motion.span>
        </span>
      </div>

      {/* A linha */}
      <div
        ref={sliderRef}
        role="slider"
        tabIndex={0}
        aria-label="Condição de luz sobre a lente"
        aria-controls={controls}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${STATUS_LABEL[status]} (${pct}%)`}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          fromX(e.currentTarget, e.clientX);
        }}
        onPointerMove={(e) => dragging.current && fromX(e.currentTarget, e.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        className="group relative mt-1 h-14 cursor-grab touch-pan-y select-none outline-none active:cursor-grabbing"
      >
        {/* trilho */}
        <span className="absolute top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-ink/12" style={{ left: KNOB / 2, right: KNOB / 2 }} />
        {/* quadros já carregados (bem discreto) */}
        <span
          className="absolute top-1/2 h-[2px] -translate-y-1/2 origin-left rounded-full bg-ink/10 transition-transform duration-500"
          style={{ left: KNOB / 2, right: KNOB / 2, transform: `scaleX(${loading})` }}
        />
        {/* preenchimento: do claro ao escuro */}
        <motion.span
          className="absolute top-1/2 h-[3px] origin-left -translate-y-1/2 rounded-full bg-gradient-to-r from-silver via-steel to-ink"
          style={{ left: KNOB / 2, right: KNOB / 2, scaleX: fillScale }}
        />
        {/* marcas */}
        <span className="absolute top-[calc(50%+11px)] h-[6px]" style={{ left: KNOB / 2, right: KNOB / 2 }}>
          {Array.from({ length: TICKS }, (_, k) => (
            <span key={k} className="absolute top-0 h-full w-px bg-ink/15" style={{ left: `${(k / (TICKS - 1)) * 100}%` }} />
          ))}
          <motion.span className="absolute inset-0" style={{ clipPath: clip }}>
            {Array.from({ length: TICKS }, (_, k) => (
              <span key={k} className="absolute top-0 h-full w-px bg-ink" style={{ left: `${(k / (TICKS - 1)) * 100}%` }} />
            ))}
          </motion.span>
        </span>
        {/* puxador: o miolo escurece junto com a lente */}
        <motion.span
          className="absolute top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-ink bg-paper shadow-[0_8px_22px_-10px_rgba(11,11,12,0.55)] transition-[box-shadow,scale] duration-300 ease-[var(--ease-expo)] group-hover:shadow-[0_0_0_7px_rgba(11,11,12,0.08),0_8px_22px_-10px_rgba(11,11,12,0.55)] group-focus-visible:shadow-[0_0_0_4px_var(--color-signal)] group-active:scale-110"
          style={{ left: knobLeft, width: KNOB, height: KNOB }}
        >
          <motion.span className="block h-[14px] w-[14px] rounded-full bg-ink" style={{ scale: fillScale, opacity: dotOpacity }} />
        </motion.span>
      </div>

      {/* Atalhos */}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onGo(0)}
          aria-pressed={clear}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-full border text-[13px] font-[560] transition-colors duration-300",
            clear ? "border-ink bg-ink text-paper" : "border-ink/15 text-ink hover:border-ink",
          )}
        >
          <IconShade size={15} /> Sem sol
        </button>
        <button
          type="button"
          onClick={() => onGo(1)}
          aria-pressed={dark}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-full border text-[13px] font-[560] transition-colors duration-300",
            dark ? "border-ink bg-ink text-paper" : "border-ink/15 text-ink hover:border-ink",
          )}
        >
          <IconSun size={15} /> Sob o sol
        </button>
      </div>

      {failed > 0 && total > 0 && Math.round(loading * total) + failed >= total && (
        <AvisoDeFalha
          variante="linha"
          className="mt-4"
          mensagem={
            failed >= total
              ? "Os quadros do teste não carregaram. Confira a conexão e tente de novo."
              : "Parte dos quadros não carregou: a lente pode mudar aos saltos."
          }
          onTentar={onRetry}
        />
      )}

      <p className="mt-4 text-[12px] leading-snug text-steel">
        Quadros reais do filme da coleção.
        <span className="hidden [@media(pointer:fine)]:inline"> Também funciona com as setas do teclado.</span>
      </p>
    </div>
  );
}
