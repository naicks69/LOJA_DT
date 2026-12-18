"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { IconBag, IconHeart } from "@/components/icons/Icons";
import { useFavorites } from "@/store/favorites";
import { useCart, cartCount } from "@/store/cart";
import { useUI } from "@/store/ui";

/** Atalhos ao lado da conta: favoritos e sacola deste navegador; `children` entra embaixo (ex.: pedidos). */
export function AtalhosDaConta({ children }: { children?: ReactNode }) {
  const favs = useFavorites((s) => s.slugs.length);
  const items = useCart((s) => cartCount(s.lines));
  const hydrated = useUI((s) => s.hydrated);
  const setCart = useUI((s) => s.setCart);

  return (
    <aside aria-label="Atalhos" className="space-y-3">
      <Link href="/favoritos" className="group/a flex items-center gap-4 rounded-[18px] border border-ink/10 p-5 transition-colors hover:border-ink">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-mist text-signal">
          <IconHeart size={20} />
        </span>
        <span className="flex-1">
          <span className="block text-[15px] font-[600]">Favoritos</span>
          <span className="block text-[12px] text-steel">{hydrated ? `${favs} ${favs === 1 ? "item salvo" : "itens salvos"}` : "…"} neste navegador</span>
        </span>
      </Link>
      <button type="button" onClick={() => setCart(true)} className="flex w-full items-center gap-4 rounded-[18px] border border-ink/10 p-5 text-left transition-colors hover:border-ink">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-mist">
          <IconBag size={20} />
        </span>
        <span className="flex-1">
          <span className="block text-[15px] font-[600]">Sacola</span>
          <span className="block text-[12px] text-steel">{hydrated ? `${items} ${items === 1 ? "item" : "itens"}` : "…"}</span>
        </span>
      </button>
      {children}
    </aside>
  );
}
