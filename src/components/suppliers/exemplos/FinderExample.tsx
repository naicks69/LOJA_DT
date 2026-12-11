"use client";

import Link from "next/link";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { suppliers, type Supplier } from "@/data/suppliers";
import { IconClose, IconSearch } from "@/components/icons/Icons";
import { SupplierActions, SupplierHelp, SupplierLogo, accessLabel, supplierFacts } from "@/components/suppliers/SupplierParts";
import { whatsappLink } from "@/lib/site";
import { cn } from "@/lib/cn";

const ease = [0.16, 1, 0.3, 1] as const;

/** Sem acento, sem pontuação, minúsculas: "Levi’s" casa com "levis". */
const norm = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Todas as grifes, em ordem alfabética, cada uma com seu fornecedor. */
const wall = suppliers
  .flatMap((s) => s.grifes.map((g) => ({ grife: g, slug: s.slug })))
  .sort((a, b) => a.grife.localeCompare(b.grife, "pt-BR"));

const bySlug = (slug: string | null) => suppliers.find((s) => s.slug === slug) ?? null;

function useIsDesktop() {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 64rem)");
    const f = () => setDesktop(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return desktop;
}

/** Detalhes de um fornecedor: usado no painel fixo (computador) e na folha que sobe (celular). */
function Details({ s, highlight }: { s: Supplier; highlight: Set<string> }) {
  return (
    <div>
      <div className="grid h-32 place-items-center rounded-[18px] bg-paper px-8">
        <SupplierLogo s={s} scale={1.15} eager />
      </div>
      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[26px] font-[600] tracking-[-0.02em]">{s.name}</h2>
        <p className="text-[13px] text-graphite">{accessLabel(s)}</p>
      </div>
      {s.group && <p className="mt-0.5 text-[13px] text-graphite">{s.group}</p>}

      <ul className="mt-5 flex flex-wrap gap-1.5" aria-label={`Grifes ${s.name}`}>
        {s.grifes.map((g, i) => (
          <motion.li
            key={g}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, ease, delay: 0.12 + i * 0.025 }}
            className={cn(
              "rounded-full border px-3 py-1 text-[12.5px] font-[560] transition-colors duration-300",
              highlight.has(g) ? "border-signal bg-signal text-paper" : "border-ink/10 bg-paper",
            )}
          >
            {g}
          </motion.li>
        ))}
      </ul>

      <dl className="mt-6 space-y-3.5 border-t border-ink/10 pt-5 text-[14px] leading-relaxed">
        {supplierFacts(s).map((f) => (
          <div key={f.label}>
            <dt className="text-[12px] font-[600] text-graphite">{f.label}</dt>
            <dd className="mt-0.5">{f.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6">
        <SupplierActions s={s} />
      </div>
    </div>
  );
}

/** Celular: folha que sobe de baixo, arrastável pela alça. */
function Sheet({ s, highlight, onClose }: { s: Supplier; highlight: Set<string>; onClose: () => void }) {
  const drag = useDragControls();
  useEffect(() => {
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  return (
    <>
      <motion.div
        className="fixed inset-0 z-[60] bg-ink/45"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
        onClick={onClose}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`Fornecedor ${s.name}`}
        className="fixed inset-x-0 bottom-0 z-[61] max-h-[88svh] overflow-y-auto rounded-t-[28px] bg-mist px-5 pb-10"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ duration: 0.55, ease }}
        drag="y"
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => (info.offset.y > 110 || info.velocity.y > 600) && onClose()}
      >
        <div
          className="sticky top-0 z-10 -mx-5 flex touch-none items-center justify-between bg-mist px-5 pb-3 pt-3"
          onPointerDown={(e) => drag.start(e)}
        >
          <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-silver" />
          <span className="pt-3 text-[13px] text-graphite">Fornecedor</span>
          <button
            type="button"
            onClick={onClose}
            className="mt-2 grid h-10 w-10 place-items-center rounded-full bg-paper"
            aria-label="Fechar"
          >
            <IconClose size={18} />
          </button>
        </div>
        <Details s={s} highlight={highlight} />
      </motion.div>
    </>
  );
}

/**
 * Modelo 1 — "Busca por grife".
 * O momento marcante é o mural com as 31 grifes: ao passar o mouse, tocar ou digitar,
 * as grifes do mesmo fornecedor ficam em destaque e o painel mostra como pedir.
 */
export function FinderExample() {
  const desktop = useIsDesktop();
  const [query, setQuery] = useState("");
  const [hover, setHover] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [hoverGrife, setHoverGrife] = useState<string | null>(null);
  const [pickedGrife, setPickedGrife] = useState<string | null>(null);

  const q = norm(query);
  const matches = useMemo(() => new Set(q ? wall.filter((w) => norm(w.grife).includes(q)).map((w) => w.grife) : []), [q]);
  const matchSlugs = useMemo(() => [...new Set(wall.filter((w) => matches.has(w.grife)).map((w) => w.slug))], [matches]);

  // Uma busca que cai num fornecedor só já o mostra no painel
  useEffect(() => {
    if (matchSlugs.length === 1) setSelected(matchSlugs[0]);
  }, [matchSlugs]);

  const activeSlug = hover ?? selected;
  const active = bySlug(activeSlug);
  const dimming = Boolean(activeSlug) || q.length > 0;

  const focusGrife = hoverGrife ?? pickedGrife;
  const highlight = useMemo(() => new Set([...matches, ...(focusGrife ? [focusGrife] : [])]), [matches, focusGrife]);

  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const choose = (slug: string, grife: string | null = null) => {
    setSelected(slug);
    setPickedGrife(grife);
    if (!desktop) setSheetOpen(true);
  };

  return (
    <>
      <header className="container-dt pt-28 md:pt-32">
        <nav aria-label="Trilha de navegação">
          <ol className="flex items-center gap-2 text-[12px] text-steel">
            <li>
              <Link href="/" className="link-line hover:text-ink">
                Início
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-graphite">
              Fornecedores
            </li>
          </ol>
        </nav>
        <h1 className="stretch-semi mt-8 max-w-[14ch] text-[clamp(2.5rem,6vw,4.8rem)] font-[600] leading-[0.92] tracking-[-0.05em]">
          Qual grife você procura?
        </h1>
        <p className="mt-6 max-w-[52ch] text-[16px] leading-relaxed text-graphite md:text-[17px]">
          As {wall.length} grifes dos {suppliers.length} fornecedores homologados da DT Log. Toque numa grife ou num
          fornecedor para ver como pedir.
        </p>

        {/* Busca */}
        <label className="relative mt-8 flex max-w-[640px] items-center">
          <span className="sr-only">Buscar grife</span>
          <IconSearch size={22} className="pointer-events-none absolute left-5 text-steel" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Digite uma grife, ex.: Ray-Ban"
            className="h-16 w-full rounded-full border border-ink/10 bg-mist pl-14 pr-16 text-[17px] outline-none transition-[border-color,background-color] duration-300 placeholder:text-steel focus:border-ink/40 focus:bg-paper [&::-webkit-search-cancel-button]:appearance-none"
          />
          <AnimatePresence>
            {query && (
              <motion.button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Limpar busca"
                className="absolute right-3 grid h-10 w-10 place-items-center rounded-full bg-ink text-paper"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.25 }}
              >
                <IconClose size={16} />
              </motion.button>
            )}
          </AnimatePresence>
        </label>
        <p className="mt-3 min-h-[1.5em] pl-5 text-[13px] text-graphite" aria-live="polite">
          {q &&
            (matches.size > 0 ? (
              `${matches.size} ${matches.size === 1 ? "grife encontrada" : "grifes encontradas"} em ${matchSlugs.length} ${
                matchSlugs.length === 1 ? "fornecedor" : "fornecedores"
              }`
            ) : (
              <>
                Nenhuma grife com “{query}”.{" "}
                <a
                  href={whatsappLink(`Olá! Vocês trabalham com a grife ${query}?`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-[560] text-ink underline underline-offset-4"
                >
                  Pergunte à DT Log pelo WhatsApp
                </a>
              </>
            ))}
        </p>
      </header>

      {/* Fornecedores: também servem de filtro */}
      <section aria-label="Fornecedores" className="container-dt mt-6">
        <ul className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto overflow-y-hidden px-5 md:mx-0 md:grid md:grid-cols-6 md:px-0">
          {suppliers.map((s) => {
            const on = activeSlug === s.slug;
            const off = dimming && !on && !(q && matchSlugs.includes(s.slug));
            return (
              <li key={s.slug} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={selected === s.slug}
                  aria-label={`${s.name}: ver grifes e como pedir`}
                  onClick={() => choose(s.slug)}
                  onMouseEnter={() => desktop && setHover(s.slug)}
                  onMouseLeave={() => setHover(null)}
                  className={cn(
                    "grid h-20 w-40 place-items-center rounded-[16px] border bg-paper px-4 transition-[opacity,border-color,transform] duration-300 md:w-full",
                    on ? "border-ink" : "border-ink/10",
                    off && "opacity-35",
                  )}
                >
                  <SupplierLogo s={s} scale={0.8} eager />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-label="Grifes" className="container-dt mt-12 pb-28 md:mt-16 md:pb-32">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Mural de grifes */}
          <motion.ul
            className="flex flex-wrap gap-x-[0.42em] gap-y-1 lg:col-span-7"
            initial="hidden"
            animate="show"
            transition={{ staggerChildren: 0.028, delayChildren: 0.2 }}
            onMouseLeave={() => setHover(null)}
          >
            {wall.map((w, i) => {
              const isMatch = matches.has(w.grife);
              const related = activeSlug === w.slug;
              const lit = q ? isMatch || related : !dimming || related;
              const s = bySlug(w.slug)!;
              return (
                <li key={w.grife} className="flex items-baseline gap-[0.42em] overflow-hidden pb-[0.08em]">
                  <motion.button
                    type="button"
                    variants={{ hidden: { y: "105%" }, show: { y: "0%", transition: { duration: 0.9, ease } } }}
                    onClick={() => choose(w.slug, w.grife)}
                    onMouseEnter={() => {
                      if (!desktop) return;
                      setHover(w.slug);
                      setHoverGrife(w.grife);
                    }}
                    onMouseLeave={() => setHoverGrife(null)}
                    onFocus={() => {
                      if (!desktop) return;
                      setHover(w.slug);
                      setHoverGrife(w.grife);
                    }}
                    onBlur={() => {
                      setHover(null);
                      setHoverGrife(null);
                    }}
                    aria-label={`${w.grife}, do fornecedor ${s.name}`}
                    className={cn(
                      "stretch-semi text-left text-[clamp(1.55rem,3.4vw,3.1rem)] font-[600] leading-[1.06] tracking-[-0.035em] transition-colors duration-300",
                      lit ? "text-ink" : "text-silver",
                      isMatch && "underline decoration-signal decoration-[0.07em] underline-offset-[0.12em]",
                    )}
                  >
                    {w.grife}
                  </motion.button>
                  {i < wall.length - 1 && (
                    <motion.span
                      aria-hidden="true"
                      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.9 } } }}
                      className="text-[clamp(1.55rem,3.4vw,3.1rem)] font-[300] leading-[1.06] text-silver"
                    >
                      /
                    </motion.span>
                  )}
                </li>
              );
            })}
          </motion.ul>

          {/* Painel fixo (computador) */}
          <div className="hidden lg:col-span-5 lg:block">
            <div className="sticky top-28 rounded-[28px] bg-mist p-7">
              <AnimatePresence mode="wait" initial={false}>
                {active ? (
                  <motion.div
                    key={active.slug}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.4, ease }}
                  >
                    <Details s={active} highlight={highlight} />
                  </motion.div>
                ) : (
                  <motion.div
                    key="vazio"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex min-h-[420px] flex-col justify-between"
                  >
                    <p className="max-w-[30ch] text-[22px] font-[560] leading-snug tracking-[-0.01em]">
                      Passe o mouse numa grife para ver o fornecedor, as condições e como pedir.
                    </p>
                    <div className="space-y-3 text-[14px] text-graphite">
                      <p>
                        <span className="font-[600] text-ink">Luxottica, Marchon e HB</span> têm plataforma própria: peça
                        à DT Log o cadastro da sua loja.
                      </p>
                      <p>
                        <span className="font-[600] text-ink">RobSol, GO Eyewear e Safilo</span>: peça o catálogo à DT
                        Log pelo WhatsApp.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        <SupplierHelp className="mt-16 md:mt-24" />
      </section>

      {/* Folha (celular) */}
      <AnimatePresence>
        {!desktop && sheetOpen && active && (
          <Sheet key="folha" s={active} highlight={highlight} onClose={closeSheet} />
        )}
      </AnimatePresence>
    </>
  );
}
