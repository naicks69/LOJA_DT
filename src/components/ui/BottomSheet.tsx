"use client";

import { useId, useRef, useSyncExternalStore, type ReactNode, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls, type PanInfo } from "motion/react";
import { IconClose } from "@/components/icons/Icons";
import { useFocusTrap, useLockBody } from "@/hooks/useOverlay";
import { cn } from "@/lib/cn";

const noop = () => () => {};
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

/** Distância (px) ou velocidade (px/s) de arraste para baixo que fecham o painel. */
const CLOSE_OFFSET = 110;
const CLOSE_VELOCITY = 600;

/**
 * Painel inferior (bottom sheet) do site: sobe da base da tela no celular e flutua centralizado na base
 * em telas maiores. Usado em filtros, ordenação, escolha de opções, detalhes e ações rápidas.
 *
 * - Acessível: `role="dialog"`, `aria-modal`, título ligado por `aria-labelledby`, foco preso dentro,
 *   Esc fecha e o foco volta para quem abriu.
 * - Fecha por gesto: arrastar a alça ou o título para baixo (o conteúdo continua rolando normalmente,
 *   sem disputar o gesto com a rolagem).
 * - Animação de abrir e fechar em mola; com "reduzir movimento" ligado, o painel aparece e some sem
 *   deslizar (MotionConfig reducedMotion="user" nos providers).
 */
export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  headerExtra,
  className,
  bodyClassName,
  closeLabel = "Fechar",
  mobileOnly = false,
  focusClose = true,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Linha de apoio abaixo do título (vira `aria-describedby`). */
  description?: ReactNode;
  children: ReactNode;
  /** Barra fixa no pé do painel (botões de ação). */
  footer?: ReactNode;
  /** Conteúdo extra ao lado do título (ex.: contador). */
  headerExtra?: ReactNode;
  className?: string;
  bodyClassName?: string;
  closeLabel?: string;
  /** Só existe abaixo de 1024 px (ex.: filtros, que no desktop ficam na lateral). */
  mobileOnly?: boolean;
  /** Foco inicial no botão fechar (padrão). Use `false` quando o conteúdo marca o próprio `data-autofocus`. */
  focusClose?: boolean;
}) {
  const mounted = useMounted();
  const id = useId();
  const titleId = `${id}-titulo`;
  const descId = `${id}-descricao`;
  const panel = useRef<HTMLDivElement>(null);
  const drag = useDragControls();
  useLockBody(open);
  useFocusTrap(panel, open, onClose);

  const startDrag = (e: ReactPointerEvent) => {
    // Só o arraste por toque ou caneta; no mouse a alça continua clicável sem "puxar" a janela.
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.start(e);
  };
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > CLOSE_OFFSET || info.velocity.y > CLOSE_VELOCITY) onClose();
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div key="sheet" className={cn("fixed inset-0 z-[75] flex items-end justify-center", mobileOnly && "lg:hidden")}>
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 bg-ink/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descId : undefined}
            data-bottom-sheet=""
            className={cn(
              "relative flex max-h-[88svh] w-full flex-col rounded-t-[24px] bg-paper shadow-[0_-24px_60px_-30px_rgba(11,11,12,0.45)]",
              "md:mb-6 md:max-h-[min(80svh,46rem)] md:w-[min(34rem,calc(100vw-3rem))] md:rounded-[24px]",
              className,
            )}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%", transition: { type: "spring", stiffness: 420, damping: 42 } }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
            drag="y"
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.9 }}
            dragMomentum={false}
            onDragEnd={onDragEnd}
          >
            {/* Alça + título: área de arraste (touch-action: none só aqui, para não travar a rolagem do conteúdo). */}
            <div onPointerDown={startDrag} className="shrink-0 cursor-grab touch-none select-none active:cursor-grabbing">
              <div className="flex justify-center pb-1 pt-2.5" aria-hidden="true">
                <span className="h-1 w-10 rounded-full bg-ink/15" />
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-ink/10 px-5 pb-3.5 pt-1.5">
                <div className="min-w-0">
                  <h2 id={titleId} className="flex items-center gap-2 text-[16px] font-[600] leading-tight">
                    {title}
                    {headerExtra}
                  </h2>
                  {description && (
                    <p id={descId} className="mt-1 text-[12.5px] leading-snug text-steel">
                      {description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  data-autofocus={focusClose || undefined}
                  onClick={onClose}
                  onPointerDown={(e) => e.stopPropagation()}
                  aria-label={closeLabel}
                  className="-mr-1 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mist transition-colors hover:bg-ink hover:text-paper"
                >
                  <IconClose size={18} />
                </button>
              </div>
            </div>

            <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-5", !footer && "pb-[max(1.25rem,env(safe-area-inset-bottom))]", bodyClassName)}>
              {children}
            </div>

            {footer && (
              <div className="flex shrink-0 gap-3 border-t border-ink/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
