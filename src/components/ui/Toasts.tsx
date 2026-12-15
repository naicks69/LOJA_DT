"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useUI } from "@/store/ui";
import { IconAlert, IconCheck } from "@/components/icons/Icons";

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismiss);
  const setCart = useUI((s) => s.setCart);
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-[90] flex flex-col items-center gap-2 px-4">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto flex items-center gap-4 rounded-full bg-ink py-2.5 pl-3 pr-2 text-[13px] text-paper shadow-[0_12px_40px_-12px_rgba(0,0,0,0.5)]"
          >
            {t.tone === "erro" ? (
              <span className="grid h-6 w-6 place-items-center rounded-full bg-paper text-signal"><IconAlert size={14} /></span>
            ) : (
              <span className="grid h-6 w-6 place-items-center rounded-full bg-signal"><IconCheck size={14} /></span>
            )}
            <span>{t.message}</span>
            {t.action &&
              (t.action.href ? (
                <Link href={t.action.href} onClick={() => dismiss(t.id)} className="rounded-full bg-paper/10 px-3 py-1.5 font-[560] hover:bg-paper hover:text-ink">
                  {t.action.label}
                </Link>
              ) : (
                <button type="button" onClick={() => { dismiss(t.id); setCart(true); }} className="rounded-full bg-paper/10 px-3 py-1.5 font-[560] hover:bg-paper hover:text-ink">
                  {t.action.label}
                </button>
              ))}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
