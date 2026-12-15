"use client";

import { useEffect } from "react";
import { CartEmpty, CartLines, CartSummary } from "./CartContents";
import { useCart, cartCount } from "@/store/cart";
import { useUI } from "@/store/ui";

/**
 * Página da sacola (/sacola): abre a sacola direto por link — de um aplicativo externo, do atalho do
 * ícone instalado ou de "Ver sacola" nas ações rápidas. O conteúdo é o mesmo do painel lateral.
 * Antes de ler o que está salvo no aparelho, mostra um espaço reservado (não diz "vazia" por engano).
 */
const ALTURA_MINIMA = "min-h-[70svh]";

export function CartPageView() {
  const hydrated = useUI((s) => s.hydrated);
  const lines = useCart((s) => s.lines);
  const setCart = useUI((s) => s.setCart);
  const count = cartCount(lines);

  // Nesta página o painel lateral seria repetido: se estiver aberto, fecha.
  useEffect(() => {
    if (useUI.getState().cartOpen) setCart(false);
  }, [setCart]);

  // Mesma altura mínima nos três estados (carregando, vazia, com itens): trocar um pelo outro não
  // empurra o rodapé que já estava na tela (deslocamento de layout medido pelo monitoramento). Cada
  // estado tem `key` própria: vira um elemento novo em vez de o mesmo mudar de layout.
  if (!hydrated) {
    return <div key="carregando" aria-busy="true" aria-label="Carregando a sacola" className={`${ALTURA_MINIMA} animate-pulse rounded-[22px] bg-mist motion-reduce:animate-none`} />;
  }

  if (lines.length === 0) return <CartEmpty key="vazia" className={`${ALTURA_MINIMA} rounded-[22px] bg-mist py-16`} />;

  return (
    <div key="itens" className={`${ALTURA_MINIMA} grid grid-cols-[minmax(0,1fr)] content-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14`}>
      <section aria-label={`Itens da sacola (${count})`} className="min-w-0">
        <p className="border-b border-ink/10 pb-4 text-[13px] text-steel">
          <span className="tabular">{count}</span> {count === 1 ? "item" : "itens"}
        </p>
        <CartLines />
      </section>
      <aside aria-label="Resumo da sacola" className="lg:sticky lg:top-24 lg:self-start">
        <CartSummary className="rounded-[22px] bg-mist p-6" />
      </aside>
    </div>
  );
}
