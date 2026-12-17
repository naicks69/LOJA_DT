"use client";

import { Foto as Image } from "@/components/media/Foto";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Logo } from "@/components/brand/Logo";
import { IconChevronDown, IconClose, IconHeart, IconUser } from "@/components/icons/Icons";
import { brands } from "@/data/brands";
import { catalogoDaCategoria } from "@/data/categories";
import { useFocusTrap, useLockBody } from "@/hooks/useOverlay";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";
import { mainNav } from "./nav";

const ease = [0.16, 1, 0.3, 1] as const;

export function MobileMenu() {
  const open = useUI((s) => s.menuOpen);
  const setMenu = useUI((s) => s.setMenu);
  const [brandsOpen, setBrandsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setMenu(false), [setMenu]);
  useLockBody(open);
  useFocusTrap(ref, open, close);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          key="menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-paper lg:hidden"
          initial={{ clipPath: "inset(0 0 100% 0)" }}
          animate={{ clipPath: "inset(0 0 0% 0)" }}
          exit={{ clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: 0.7, ease }}
        >
          <div className="container-dt flex h-16 shrink-0 items-center justify-between">
            <Link href="/" onClick={close} className="text-[15px]" aria-label="DT Log — página inicial">
              <Logo decorative />
            </Link>
            <button type="button" aria-label="Fechar menu" onClick={close} className="-mr-2 grid h-11 w-11 place-items-center">
              <IconClose size={22} />
            </button>
          </div>

          <nav aria-label="Menu principal" className="container-dt mt-6 flex-1">
            <ul>
              {mainNav.map((item, i) => {
                const isMega = "mega" in item && item.mega;
                return (
                  <motion.li
                    key={item.href}
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, ease, delay: 0.15 + i * 0.05 }}
                    className="border-b border-ink/[0.08]"
                  >
                    <div className="flex items-center justify-between">
                      <Link href={item.href} onClick={close} className="stretch-semi block py-4 text-[30px] font-[560] tracking-[-0.03em]">
                        {item.label}
                      </Link>
                      {isMega && (
                        <button
                          type="button"
                          aria-expanded={brandsOpen}
                          aria-label="Mostrar marcas"
                          onClick={() => setBrandsOpen((v) => !v)}
                          className="grid h-11 w-11 place-items-center"
                        >
                          <IconChevronDown size={20} className={cn("transition-transform duration-500", brandsOpen && "rotate-180")} />
                        </button>
                      )}
                    </div>
                    {isMega && (
                      <AnimatePresence initial={false}>
                        {brandsOpen && (
                          <motion.ul
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.5, ease }}
                            className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto overflow-y-hidden px-5 pb-5"
                          >
                            {brands.map((b) => (
                              <li key={b.slug} className="shrink-0">
                                <Link href={catalogoDaCategoria(b.slug)} onClick={close} className="block w-[104px]">
                                  <span className="relative block aspect-[4/5] overflow-hidden bg-mist">
                                    <Image src={b.tile} alt="" fill sizes="104px" className="object-cover" />
                                  </span>
                                  <span className="mt-1.5 block truncate text-[11px] font-[560]">{b.name}</span>
                                </Link>
                              </li>
                            ))}
                          </motion.ul>
                        )}
                      </AnimatePresence>
                    )}
                  </motion.li>
                );
              })}
            </ul>
          </nav>

          <motion.div
            className="container-dt grid shrink-0 grid-cols-2 gap-3 py-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5, duration: 0.6 }}
          >
            <Link href="/conta" onClick={close} className="flex h-12 items-center justify-center gap-2 rounded-full border border-ink/15 text-[14px] font-[560]">
              <IconUser size={18} /> Conta
            </Link>
            <Link href="/favoritos" onClick={close} className="flex h-12 items-center justify-center gap-2 rounded-full border border-ink/15 text-[14px] font-[560]">
              <IconHeart size={18} /> Favoritos
            </Link>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
