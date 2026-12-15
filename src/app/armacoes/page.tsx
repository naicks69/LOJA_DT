import type { Metadata } from "next";
import { ogImage, pageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { CatalogView } from "@/components/catalog/CatalogView";

export const metadata: Metadata = pageMetadata({
  title: "Armações",
  description:
    "Catálogo DT Log por categoria: DT Eyewear, VDT, ICON e as demais marcas da casa, além de Essência, Acessórios, Elo e Vew. Filtros por cor e preço.",
  path: "/armacoes",
  image: ogImage("armacoes", "Armações DT Log: armação estilo gatinho cinza translúcida"),
});

/**
 * Enquanto o catálogo abre. O catálogo (filtros, ordem e busca na URL) precisa de JavaScript; sem ele,
 * em vez de só blocos cinza para sempre, a pessoa vê um aviso claro e caminhos que funcionam sem script.
 */
function CatalogFallback() {
  return (
    <div className="container-dt pb-24 pt-28 md:pt-32" aria-busy="true">
      <p className="sr-only">Carregando o catálogo…</p>
      <noscript>
        {/* Sem JavaScript os blocos cinza nunca virariam armações: some com eles e fica só o aviso. */}
        <style>{"[data-dt-esqueleto]{display:none}"}</style>
        <div data-dt-sem-js="" className="mb-10 max-w-xl rounded-[18px] border border-ink/10 p-6 text-[15px] leading-relaxed text-graphite">
          <p className="text-[18px] font-[600] text-ink">O catálogo precisa de JavaScript.</p>
          <p className="mt-2">
            Os filtros por marca, cor e preço funcionam no navegador. Ative o JavaScript para ver as armações, ou veja{" "}
            <a href="/marcas" className="underline underline-offset-4">as marcas</a> e{" "}
            <a href="/atendimento" className="underline underline-offset-4">fale com o atendimento</a>.
          </p>
        </div>
      </noscript>
      <div data-dt-esqueleto="">
        <div className="h-4 w-40 rounded bg-mist" />
        <div className="mt-8 h-20 w-2/3 max-w-xl rounded-2xl bg-mist" />
        <div className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="aspect-[4/3.6] animate-pulse rounded-[18px] bg-mist" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ArmacoesPage() {
  return (
    <Suspense fallback={<CatalogFallback />}>
      <CatalogView />
    </Suspense>
  );
}
