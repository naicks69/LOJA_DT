"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { IconArrowUp } from "@/components/icons/Icons";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";

/**
 * Páginas com "puxar para atualizar": catálogo e conteúdo que muda (marcas, lançamentos, novidades,
 * coleção). Ficam de fora a página inicial (filme no topo), produto, sacola, checkout, conta e
 * favoritos — nelas uma atualização acidental poderia mexer em escolhas ou em dados comerciais.
 */
const ENABLED = [/^\/armacoes$/, /^\/marcas(\/[^/]+)?$/, /^\/lancamentos$/, /^\/novidades(\/[^/]+)?$/, /^\/colecao-fotossensivel$/];

/** Arraste (px, depois da resistência) que dispara a atualização. */
const THRESHOLD = 64;
/** Onde o indicador fica parado enquanto atualiza. */
const HOLD = 52;
const MAX = 96;
/** Tempo mínimo do indicador na tela, para a atualização não "piscar". */
const MIN_VISIBLE_MS = 650;

/** Resistência: o indicador anda mais devagar que o dedo e quase para depois do ponto de disparo. */
function resist(dy: number) {
  const d = dy * 0.5;
  return d <= THRESHOLD ? d : Math.min(MAX, THRESHOLD + (d - THRESHOLD) * 0.3);
}

type Phase = "idle" | "pulling" | "ready" | "refreshing";

/**
 * Puxar para atualizar (só toque). Começa apenas com a página no topo e com o gesto claramente para
 * baixo; gesto lateral (trilhos de marcas, teste da lente) e rolagem normal não são afetados.
 * Atualiza com `router.refresh()`: busca de novo os dados do servidor sem recarregar a aplicação —
 * sacola, favoritos, filtros da URL, posição e o que foi digitado continuam como estavam.
 * Enquanto está ativo, desliga só nesta página o "puxar" nativo do Chrome (overscroll-behavior),
 * para não recarregar a página inteira.
 */
export function PullToRefresh() {
  const pathname = usePathname();
  const enabled = ENABLED.some((r) => r.test(pathname));
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("");
  const phaseRef = useRef<Phase>("idle");
  const startedAt = useRef(0);
  const reduce = usePrefersReducedMotion();

  const pull = useMotionValue(0);
  const y = useTransform(pull, (v) => v - 44);
  const opacity = useTransform(pull, [0, 24, THRESHOLD], [0, 0.6, 1]);
  const rotate = useTransform(pull, [0, THRESHOLD], [180, 360]);

  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    const previous = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = "contain";

    let startX = 0;
    let startY = 0;
    let tracking = false;
    let decided = false;
    let active = false;

    const blocked = () => {
      const ui = useUI.getState();
      return (
        phaseRef.current === "refreshing" ||
        ui.cartOpen ||
        ui.menuOpen ||
        ui.searchOpen ||
        // Painel inferior, menu ou qualquer janela que trava a rolagem do fundo.
        document.body.style.overflow === "hidden"
      );
    };

    const reset = () => {
      active = false;
      tracking = false;
      if (phaseRef.current !== "refreshing") {
        go("idle");
        animate(pull, 0, { type: "spring", stiffness: 420, damping: 38 });
      }
    };

    const onStart = (e: TouchEvent) => {
      tracking = false;
      if (e.touches.length !== 1 || window.scrollY > 0 || blocked()) return;
      const target = e.target as Element | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [data-no-pull]')) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
      decided = false;
      active = false;
    };

    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (!decided) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        decided = true;
        // Só gesto vertical para baixo, com a página no topo; o resto é rolagem normal.
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy) || window.scrollY > 0) {
          tracking = false;
          return;
        }
        active = true;
      }
      if (!active) return;
      if (e.cancelable) e.preventDefault();
      const d = resist(Math.max(0, dy));
      pull.set(d);
      const next: Phase = d >= THRESHOLD ? "ready" : "pulling";
      if (phaseRef.current !== next) go(next);
    };

    const onEnd = () => {
      if (!active) {
        tracking = false;
        return;
      }
      active = false;
      tracking = false;
      if (pull.get() >= THRESHOLD && navigator.onLine === false) {
        // Sem internet: não finge que atualizou. Avisa e devolve o indicador.
        setMessage("Sem conexão: o conteúdo não foi atualizado");
        useUI.getState().toast({ message: "Sem conexão. O conteúdo não foi atualizado.", tone: "erro" });
        reset();
      } else if (pull.get() >= THRESHOLD) {
        go("refreshing");
        startedAt.current = performance.now();
        setMessage("Atualizando…");
        animate(pull, HOLD, { type: "spring", stiffness: 420, damping: 38 });
        startTransition(() => router.refresh());
      } else {
        reset();
      }
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", reset);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", reset);
      root.style.overscrollBehaviorY = previous;
    };
  }, [enabled, pull, router]);

  // Termina quando os dados chegam (e depois do tempo mínimo na tela).
  useEffect(() => {
    if (phase !== "refreshing" || pending) return;
    const wait = Math.max(0, MIN_VISIBLE_MS - (performance.now() - startedAt.current));
    const t = window.setTimeout(() => {
      setMessage("Conteúdo atualizado");
      go("idle");
      animate(pull, 0, { type: "spring", stiffness: 380, damping: 36 });
    }, wait);
    return () => window.clearTimeout(t);
  }, [phase, pending, pull]);

  // Trocou de página no meio do gesto: some sem animar.
  useEffect(() => {
    pull.set(0);
    go("idle");
  }, [pathname, pull]);

  if (!enabled) return null;

  return (
    <>
      <motion.div
        aria-hidden="true"
        style={{ y, opacity }}
        className="pointer-events-none fixed left-1/2 top-[calc(4rem+env(safe-area-inset-top))] z-40 -ml-5 grid h-10 w-10 place-items-center rounded-full border border-ink/10 bg-paper text-ink shadow-[0_10px_30px_-12px_rgba(11,11,12,0.35)] md:top-[calc(4.5rem+env(safe-area-inset-top))]"
      >
        {phase === "refreshing" ? (
          reduce ? (
            <span className="h-2 w-2 rounded-full bg-signal" />
          ) : (
            <svg viewBox="0 0 24 24" width="20" height="20" className="animate-spin" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.15" strokeWidth="2" />
              <path d="M21 12a9 9 0 0 0-9-9" stroke="var(--color-signal)" strokeWidth="2" strokeLinecap="round" />
            </svg>
          )
        ) : (
          <motion.span style={reduce ? { rotate: phase === "ready" ? 0 : 180 } : { rotate }} className={cn("grid place-items-center", phase === "ready" && "text-signal")}>
            <IconArrowUp size={18} />
          </motion.span>
        )}
      </motion.div>
      <p role="status" aria-live="polite" className="sr-only">
        {message}
      </p>
    </>
  );
}
