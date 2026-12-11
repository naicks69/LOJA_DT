"use client";

import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { IconArrowUp } from "@/components/icons/Icons";
import { useUI } from "@/store/ui";

const ease = [0.16, 1, 0.3, 1] as const;

/** Começa devagar, acelera no meio e chega devagar: sem salto na saída nem na chegada. */
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Mais longe, mais tempo — mas dentro de um limite, para não ficar lento em páginas longas. */
const durationFor = (distance: number) => Math.min(1400, Math.max(600, 450 + distance * 0.12));

/**
 * Botão "voltar ao topo", no canto inferior direito de todas as páginas.
 * Aparece depois de descer um pouco; o anel vermelho mostra quanto da página já foi rolado.
 *
 * A subida é animada quadro a quadro (requestAnimationFrame) com curva suave, em vez do
 * scroll "smooth" do navegador, que em páginas longas costuma saltar. Se a pessoa rolar,
 * tocar ou usar o teclado no meio do caminho, a animação para na hora — nunca "briga" com ela.
 * Com movimento reduzido ligado no aparelho, a volta é direta.
 */
export function BackToTop() {
  const reduce = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  const [visible, setVisible] = useState(false);
  const frame = useRef<number | null>(null);
  const overlayOpen = useUI((s) => s.menuOpen || s.cartOpen || s.searchOpen);

  useMotionValueEvent(scrollY, "change", (y) => setVisible(y > 560));

  const stop = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);

  // Qualquer gesto da pessoa interrompe a subida
  useEffect(() => {
    const opts = { passive: true } as const;
    window.addEventListener("wheel", stop, opts);
    window.addEventListener("touchstart", stop, opts);
    window.addEventListener("keydown", stop);
    return () => {
      stop();
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [stop]);

  const focusTop = () => {
    // O foco vai para o conteúdo, sem rolar de novo (o botão some ao chegar no topo)
    const main = document.getElementById("conteudo");
    if (!main) return;
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    main.focus({ preventScroll: true });
  };

  const goTop = () => {
    stop();
    const from = window.scrollY;
    if (from <= 0) return;
    if (reduce) {
      window.scrollTo({ top: 0, behavior: "instant" });
      focusTop();
      return;
    }
    const duration = durationFor(from);
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      window.scrollTo({ top: Math.round(from * (1 - easeInOutCubic(t))), behavior: "instant" });
      if (t < 1) frame.current = requestAnimationFrame(step);
      else {
        frame.current = null;
        focusTop();
      }
    };
    frame.current = requestAnimationFrame(step);
  };

  return (
    <AnimatePresence>
      {visible && !overlayOpen && (
        <motion.button
          key="topo"
          type="button"
          onClick={goTop}
          aria-label="Voltar ao topo da página"
          title="Voltar ao topo"
          initial={{ opacity: 0, scale: 0.6, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.6, y: 16 }}
          transition={{ duration: 0.45, ease }}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          className="group fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-ink text-paper shadow-[0_12px_32px_-12px_rgba(11,11,12,0.55)] md:bottom-8 md:right-8"
        >
          {/* Anel de progresso da rolagem */}
          <svg aria-hidden="true" viewBox="0 0 56 56" className="absolute inset-0 -rotate-90">
            <circle cx="28" cy="28" r="25" fill="none" stroke="currentColor" strokeOpacity={0.16} strokeWidth={2} />
            <motion.circle
              cx="28"
              cy="28"
              r="25"
              fill="none"
              stroke="var(--color-signal)"
              strokeWidth={2}
              strokeLinecap="round"
              style={{ pathLength: scrollYProgress }}
            />
          </svg>
          <IconArrowUp
            size={20}
            className="relative transition-transform duration-300 ease-[var(--ease-expo)] group-hover:-translate-y-0.5"
          />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
