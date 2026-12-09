"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { BrandSlug, CatalogQuery, CategorySlug, ColorFamily } from "@/types/catalog";
import type { Facets } from "@/lib/catalog";
import { brands } from "@/data/brands";
import { categories, colorFamilies } from "@/data/categories";
import { IconCheck, IconChevronDown } from "@/components/icons/Icons";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";

function toggle<T>(list: T[] | undefined, v: T): T[] {
  const arr = list ?? [];
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

function Group({ title, count, defaultOpen = true, children }: { title: string; count?: number; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className="border-b border-ink/10">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between py-4 text-left text-[14px] font-[600]"
      >
        <span className="flex items-center gap-2">
          {title}
          {!!count && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1.5 text-[10px] text-paper">{count}</span>}
        </span>
        <IconChevronDown size={16} className={cn("transition-transform duration-500 ease-[var(--ease-expo)]", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="pb-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CheckRow({ checked, label, count, onChange }: { checked: boolean; label: string; count: number; onChange: () => void }) {
  return (
    <label className="group/chk flex cursor-pointer items-center gap-3 py-1.5 text-[14px]">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={onChange} />
      <span
        aria-hidden="true"
        className={cn(
          "grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border transition-colors duration-200 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-signal",
          checked ? "border-ink bg-ink text-paper" : "border-ink/30 group-hover/chk:border-ink",
        )}
      >
        {checked && <IconCheck size={12} strokeWidth={2.4} />}
      </span>
      <span className={cn("flex-1", count === 0 && !checked && "text-steel")}>{label}</span>
      <span className="tabular text-[12px] text-steel">{count}</span>
    </label>
  );
}

export function FilterPanel({
  query,
  facets,
  onChange,
}: {
  query: CatalogQuery;
  facets: Facets;
  onChange: (next: CatalogQuery) => void;
}) {
  const [min, setMin] = useState(query.priceMin?.toString() ?? "");
  const [max, setMax] = useState(query.priceMax?.toString() ?? "");
  useEffect(() => {
    setMin(query.priceMin?.toString() ?? "");
    setMax(query.priceMax?.toString() ?? "");
  }, [query.priceMin, query.priceMax]);

  const count = (arr: { value: string; count: number }[], v: string) => arr.find((x) => x.value === v)?.count ?? 0;
  const applyPrice = () => {
    const a = min.trim() === "" ? undefined : Math.max(0, Number(min));
    const b = max.trim() === "" ? undefined : Math.max(0, Number(max));
    const valid = (n: number | undefined) => (n == null || Number.isFinite(n) ? n : undefined);
    let lo = valid(a);
    let hi = valid(b);
    if (lo != null && hi != null && lo > hi) [lo, hi] = [hi, lo];
    onChange({ ...query, priceMin: lo, priceMax: hi });
  };

  return (
    <div>
      <Group title="Categoria" count={query.categories?.length}>
        {categories.map((c) => (
          <CheckRow
            key={c.slug}
            label={c.name}
            checked={!!query.categories?.includes(c.slug)}
            count={count(facets.categories, c.slug)}
            onChange={() => onChange({ ...query, categories: toggle<CategorySlug>(query.categories, c.slug) })}
          />
        ))}
      </Group>

      <Group title="Marca" count={query.brands?.length}>
        <div className="max-h-[22rem] overflow-y-auto pr-1">
          {brands.map((b) => (
            <CheckRow
              key={b.slug}
              label={b.name}
              checked={!!query.brands?.includes(b.slug)}
              count={count(facets.brands, b.slug)}
              onChange={() => onChange({ ...query, brands: toggle<BrandSlug>(query.brands, b.slug) })}
            />
          ))}
        </div>
      </Group>

      <Group title="Cor" count={query.colors?.length}>
        <ul className="grid grid-cols-3 gap-x-2 gap-y-3">
          {colorFamilies.map((c) => {
            const on = !!query.colors?.includes(c.slug);
            const n = count(facets.colors, c.slug);
            return (
              <li key={c.slug}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange({ ...query, colors: toggle<ColorFamily>(query.colors, c.slug) })}
                  className="group/sw flex w-full flex-col items-center gap-1.5 text-[11px]"
                >
                  <span
                    className={cn(
                      "grid h-9 w-9 place-items-center rounded-full ring-1 ring-offset-2 transition-[box-shadow] duration-300",
                      on ? "ring-ink" : "ring-ink/10 group-hover/sw:ring-ink/40",
                    )}
                    style={{ background: c.swatch }}
                  >
                    {on && (
                      <span className="grid h-5 w-5 place-items-center rounded-full bg-paper/90 text-ink">
                        <IconCheck size={11} strokeWidth={2.4} />
                      </span>
                    )}
                  </span>
                  <span className={cn(n === 0 && !on && "text-steel")}>
                    {c.name} <span className="tabular text-steel">({n})</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Group>

      <Group title="Preço" count={query.priceMin != null || query.priceMax != null ? 1 : 0} defaultOpen={false}>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            applyPrice();
          }}
        >
          <label className="flex-1 text-[12px] text-steel">
            De (R$)
            <input
              inputMode="numeric"
              value={min}
              onChange={(e) => setMin(e.target.value.replace(/[^\d]/g, ""))}
              placeholder="0"
              className="mt-1 h-11 w-full rounded-xl border border-ink/15 bg-paper px-3 text-[14px] text-ink outline-none focus:border-ink"
            />
          </label>
          <label className="flex-1 text-[12px] text-steel">
            Até (R$)
            <input
              inputMode="numeric"
              value={max}
              onChange={(e) => setMax(e.target.value.replace(/[^\d]/g, ""))}
              placeholder="—"
              className="mt-1 h-11 w-full rounded-xl border border-ink/15 bg-paper px-3 text-[14px] text-ink outline-none focus:border-ink"
            />
          </label>
          <button type="submit" className="h-11 rounded-xl bg-ink px-4 text-[13px] font-[560] text-paper transition-colors hover:bg-signal">
            Aplicar
          </button>
        </form>
        <p className="mt-3 text-[12px] leading-relaxed text-steel">
          {facets.priceRange
            ? `Faixa do catálogo: ${formatPrice(facets.priceRange.min)} – ${formatPrice(facets.priceRange.max)}`
            : "Produtos sem preço definido não entram neste filtro."}
        </p>
      </Group>

      <Group title="Disponibilidade" count={query.onlyAvailable ? 1 : 0} defaultOpen={false}>
        <label className="flex cursor-pointer items-center justify-between gap-4 text-[14px]">
          Somente disponíveis para compra
          <input
            type="checkbox"
            role="switch"
            checked={!!query.onlyAvailable}
            onChange={() => onChange({ ...query, onlyAvailable: !query.onlyAvailable })}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-signal",
              query.onlyAvailable ? "bg-ink" : "bg-silver",
            )}
          >
            <span
              className={cn(
                "absolute top-1 h-4 w-4 rounded-full bg-paper transition-transform duration-300 ease-[var(--ease-expo)]",
                query.onlyAvailable ? "translate-x-6" : "translate-x-1",
              )}
            />
          </span>
        </label>
      </Group>
    </div>
  );
}
