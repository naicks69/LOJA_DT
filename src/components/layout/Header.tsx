"use client";

import { Foto as Image } from "@/components/media/Foto";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { Logo } from "@/components/brand/Logo";
import { IconBag, IconHeart, IconMenu, IconSearch, IconUser, IconArrowUpRight } from "@/components/icons/Icons";
import { brands } from "@/data/brands";
import { catalogoDaCategoria } from "@/data/categories";
import { useCart, cartCount } from "@/store/cart";
import { useFavorites } from "@/store/favorites";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";
import { mainNav } from "./nav";

const ease = [0.16, 1, 0.3, 1] as const;

function CountBadge({ n, bumpKey }: { n: number; bumpKey?: number }) {
  return (
    <AnimatePresence>
      {n > 0 && (
        <motion.span
          key={bumpKey}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: "spring", stiffness: 600, damping: 18 }}
          className="tabular absolute -right-1 -top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-signal px-1 text-[10px] font-[640] leading-none text-paper"
        >
          {n > 99 ? "99+" : n}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export function Header() {
  const pathname = usePathname();
  const overHero = pathname === "/";
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mega, setMega] = useState(false);
  const [preview, setPreview] = useState(brands[0].slug);
  const megaTimer = useRef<number | undefined>(undefined);

  const hydrated = useUI((s) => s.hydrated);
  const setCart = useUI((s) => s.setCart);
  const setSearch = useUI((s) => s.setSearch);
  const setMenu = useUI((s) => s.setMenu);
  const bump = useUI((s) => s.cartBump);
  const count = useCart((s) => cartCount(s.lines));
  const favs = useFavorites((s) => s.slugs.length);

  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setScrolled(y > 24);
    if (mega) return;
    setHidden(y > 320 && y > prev + 2 ? true : y < prev - 4 ? false : hidden);
  });

  useEffect(() => {
    setMega(false);
  }, [pathname]);

  const solid = !overHero || scrolled || mega;
  const openMega = () => {
    window.clearTimeout(megaTimer.current);
    setMega(true);
  };
  const closeMega = () => {
    megaTimer.current = window.setTimeout(() => setMega(false), 120);
  };
  const active = brands.find((b) => b.slug === preview) ?? brands[0];

  return (
    <motion.header
      initial={false}
      animate={{ y: hidden ? "-100%" : "0%" }}
      transition={{ duration: 0.5, ease }}
      className="fixed inset-x-0 top-0 z-50"
      onMouseLeave={closeMega}
      onKeyDown={(e) => e.key === "Escape" && setMega(false)}
    >
      {/* Fundo de vidro fosco só a partir do tablet. No celular, o desfoque sobre a página (e o filme)
          rolando por baixo pesa na placa de vídeo e engasga a rolagem: lá o fundo é um branco quase
          opaco, de aparência quase igual (docs/PERFORMANCE.md). */}
      <div
        className={cn(
          "transition-[background-color,border-color] duration-500",
          solid
            ? "border-b border-ink/[0.07] bg-paper/95 md:bg-paper/85 md:backdrop-blur-xl"
            : "border-b border-transparent bg-transparent",
        )}
      >
        <div className="container-dt grid h-16 grid-cols-[1fr_auto_1fr] items-center md:h-[72px]">
          {/* Esquerda: navegação (desktop) / menu (mobile) */}
          <div className="flex items-center">
            <button
              type="button"
              className="-ml-2 grid h-11 w-11 place-items-center lg:hidden"
              aria-label="Abrir menu"
              onClick={() => setMenu(true)}
            >
              <IconMenu size={22} />
            </button>
            <nav aria-label="Principal" className="hidden lg:block">
              <ul className="flex items-center gap-3.5 xl:gap-6">
                {mainNav.filter((item) => !("mobileOnly" in item && item.mobileOnly)).map((item) => {
                  const current = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                  const isMega = "mega" in item && item.mega;
                  return (
                    <li key={item.href} onMouseEnter={isMega ? openMega : () => setMega(false)}>
                      <Link
                        href={item.href}
                        aria-current={current ? "page" : undefined}
                        aria-expanded={isMega ? mega : undefined}
                        onFocus={isMega ? openMega : undefined}
                        className="group relative whitespace-nowrap py-2 text-[12.5px] font-[500] tracking-[0.01em] xl:text-[13px]"
                      >
                        {item.label}
                        {/* Sublinhado que cresce da esquerda: escala (transform), sem recalcular o layout */}
                        <span
                          className={cn(
                            "absolute -bottom-0.5 left-0 h-[1.5px] w-full origin-left bg-signal transition-transform duration-500 ease-[var(--ease-expo)]",
                            current ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100",
                          )}
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          {/* Centro: logo */}
          <Link href="/" aria-label="DT Log — página inicial" className="justify-self-center px-2 text-[15px] md:text-[17px]">
            <Logo decorative />
          </Link>

          {/* Direita: utilidades */}
          <div className="flex items-center justify-end gap-0.5 md:gap-1.5">
            <button type="button" aria-label="Buscar" onClick={() => setSearch(true)} className="grid h-11 w-11 place-items-center transition-colors hover:text-signal">
              <IconSearch size={20} />
            </button>
            <Link href="/conta" aria-label="Conta do cliente" className="hidden h-11 w-11 place-items-center transition-colors hover:text-signal sm:grid">
              <IconUser size={20} />
            </Link>
            <Link href="/favoritos" aria-label={`Favoritos${hydrated && favs ? ` (${favs})` : ""}`} className="relative hidden h-11 w-11 place-items-center transition-colors hover:text-signal sm:grid">
              <IconHeart size={20} />
              <span className="absolute right-1.5 top-1.5"><CountBadge n={hydrated ? favs : 0} /></span>
            </Link>
            <button
              type="button"
              aria-label={`Abrir sacola${hydrated && count ? ` (${count} itens)` : ""}`}
              onClick={() => setCart(true)}
              className="relative -mr-2 grid h-11 w-11 place-items-center transition-colors hover:text-signal"
            >
              <motion.span key={bump} animate={bump ? { rotate: [0, -12, 10, -6, 0], y: [0, -3, 0] } : undefined} transition={{ duration: 0.6 }}>
                <IconBag size={20} />
              </motion.span>
              <span className="absolute right-1.5 top-1.5"><CountBadge n={hydrated ? count : 0} bumpKey={bump} /></span>
            </button>
          </div>
        </div>
      </div>

      {/* Mega menu de marcas */}
      <AnimatePresence>
        {mega && (
          <motion.div
            key="mega"
            initial={{ opacity: 0, clipPath: "inset(0 0 100% 0)" }}
            animate={{ opacity: 1, clipPath: "inset(0 0 0% 0)" }}
            exit={{ opacity: 0, clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.6, ease }}
            onMouseEnter={openMega}
            className="absolute inset-x-0 top-full hidden border-b border-ink/[0.07] bg-paper lg:block"
          >
            <div className="container-dt grid grid-cols-12 gap-10 py-10">
              <div className="col-span-3">
                <p className="label text-steel">Nossas marcas</p>
                <p className="stretch-semi mt-4 text-[28px] font-[560] leading-[1.05] tracking-[-0.02em]">
                  17 marcas.
                  <br />
                  <span className="destaque">Uma assinatura.</span>
                </p>
                <Link href="/marcas" className="link-line mt-8 inline-flex items-center gap-2 text-[13px] font-[560]">
                  Ver todas as marcas <IconArrowUpRight size={14} />
                </Link>
              </div>
              <ul className="col-span-6 grid grid-cols-2 gap-x-10 gap-y-0.5">
                {brands.map((b) => (
                  <li key={b.slug}>
                    <Link
                      href={catalogoDaCategoria(b.slug)}
                      onMouseEnter={() => setPreview(b.slug)}
                      onFocus={() => setPreview(b.slug)}
                      className={cn(
                        "group flex items-center justify-between border-b border-ink/[0.06] py-2 text-[13px] transition-colors",
                        preview === b.slug ? "text-ink" : "text-graphite hover:text-ink",
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <span className={cn("h-1.5 w-1.5 rounded-full transition-colors", preview === b.slug ? "bg-signal" : "bg-transparent")} />
                        {b.name}
                      </span>
                      <span className="tabular text-[11px] text-steel">{String(b.order).padStart(2, "0")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="col-span-3">
                <div className="relative aspect-[4/5] overflow-hidden bg-mist">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.div
                      key={active.slug}
                      className="absolute inset-0"
                      initial={{ opacity: 0, scale: 1.08 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.6, ease }}
                    >
                      <Image src={active.tile} alt={active.tileAlt} fill sizes="280px" className="object-cover" />
                    </motion.div>
                  </AnimatePresence>
                  <span className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-paper px-4 py-2 text-[12px] font-[560]">
                    {active.name}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
