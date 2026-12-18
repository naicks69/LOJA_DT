"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { CatalogQuery, Category, Product, SortKey } from "@/types/catalog";
import { activeFilterCount, computeFacets, parseQuery, queryProducts, serializeQuery } from "@/lib/catalog-rules";
import { demoProducts } from "@/data/demo";
import { categories, colorFamilies } from "@/data/categories";
import { getBrand } from "@/data/brands";
import { Foto as Image } from "@/components/media/Foto";
import { FilterPanel } from "./FilterPanel";
import { ProductCard } from "@/components/product/ProductCard";
import { ButtonLink, Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { IconClose, IconSearch, IconSliders } from "@/components/icons/Icons";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";
import { LIMITES } from "@/lib/formularios";

const SORT_LABELS: Record<SortKey, string> = {
  relevancia: "Relevância",
  lancamentos: "Lançamentos",
  "menor-preco": "Menor preço",
  "maior-preco": "Maior preço",
  nome: "Nome (A–Z)",
};
const SORT_OPTIONS = (Object.keys(SORT_LABELS) as SortKey[]).map((k) => ({ value: k, label: SORT_LABELS[k] }));
/** Peças por leva no catálogo (múltiplo de 2, 3 e 4: fecha as linhas em qualquer largura de tela). */
const POR_VEZ = 24;

/**
 * Catálogo (referência Ray-Ban): filtros reais por categoria, cor, preço e disponibilidade,
 * ordenação e busca, tudo sincronizado com a URL. As categorias são as marcas da DT Log,
 * mais Essência, Acessórios, Elo e Vew (pedido de 2026-12-11).
 */
export function CatalogView({ produtos }: { produtos: Product[] }) {
  const sp = useSearchParams();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const spKey = sp.toString();
  const query = useMemo(() => parseQuery(Object.fromEntries(new URLSearchParams(spKey))), [spKey]);
  const demo = sp.get("demonstracao") === "1";
  // `produtos` vem da página (servidor): o catálogo não vai junto no JavaScript das outras páginas.
  const source = useMemo(() => (demo ? demoProducts : produtos), [demo, produtos]);
  const results = useMemo(() => queryProducts(source, query), [source, query]);
  // Mostra as peças aos poucos (o catálogo da Tray tem centenas): "Ver mais" acrescenta outra leva.
  // Mudou filtro, busca ou ordem → volta para a primeira leva.
  const [mais, setMais] = useState({ chave: spKey, n: POR_VEZ });
  const limite = mais.chave === spKey ? mais.n : POR_VEZ;
  const visiveis = results.length > limite ? results.slice(0, limite) : results;
  const facets = useMemo(() => computeFacets(source, query), [source, query]);
  const active = activeFilterCount(query);

  const [desktopFilters, setDesktopFilters] = useState(true);
  const [sheet, setSheet] = useState(false);
  const closeSheet = useCallback(() => setSheet(false), []);
  // Se a tela crescer até o layout de desktop com o painel aberto (giro do tablet), fecha o painel:
  // no desktop os filtros ficam na lateral.
  const wide = useMediaQuery("(min-width: 1024px)");
  useEffect(() => {
    if (wide) setSheet(false);
  }, [wide]);

  // Os filtros são aplicados aqui no navegador (os dados já estão na página): troca só o endereço, com o
  // histórico nativo, que o Next sincroniza com useSearchParams. Antes era router.replace, que ia ao servidor
  // a cada toque e atrasava a resposta do filtro, sobretudo em conexão lenta (docs/PERFORMANCE.md).
  const go = (next: CatalogQuery, demoFlag = demo) =>
    startTransition(() =>
      window.history.replaceState(null, "", `${pathname}${serializeQuery(next, { demonstracao: demoFlag ? "1" : undefined })}`),
    );

  /* Busca dentro do catálogo (com atraso para não reescrever a URL a cada tecla). */
  const [text, setText] = useState(query.q ?? "");
  useEffect(() => setText(query.q ?? ""), [query.q]);
  useEffect(() => {
    const t = text.trim();
    if (t === (query.q ?? "")) return;
    const id = setTimeout(() => go({ ...query, q: t || undefined }), 350);
    return () => clearTimeout(id);
  }, [text]);

  const singleCat = query.categories?.length === 1 ? categories.find((c) => c.slug === query.categories![0]) : undefined;
  const title = singleCat?.name ?? "Armações";

  // No celular a fileira de categorias rola de lado: quem chega pelo clique numa marca (ex.: ICON CLIPON) veria só
  // "Todas, DT EYEWEAR, VDT…" e não a marca escolhida. A fileira rola sozinha até ela, sem mexer na página.
  const fileira = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = fileira.current;
    const ativo = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !ativo || el.scrollWidth <= el.clientWidth) return;
    const caixa = el.getBoundingClientRect();
    const botao = ativo.getBoundingClientRect();
    if (botao.left >= caixa.left && botao.right <= caixa.right) return;
    el.scrollTo({ left: el.scrollLeft + botao.left - caixa.left - (caixa.width - botao.width) / 2 });
  }, [singleCat?.slug]);

  const chips: { key: string; label: string; next: CatalogQuery }[] = [
    ...(query.q ? [{ key: "q", label: `“${query.q}”`, next: { ...query, q: undefined } }] : []),
    ...(query.categories ?? []).map((c) => ({
      key: `c-${c}`,
      label: categories.find((x) => x.slug === c)?.name ?? c,
      next: { ...query, categories: query.categories!.filter((x) => x !== c) },
    })),
    ...(query.colors ?? []).map((c) => ({
      key: `k-${c}`,
      label: colorFamilies.find((x) => x.slug === c)?.name ?? c,
      next: { ...query, colors: query.colors!.filter((x) => x !== c) },
    })),
    ...(query.priceMin != null || query.priceMax != null
      ? [
          {
            key: "p",
            label: `${query.priceMin != null ? formatPrice(query.priceMin) : "R$ 0"} – ${query.priceMax != null ? formatPrice(query.priceMax) : "sem limite"}`,
            next: { ...query, priceMin: undefined, priceMax: undefined },
          },
        ]
      : []),
    ...(query.onlyAvailable ? [{ key: "d", label: "Disponíveis", next: { ...query, onlyAvailable: false } }] : []),
  ];
  const cleared: CatalogQuery = { sort: query.sort };

  return (
    <div className="container-dt pb-24 md:pb-32">
      {/* Cabeçalho */}
      <div className="pt-28 md:pt-32">
        <nav aria-label="Trilha de navegação" className="text-[12px] text-steel">
          <Link href="/" className="link-line hover:text-ink">Início</Link>
          <span aria-hidden="true"> / </span>
          {title !== "Armações" ? (
            <>
              <Link href="/armacoes" className="link-line hover:text-ink">Armações</Link>
              <span aria-hidden="true"> / </span>
              <span aria-current="page" className="text-graphite">{title}</span>
            </>
          ) : (
            <span aria-current="page" className="text-graphite">Armações</span>
          )}
        </nav>
        <noscript>
          <p className="mt-6 max-w-xl text-[14px] leading-relaxed text-graphite">
            Os filtros, a busca e a ordenação funcionam com o JavaScript ativado. Sem ele, veja{" "}
            <a href="/marcas" className="underline underline-offset-4">as marcas</a> ou{" "}
            <a href="/atendimento" className="underline underline-offset-4">fale com o atendimento</a>.
          </p>
        </noscript>
        <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
          <h1 className="stretch-semi text-[clamp(2.6rem,7vw,6.4rem)] font-[600] leading-[0.92] tracking-[-0.05em]">
            {title}
            <sup className="tabular ml-2 align-super text-[0.22em] font-[500] tracking-normal text-steel">
              {results.length}
            </sup>
          </h1>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              go({ ...query, q: text.trim() || undefined });
            }}
            className="flex h-12 w-full items-center gap-3 rounded-full border border-ink/15 px-5 focus-within:border-ink sm:w-80"
          >
            <IconSearch size={18} className="text-steel" />
            <label htmlFor="catalogo-busca" className="sr-only">Buscar no catálogo</label>
            <input
              id="catalogo-busca"
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Buscar no catálogo"
              maxLength={LIMITES.busca}
              className="h-full flex-1 bg-transparent text-[14px] outline-none placeholder:text-steel"
            />
          </form>
        </div>

        {/* Categorias rápidas: no celular rolam de lado; a partir do tablet aparecem todas, em linhas. */}
        <div ref={fileira} className="no-scrollbar -mx-[var(--gutter)] mt-8 flex gap-2 overflow-x-auto overflow-y-hidden px-[var(--gutter)] md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
          <button
            type="button"
            aria-pressed={!query.categories?.length}
            onClick={() => go({ ...query, categories: [] })}
            className={cn(
              "h-10 shrink-0 rounded-full border px-4 text-[13px] font-[560] transition-colors duration-300",
              !query.categories?.length ? "border-ink bg-ink text-paper" : "border-ink/15 hover:border-ink",
            )}
          >
            Todas
          </button>
          {categories.map((c) => {
            const on = query.categories?.length === 1 && query.categories[0] === c.slug;
            return (
              <button
                key={c.slug}
                type="button"
                aria-pressed={on}
                onClick={() => go({ ...query, categories: on ? [] : [c.slug] })}
                className={cn(
                  "h-10 shrink-0 rounded-full border px-4 text-[13px] font-[560] transition-colors duration-300",
                  on ? "border-ink bg-ink text-paper" : "border-ink/15 hover:border-ink",
                )}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Aviso de demonstração */}
      <AnimatePresence initial={false}>
        {demo && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div role="status" className="mt-8 flex flex-col gap-4 rounded-[18px] bg-ink p-5 text-paper sm:flex-row sm:items-center sm:justify-between md:p-6">
              <p className="max-w-[70ch] text-[14px] leading-relaxed text-paper/80">
                <strong className="font-[600] text-paper">Visualização da estrutura.</strong> Os itens abaixo são de
                demonstração: não são produtos à venda, não têm fotografia, preço nem estoque. Servem para testar a grade,
                os filtros e a página de produto até o catálogo real ser publicado.
              </p>
              <Button variant="outline-paper" size="sm" onClick={() => go(query, false)}>
                Sair da demonstração
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Barra de ferramentas */}
      <div className="mt-8 flex items-center justify-between gap-3 border-y border-ink/10 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSheet(true)}
            className="flex h-10 items-center gap-2 rounded-full border border-ink/15 px-4 text-[13px] font-[560] lg:hidden"
          >
            <IconSliders size={16} /> Filtros {active > 0 && <span className="tabular">({active})</span>}
          </button>
          <button
            type="button"
            aria-expanded={desktopFilters}
            aria-controls="filtros-desktop"
            onClick={() => setDesktopFilters((v) => !v)}
            className="hidden h-10 items-center gap-2 rounded-full px-1 text-[13px] font-[560] hover:text-signal lg:flex"
          >
            <IconSliders size={16} /> {desktopFilters ? "Ocultar filtros" : "Mostrar filtros"}
            {active > 0 && <span className="tabular text-steel">({active})</span>}
          </button>
          <span className="hidden text-[13px] text-steel sm:inline" aria-live="polite">
            · {results.length} {results.length === 1 ? "resultado" : "resultados"}
            {pending && " · atualizando…"}
          </span>
        </div>
        <Select
          label="Ordenar por"
          labelClassName="hidden sm:block"
          align="end"
          value={query.sort ?? "relevancia"}
          options={SORT_OPTIONS}
          onChange={(sort) => go({ ...query, sort })}
        />
      </div>

      {/* Filtros ativos */}
      {chips.length > 0 && (
        <ul className="mt-4 flex flex-wrap items-center gap-2" aria-label="Filtros ativos">
          {chips.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                onClick={() => go(c.next)}
                className="flex h-8 items-center gap-1.5 rounded-full bg-mist pl-3.5 pr-2.5 text-[12px] font-[560] transition-colors hover:bg-ink hover:text-paper"
                aria-label={`Remover filtro ${c.label}`}
              >
                {c.label} <IconClose size={13} />
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => go(cleared)} className="link-line ml-1 text-[12px] font-[560] text-signal">
              Limpar tudo
            </button>
          </li>
        </ul>
      )}

      <div className={cn("mt-8 grid gap-10", desktopFilters && "lg:grid-cols-[16.5rem_1fr] xl:grid-cols-[17.5rem_1fr]")}>
        {desktopFilters && (
          <aside id="filtros-desktop" aria-label="Filtros" className="hidden lg:block">
            <div className="sticky top-24 max-h-[calc(100svh-7rem)] overflow-y-auto pr-2">
              <FilterPanel query={query} facets={facets} onChange={go} />
            </div>
          </aside>
        )}

        <div className={cn("min-w-0 transition-opacity duration-300", pending && "opacity-60")}>
          {source.length === 0 ? (
            <CatalogEmpty onDemo={() => go(query, true)} categoria={singleCat} />
          ) : results.length === 0 ? (
            <div className="flex flex-col items-start gap-5 rounded-[22px] bg-mist p-8 md:p-12">
              <p className="destaque font-[600] tracking-[-0.04em] text-[clamp(2rem,4vw,3rem)] leading-none">Nada por aqui.</p>
              <p className="max-w-[46ch] text-[15px] leading-relaxed text-graphite">
                Nenhuma armação corresponde a essa combinação de filtros. Remova alguns filtros ou limpe a busca.
              </p>
              <Button onClick={() => go(cleared)}>Limpar filtros</Button>
            </div>
          ) : (
            <>
              <ul
                className={cn(
                  "grid grid-cols-2 gap-x-3 gap-y-10 md:gap-x-5 md:gap-y-14",
                  desktopFilters ? "md:grid-cols-3" : "md:grid-cols-3 xl:grid-cols-4",
                )}
              >
                {visiveis.map((p, i) => (
                  <motion.li
                    key={p.slug}
                    layout="position"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: Math.min(i % POR_VEZ, 8) * 0.03 }}
                  >
                    <ProductCard product={p} priority={i < 4} />
                  </motion.li>
                ))}
              </ul>
              {results.length > POR_VEZ && (
                <div className="mt-14 flex flex-col items-center gap-4">
                  <p className="tabular text-[13px] text-steel" aria-live="polite">
                    Mostrando {visiveis.length} de {results.length}
                  </p>
                  {visiveis.length < results.length && (
                    <Button variant="outline" onClick={() => setMais({ chave: spKey, n: limite + POR_VEZ })}>
                      Ver mais peças
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Filtros no celular (painel inferior que fecha por gesto) */}
      <BottomSheet
        open={sheet}
        onClose={closeSheet}
        mobileOnly
        title="Filtros"
        headerExtra={active > 0 ? <span className="tabular font-[500] text-steel">({active})</span> : null}
        closeLabel="Fechar filtros"
        footer={
          <>
            <Button variant="outline" className="flex-1" onClick={() => go(cleared)} disabled={active === 0}>
              Limpar
            </Button>
            <Button className="flex-[2]" onClick={closeSheet}>
              Ver {results.length} {results.length === 1 ? "resultado" : "resultados"}
            </Button>
          </>
        }
      >
        <FilterPanel query={query} facets={facets} onChange={go} />
      </BottomSheet>
    </div>
  );
}

/**
 * Catálogo ainda sem peças publicadas. Aberto a partir de uma marca (clique em "Compre por marca", nos menus ou na
 * busca), diz que as peças daquela marca entram aqui e mostra a fotografia real de uma armação dela, com o caminho para a página
 * da marca; sem filtro, mantém o aviso geral.
 */
function CatalogEmpty({ onDemo, categoria }: { onDemo: () => void; categoria?: Category }) {
  const marca = categoria?.brand ? getBrand(categoria.brand) : undefined;
  return (
    <div className="grid overflow-hidden rounded-[22px] bg-mist md:grid-cols-[1.1fr_1fr]">
      <div className="flex flex-col items-start gap-5 p-8 md:p-12">
        <p className="label flex items-center gap-2 text-steel">
          <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Catálogo em preparação
        </p>
        <p className="stretch-semi text-[clamp(2rem,4vw,3.4rem)] font-[600] leading-[0.95] tracking-[-0.04em]">
          {categoria ? "As peças estão" : "As armações estão"} <span className="destaque">chegando.</span>
        </p>
        <p className="max-w-[48ch] text-[15px] leading-relaxed text-graphite">
          {categoria
            ? `Todas as peças ${categoria.name}, em todas as cores, aparecem aqui com fotos e preços reais assim que forem publicadas no catálogo. A busca, os filtros e a ordenação já funcionam.`
            : "Os modelos de cada categoria estão sendo cadastrados com fotos, cores e preços reais. A busca, os filtros e a ordenação já funcionam e passam a mostrar resultados assim que os produtos forem publicados."}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          {marca ? (
            <>
              <ButtonLink href={`/marcas/${marca.slug}`}>Conhecer a marca {marca.name}</ButtonLink>
              <Button onClick={onDemo} variant="outline">Visualizar estrutura</Button>
            </>
          ) : (
            <>
              <Button onClick={onDemo} arrow>Visualizar estrutura</Button>
              <ButtonLink href="/marcas" variant="outline">Conhecer as marcas</ButtonLink>
            </>
          )}
        </div>
      </div>
      {marca ? (
        <figure className="relative min-h-[300px] md:min-h-0">
          <Image src={marca.photo} alt={marca.photoAlt} fill sizes="(max-width: 768px) 100vw, 40vw" quality={90} className="object-cover" />
        </figure>
      ) : (
        <ul aria-hidden="true" className="grid grid-cols-3 gap-2 p-4 md:p-6">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="aspect-[4/5] rounded-[14px] border border-dashed border-ink/15 bg-paper/50" />
          ))}
        </ul>
      )}
    </div>
  );
}
