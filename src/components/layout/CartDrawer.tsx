"use client";

import { useCallback, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IconClose } from "@/components/icons/Icons";
import { CartEmpty, CartLines, CartSummary } from "@/components/cart/CartContents";
import { useFocusTrap, useLockBody } from "@/hooks/useOverlay";
import { useCart, cartCount } from "@/store/cart";
import { useUI } from "@/store/ui";

const ease = [0.16, 1, 0.3, 1] as const;

export function CartDrawer() {
  const open = useUI((s) => s.cartOpen);
  const setCart = useUI((s) => s.setCart);
  const lines = useCart((s) => s.lines);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setCart(false), [setCart]);
  useLockBody(open);
  useFocusTrap(ref, open, close);

  const count = cartCount(lines);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-labelledby="cart-title">
          <motion.button
            type="button"
            tabIndex={-1}
            aria-label="Fechar sacola"
            className="absolute inset-0 bg-ink/45"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            onClick={close}
          />
          <motion.aside
            ref={ref}
            className="absolute inset-y-0 right-0 flex w-full max-w-[460px] flex-col bg-paper"
            initial={{ x: "100%" }}
            animate={{ x: "0%" }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.65, ease }}
          >
            <header className="flex h-16 shrink-0 items-center justify-between border-b border-ink/[0.08] px-5 md:h-[72px] md:px-7">
              <h2 id="cart-title" className="stretch-semi text-[18px] font-[600] tracking-[-0.02em]">
                Sacola <span className="tabular text-steel">({count})</span>
              </h2>
              <button type="button" onClick={close} aria-label="Fechar sacola" className="-mr-2 grid h-11 w-11 place-items-center hover:text-signal">
                <IconClose size={22} />
              </button>
            </header>

            {lines.length === 0 ? (
              <CartEmpty onNavigate={close} className="flex-1" />
            ) : (
              <>
                <CartLines onNavigate={close} className="flex-1 overflow-y-auto px-5 md:px-7" />
                <footer className="shrink-0 border-t border-ink/[0.08] bg-paper px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 md:px-7">
                  <CartSummary onNavigate={close} onContinue={close} />
                </footer>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
