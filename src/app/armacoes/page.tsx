import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogView } from "@/components/catalog/CatalogView";

export const metadata: Metadata = {
  title: "Armações",
  description:
    "Catálogo DT Log por categoria: DT Eyewear, VDT, ICON e as demais marcas da casa, além de Essência, Acessórios, Elo e Vew. Filtros por cor e preço.",
  alternates: { canonical: "/armacoes" },
};

function CatalogFallback() {
  return (
    <div className="container-dt pb-24 pt-28 md:pt-32" aria-busy="true">
      <div className="h-4 w-40 rounded bg-mist" />
      <div className="mt-8 h-20 w-2/3 max-w-xl rounded-2xl bg-mist" />
      <div className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-[4/3.6] animate-pulse rounded-[18px] bg-mist" />
        ))}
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
