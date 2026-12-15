"use client";

import { useMemo } from "react";
import { useFavorites } from "@/store/favorites";
import { useUI } from "@/store/ui";
import { getAllProducts } from "@/lib/catalog";
import { demoProducts } from "@/data/demo";
import { ProductCard } from "@/components/product/ProductCard";
import { ButtonLink, Button } from "@/components/ui/Button";
import { IconHeart } from "@/components/icons/Icons";

const ALTURA_MINIMA = "min-h-[70svh]";

export function FavoritesView() {
  const slugs = useFavorites((s) => s.slugs);
  const clear = useFavorites((s) => s.clear);
  const hydrated = useUI((s) => s.hydrated);
  const all = useMemo(() => [...getAllProducts(), ...demoProducts], []);
  const items = slugs.map((s) => all.find((p) => p.slug === s)).filter((p): p is NonNullable<typeof p> => !!p);

  // Mesma altura mínima e `key` própria em cada estado (carregando, vazia, com itens): a troca não
  // empurra o rodapé nem conta como deslocamento de layout.
  if (!hydrated) {
    return (
      <div key="carregando" className={`${ALTURA_MINIMA} grid grid-cols-2 content-start gap-4 md:grid-cols-4`} aria-busy="true" aria-label="Carregando os favoritos">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="aspect-[4/3.6] animate-pulse rounded-[18px] bg-mist" />
        ))}
      </div>
    );
  }

  if (!items.length) {
    return (
      <div key="vazia" className={`${ALTURA_MINIMA} flex flex-col items-start justify-center gap-5 rounded-[22px] bg-mist p-8 md:p-12`}>
        <span className="grid h-14 w-14 place-items-center rounded-full bg-paper text-signal">
          <IconHeart size={24} />
        </span>
        <p className="destaque font-[600] tracking-[-0.04em] text-[clamp(2rem,4vw,3rem)] leading-none">Sua lista está vazia.</p>
        <p className="max-w-[46ch] text-[15px] leading-relaxed text-graphite">
          Toque no coração de qualquer armação para salvá-la aqui. Os favoritos ficam guardados neste navegador.
        </p>
        <ButtonLink href="/armacoes">Explorar armações</ButtonLink>
      </div>
    );
  }

  return (
    <div key="itens" className={ALTURA_MINIMA}>
      <div className="mb-8 flex items-center justify-between gap-4 border-b border-ink/10 pb-4">
        <p className="text-[14px] text-steel" aria-live="polite">
          {items.length} {items.length === 1 ? "item salvo" : "itens salvos"} neste navegador
        </p>
        <Button variant="ghost" size="sm" onClick={clear}>
          Limpar lista
        </Button>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
        {items.map((p) => (
          <li key={p.slug}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </div>
  );
}
