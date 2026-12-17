"use client";

import { Foto as Image } from "@/components/media/Foto";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IconArrowRight, IconClose, IconSearch } from "@/components/icons/Icons";
import { brands } from "@/data/brands";
import { catalogoDaCategoria } from "@/data/categories";
import { searchBrands, searchCategories } from "@/lib/catalog-rules";
import { ehRespostaBusca, type RespostaBusca, type ResumoDeProduto } from "@/lib/catalogo-api";
import { requisitar } from "@/lib/rede/requisicao";
import { useFocusTrap, useLockBody } from "@/hooks/useOverlay";
import { useUI } from "@/store/ui";
import { LIMITES } from "@/lib/formularios";

const ease = [0.16, 1, 0.3, 1] as const;

/** Produtos vêm do servidor (/api/busca): o catálogo não vai junto no JavaScript de todas as páginas. */
interface BuscaDeProdutos {
  termo: string;
  estado: "carregando" | "ok" | "falha";
  lista: ResumoDeProduto[];
  publicado: boolean;
}

export function SearchOverlay() {
  const open = useUI((s) => s.searchOpen);
  const setSearch = useUI((s) => s.setSearch);
  const router = useRouter();
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setSearch(false), [setSearch]);
  useLockBody(open);
  useFocusTrap(ref, open, close);

  const [busca, setBusca] = useState<BuscaDeProdutos | null>(null);
  useEffect(() => {
    const termo = dq.trim();
    if (!termo) {
      setBusca(null);
      return;
    }
    // Espera a pessoa parar de digitar (220 ms) e cancela a consulta anterior: um pedido por pausa, não por tecla.
    const ctrl = new AbortController();
    const espera = setTimeout(async () => {
      setBusca((b) => ({ termo, estado: "carregando", lista: b?.lista ?? [], publicado: b?.publicado ?? true }));
      const r = await requisitar<RespostaBusca>(`/api/busca?q=${encodeURIComponent(termo)}`, { validar: ehRespostaBusca, sinal: ctrl.signal, tentativas: 2 });
      if (ctrl.signal.aborted) return;
      setBusca(r.ok ? { termo, estado: "ok", lista: r.dados.produtos, publicado: r.dados.catalogoPublicado } : { termo, estado: "falha", lista: [], publicado: true });
    }, 220);
    return () => {
      clearTimeout(espera);
      ctrl.abort();
    };
  }, [dq]);

  const results = useMemo(() => {
    const term = dq.trim();
    if (!term) return null;
    return {
      brands: searchBrands(term).slice(0, 6),
      categories: searchCategories(term).slice(0, 4),
      products: busca && busca.termo === term ? busca.lista : [],
    };
  }, [dq, busca]);
  const produtosProntos = !!busca && busca.termo === dq.trim() && busca.estado === "ok";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    close();
    router.push(term ? `/armacoes?q=${encodeURIComponent(term)}` : "/armacoes");
  };

  const nothing = results && produtosProntos && !results.brands.length && !results.categories.length && !results.products.length;
  const catalogoPublicado = busca?.publicado ?? true;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Busca">
          <motion.button
            type="button"
            aria-label="Fechar busca"
            tabIndex={-1}
            className="absolute inset-0 bg-ink/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          />
          <motion.div
            ref={ref}
            className="relative max-h-[100dvh] overflow-y-auto bg-paper"
            initial={{ y: "-100%" }}
            animate={{ y: "0%" }}
            exit={{ y: "-100%" }}
            transition={{ duration: 0.7, ease }}
          >
            <div className="container-dt pb-10 pt-5 md:pb-14 md:pt-8">
              <div className="flex items-center justify-between">
                <p className="label text-steel">Buscar na DT Log</p>
                <button type="button" onClick={close} aria-label="Fechar busca" className="-mr-2 grid h-11 w-11 place-items-center">
                  <IconClose size={22} />
                </button>
              </div>
              <form onSubmit={submit} role="search" className="mt-4 flex items-center gap-4 border-b border-ink pb-3 md:mt-6">
                <IconSearch size={26} className="shrink-0 text-steel" />
                <input
                  data-autofocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Marca, modelo ou código"
                  aria-label="Termo de busca"
                  maxLength={LIMITES.busca}
                  className="stretch-semi w-full bg-transparent text-[26px] font-[500] tracking-[-0.02em] outline-none placeholder:text-silver md:text-[44px]"
                  autoComplete="off"
                  enterKeyHint="search"
                />
                <button type="submit" aria-label="Buscar" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-paper transition-colors hover:bg-signal">
                  <IconArrowRight size={18} />
                </button>
              </form>

              {!results && (
                <div className="mt-8">
                  <p className="label text-steel">Marcas</p>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {brands.map((b) => (
                      <li key={b.slug}>
                        <Link href={catalogoDaCategoria(b.slug)} onClick={close} className="inline-flex h-9 items-center rounded-full border border-ink/12 px-4 text-[13px] transition-colors hover:border-ink hover:bg-ink hover:text-paper">
                          {b.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-[14px] font-[560]">
                    <Link href="/lancamentos" onClick={close} className="link-line">Lançamentos</Link>
                    <Link href="/colecao-fotossensivel" onClick={close} className="link-line">Coleção Fotossensível</Link>
                    <Link href="/armacoes" onClick={close} className="link-line">Todas as armações</Link>
                  </div>
                </div>
              )}

              {results && (
                <div className="mt-8 grid gap-10 md:grid-cols-12">
                  {!!results.brands.length && (
                    <div className="md:col-span-7">
                      <p className="label text-steel">Marcas</p>
                      <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6 md:grid-cols-3 lg:grid-cols-6">
                        {results.brands.map((b) => (
                          <li key={b.slug}>
                            <Link href={catalogoDaCategoria(b.slug)} onClick={close} className="group block">
                              <span className="relative block aspect-[4/5] overflow-hidden bg-mist">
                                <Image src={b.tile} alt="" fill sizes="120px" className="object-cover transition-transform duration-700 ease-[var(--ease-expo)] group-hover:scale-110" />
                              </span>
                              <span className="mt-2 block text-[12px] font-[560]">{b.name}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {!!results.categories.length && (
                    <div className="md:col-span-5">
                      <p className="label text-steel">Categorias</p>
                      <ul className="mt-4">
                        {results.categories.map((c) => (
                          <li key={c.slug}>
                            <Link href={`/armacoes?categoria=${c.slug}`} onClick={close} className="flex items-center justify-between border-b border-ink/[0.08] py-3 text-[15px] hover:text-signal">
                              {c.name} <IconArrowRight size={16} />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {!!results.products.length && (
                    <div className="md:col-span-12">
                      <p className="label text-steel">Produtos</p>
                      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {results.products.map((p) => (
                          <li key={p.slug}>
                            <Link href={`/produto/${p.slug}`} onClick={close} className="flex items-center gap-3 border-b border-ink/[0.08] py-3 hover:text-signal">
                              <span className="text-[14px] font-[560]">{p.nome}</span>
                              <span className="text-[12px] text-steel">{p.categoria}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {nothing && (
                    <p className="text-[15px] text-graphite md:col-span-12">
                      {catalogoPublicado ? "Nenhum resultado" : "Nenhuma marca ou categoria encontrada"} para “{dq}”. Pressione Enter para buscar no catálogo.
                    </p>
                  )}
                  <p className="text-[13px] text-steel md:col-span-12" role="status">
                    {busca?.estado === "falha"
                      ? "Não foi possível buscar os produtos agora. Pressione Enter para buscar no catálogo."
                      : busca?.estado === "carregando" && !results.products.length
                        ? "Buscando produtos…"
                        : produtosProntos && !catalogoPublicado && !nothing
                          ? "Os produtos aparecerão aqui assim que o catálogo for publicado."
                          : ""}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
