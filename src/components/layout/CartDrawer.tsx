"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IconBag, IconClose, IconGlasses, IconMinus, IconPlus, IconTrash } from "@/components/icons/Icons";
import { ButtonLink } from "@/components/ui/Button";
import { useFocusTrap, useLockBody } from "@/hooks/useOverlay";
import { useCart, cartCount, cartSubtotal, cartHasUnpriced, cartHasDemo, MAX_QTY } from "@/store/cart";
import { useUI } from "@/store/ui";
import { formatPrice } from "@/lib/format";

const ease = [0.16, 1, 0.3, 1] as const;

export function CartDrawer() {
  const open = useUI((s) => s.cartOpen);
  const setCart = useUI((s) => s.setCart);
  const lines = useCart((s) => s.lines);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setCart(false), [setCart]);
  useLockBody(open);
  useFocusTrap(ref, open, close);

  const count = cartCount(lines);
  const subtotal = cartSubtotal(lines);
  const unpriced = cartHasUnpriced(lines);
  const demo = cartHasDemo(lines);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-labelledby="cart-title">
          <motion.button
            type="button"
            tabIndex={-1}
            aria-label="Fechar sacola"
            className="absolute inset-0 bg-ink/40 backdrop-blur-[3px]"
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
              <motion.div
                className="flex flex-1 flex-col items-center justify-center px-8 text-center"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.7, ease }}
              >
                <span className="grid h-16 w-16 place-items-center rounded-full bg-mist"><IconBag size={26} /></span>
                <p className="stretch-semi mt-6 text-[22px] font-[560] tracking-[-0.02em]">Sua sacola está vazia</p>
                <p className="mt-2 max-w-[28ch] text-[14px] text-graphite">Explore as armações e adicione as que combinam com você.</p>
                <ButtonLink href="/armacoes" className="mt-8" onClick={close}>Explorar armações</ButtonLink>
              </motion.div>
            ) : (
              <>
                <ul className="flex-1 overflow-y-auto px-5 md:px-7">
                  <AnimatePresence initial={false}>
                    {lines.map((l, i) => (
                      <motion.li
                        key={l.key}
                        layout
                        initial={{ opacity: 0, x: 40 }}
                        animate={{ opacity: 1, x: 0, transition: { delay: 0.1 + i * 0.05, duration: 0.6, ease } }}
                        exit={{ opacity: 0, x: 60, height: 0, transition: { duration: 0.4, ease } }}
                        className="flex gap-4 border-b border-ink/[0.08] py-5"
                      >
                        <Link href={`/produto/${l.slug}`} onClick={close} className="relative block h-[112px] w-[90px] shrink-0 overflow-hidden bg-mist">
                          {l.image ? (
                            <Image src={l.image} alt="" fill sizes="90px" className="object-cover" />
                          ) : (
                            <span className="grid h-full w-full place-items-center text-silver"><IconGlasses size={34} /></span>
                          )}
                        </Link>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="label text-steel">{l.brand}</p>
                              <Link href={`/produto/${l.slug}`} onClick={close} className="mt-1.5 block truncate text-[15px] font-[560] hover:text-signal">
                                {l.name}
                              </Link>
                              {l.colorName && (
                                <p className="mt-1 flex items-center gap-1.5 text-[12px] text-graphite">
                                  {l.colorHex && <span className="h-2.5 w-2.5 rounded-full ring-1 ring-ink/15" style={{ background: l.colorHex }} />}
                                  {l.colorName}
                                </p>
                              )}
                              {l.demo && <span className="label mt-2 inline-block rounded-full bg-mist px-2 py-1 text-graphite">Demonstração</span>}
                            </div>
                            <button type="button" onClick={() => remove(l.key)} aria-label={`Remover ${l.name}`} className="-mr-1 -mt-1 grid h-9 w-9 place-items-center text-steel hover:text-signal">
                              <IconTrash size={17} />
                            </button>
                          </div>
                          <div className="mt-auto flex items-center justify-between pt-3">
                            <div className="flex h-9 items-center rounded-full border border-ink/12">
                              <button type="button" onClick={() => setQty(l.key, l.qty - 1)} aria-label="Diminuir quantidade" className="grid h-9 w-9 place-items-center hover:text-signal">
                                <IconMinus size={14} />
                              </button>
                              <span className="tabular w-6 text-center text-[13px]" aria-live="polite" aria-label={`Quantidade: ${l.qty}`}>{l.qty}</span>
                              <button
                                type="button"
                                onClick={() => setQty(l.key, l.qty + 1)}
                                disabled={l.qty >= (l.maxQty ?? MAX_QTY)}
                                aria-label="Aumentar quantidade"
                                className="grid h-9 w-9 place-items-center hover:text-signal disabled:opacity-30"
                              >
                                <IconPlus size={14} />
                              </button>
                            </div>
                            <p className="tabular text-[14px] font-[560]">
                              {l.unitPrice == null ? "—" : formatPrice(l.unitPrice * l.qty)}
                            </p>
                          </div>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
                <footer className="shrink-0 border-t border-ink/[0.08] bg-paper px-5 pb-6 pt-5 md:px-7">
                  <dl className="space-y-2 text-[14px]">
                    <div className="flex justify-between">
                      <dt className="text-graphite">Subtotal</dt>
                      <dd className="tabular font-[600]">{unpriced && subtotal === 0 ? "A definir" : formatPrice(subtotal)}</dd>
                    </div>
                    <div className="flex justify-between text-[13px]">
                      <dt className="text-graphite">Entrega</dt>
                      <dd className="text-steel">Calculada no checkout</dd>
                    </div>
                  </dl>
                  {(unpriced || demo) && (
                    <p className="mt-3 rounded-sm bg-mist px-3 py-2 text-[12px] text-graphite">
                      {demo ? "Itens de demonstração não têm preço e não podem ser comprados." : "Há itens sem preço definido."}
                    </p>
                  )}
                  <ButtonLink href="/checkout" onClick={close} className="mt-5 w-full" size="lg">
                    Finalizar compra
                  </ButtonLink>
                  <button type="button" onClick={close} className="link-line mx-auto mt-4 block text-[13px] font-[560]">
                    Continuar comprando
                  </button>
                </footer>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
