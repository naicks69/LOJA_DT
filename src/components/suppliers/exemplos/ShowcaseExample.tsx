"use client";

import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useState } from "react";
import { suppliers, type Supplier } from "@/data/suppliers";
import { IconPlus } from "@/components/icons/Icons";
import { SupplierActions, SupplierHelp, SupplierLogo, accessLabel, supplierFacts } from "@/components/suppliers/SupplierParts";
import { cn } from "@/lib/cn";

const ease = [0.16, 1, 0.3, 1] as const;

const filters = [
  { id: "todos", label: "Todos", test: () => true },
  { id: "plataforma", label: "Com plataforma", test: (s: Supplier) => Boolean(s.site) },
  { id: "catalogo", label: "Pelo catálogo", test: (s: Supplier) => !s.site },
] as const;
type FilterId = (typeof filters)[number]["id"];

/** Faixa de logos que corre sem parar (pausa com o mouse em cima). A lista vai duplicada para emendar. */
function Marquee({ items, reverse, onPick }: { items: Supplier[]; reverse?: boolean; onPick: (slug: string) => void }) {
  return (
    <div className="group relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
      <ul
        className={cn(
          "flex w-max animate-marquee gap-3 group-hover:[animation-play-state:paused] md:gap-4",
          reverse && "[animation-direction:reverse]",
        )}
      >
        {[0, 1].map((copy) =>
          items.map((s) => (
            <li key={`${copy}-${s.slug}`} aria-hidden={copy === 1 ? true : undefined}>
              <a
                href={`#fornecedor-${s.slug}`}
                tabIndex={copy === 1 ? -1 : undefined}
                onClick={() => onPick(s.slug)}
                className="grid h-24 w-48 place-items-center rounded-[18px] bg-paper px-6 transition-transform duration-500 ease-[var(--ease-expo)] hover:scale-[1.04] md:h-28 md:w-60"
              >
                <SupplierLogo s={s} scale={0.8} eager />
                <span className="sr-only">Ver {s.name}</span>
              </a>
            </li>
          )),
        )}
      </ul>
    </div>
  );
}

function Row({ s, open, onToggle }: { s: Supplier; open: boolean; onToggle: () => void }) {
  const panelId = `fornecedor-${s.slug}-detalhes`;
  const preview = s.grifes.length > 3 ? `${s.grifes.slice(0, 3).join(", ")} e mais ${s.grifes.length - 3}` : s.grifes.join(", ");
  return (
    <motion.li
      layout
      id={`fornecedor-${s.slug}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.2 } }}
      transition={{ duration: 0.5, ease }}
      className={cn("scroll-mt-28 rounded-[24px] transition-colors duration-300", open ? "bg-mist" : "hover:bg-mist/70")}
    >
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-4 p-3 text-left md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.2fr)_auto] md:gap-8 md:p-4"
        >
          <span className="grid h-16 w-28 place-items-center rounded-[14px] bg-paper px-3 shadow-[inset_0_0_0_1px_rgba(11,11,12,0.06)] md:h-20 md:w-40">
            <SupplierLogo s={s} scale={0.55} decorative />
          </span>
          <span className="min-w-0">
            <span className="block text-[19px] font-[600] tracking-[-0.02em] md:text-[24px]">{s.name}</span>
            <span className="block text-[13px] text-graphite">{accessLabel(s)}</span>
          </span>
          <span className="hidden text-[14px] text-graphite md:block">{preview}</span>
          <motion.span
            aria-hidden="true"
            className="grid h-10 w-10 place-items-center rounded-full border border-ink/15 bg-paper"
            animate={{ rotate: open ? 45 : 0 }}
            transition={{ duration: 0.4, ease }}
          >
            <IconPlus size={18} />
          </motion.span>
        </button>
      </h2>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            key="painel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.55, ease }}
            className="overflow-hidden"
          >
            <div className="grid gap-8 px-4 pb-6 pt-2 md:grid-cols-12 md:px-6 md:pb-8">
              <div className="md:col-span-5">
                {s.group && <p className="text-[13px] text-graphite">{s.group}</p>}
                <h3 className="mt-1 text-[12px] font-[600] text-graphite">Grifes</h3>
                <motion.ul
                  className="mt-2 flex flex-wrap gap-1.5"
                  initial="hidden"
                  animate="show"
                  transition={{ staggerChildren: 0.03, delayChildren: 0.15 }}
                >
                  {s.grifes.map((g) => (
                    <motion.li
                      key={g}
                      variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease } } }}
                      className="rounded-full border border-ink/10 bg-paper px-3 py-1 text-[13px] font-[560]"
                    >
                      {g}
                    </motion.li>
                  ))}
                </motion.ul>
              </div>
              <div className="md:col-span-7">
                <dl className="grid gap-4 text-[14px] leading-relaxed sm:grid-cols-3">
                  {supplierFacts(s).map((f) => (
                    <div key={f.label}>
                      <dt className="text-[12px] font-[600] text-graphite">{f.label}</dt>
                      <dd className="mt-0.5">{f.value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-6">
                  <SupplierActions s={s} layout="row" />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

/**
 * Modelo 3 — "Vitrine".
 * Painel preto com os logos correndo em duas faixas; abaixo, a lista com filtro
 * (todos / com plataforma / pelo catálogo) e cada fornecedor abrindo no lugar.
 */
export function ShowcaseExample() {
  const [filter, setFilter] = useState<FilterId>("todos");
  const [open, setOpen] = useState<string | null>(suppliers[0].slug);
  const test = filters.find((f) => f.id === filter)!.test;
  const visible = suppliers.filter(test);

  const pick = (slug: string) => {
    setFilter("todos");
    setOpen(slug);
  };

  return (
    <>
      <div className="container-dt pt-20 md:pt-24">
        <section
          aria-labelledby="vitrine-titulo"
          className="overflow-hidden rounded-[28px] bg-ink pb-8 pt-8 text-paper md:rounded-[36px] md:pb-12 md:pt-12"
        >
          <div className="px-6 md:px-12">
            <nav aria-label="Trilha de navegação">
              <ol className="flex items-center gap-2 text-[12px] text-steel">
                <li>
                  <Link href="/" className="link-line hover:text-paper">
                    Início
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="text-silver">
                  Fornecedores
                </li>
              </ol>
            </nav>
            <div className="mt-8 grid gap-6 md:grid-cols-12 md:items-end">
              <motion.h1
                id="vitrine-titulo"
                className="stretch-semi text-[clamp(2.4rem,6.4vw,5.6rem)] font-[600] leading-[0.92] tracking-[-0.05em] md:col-span-7"
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, ease }}
              >
                Fornecedores homologados
              </motion.h1>
              <motion.p
                className="max-w-[44ch] text-[15px] leading-relaxed text-silver md:col-span-5 md:text-[16px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1, delay: 0.3 }}
              >
                Além das 17 marcas da DT Log, sua loja pode pedir as grifes de {suppliers.length} fornecedores. Toque num
                logo para ver as condições.
              </motion.p>
            </div>
          </div>

          <motion.div
            className="mt-10 space-y-3 md:mt-14 md:space-y-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.2, delay: 0.5 }}
          >
            <Marquee items={suppliers} onPick={pick} />
            <Marquee items={[...suppliers].reverse()} reverse onPick={pick} />
          </motion.div>
        </section>
      </div>

      <section aria-label="Lista de fornecedores" className="container-dt pb-28 pt-12 md:pb-32 md:pt-16">
        {/* Filtro com marcador deslizante */}
        <LayoutGroup id="filtro-fornecedores">
          <div role="group" aria-label="Filtrar fornecedores" className="inline-flex rounded-full bg-mist p-1">
            {filters.map((f) => {
              const on = f.id === filter;
              const n = suppliers.filter(f.test).length;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "relative rounded-full px-3.5 py-2 text-[13px] font-[560] transition-colors duration-300 md:px-5 md:text-[14px]",
                    on ? "text-paper" : "text-graphite hover:text-ink",
                  )}
                >
                  {on && (
                    <motion.span
                      layoutId="filtro-marcador"
                      className="absolute inset-0 rounded-full bg-ink"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="relative">
                    {f.label} <span className={cn("tabular", on ? "text-silver" : "text-steel")}>{n}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        <motion.ul layout className="mt-6 space-y-2 md:mt-8">
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map((s) => (
              <Row key={s.slug} s={s} open={open === s.slug} onToggle={() => setOpen(open === s.slug ? null : s.slug)} />
            ))}
          </AnimatePresence>
        </motion.ul>

        <SupplierHelp className="mt-16 md:mt-24" />
      </section>
    </>
  );
}
