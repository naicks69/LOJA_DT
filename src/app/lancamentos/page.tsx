import type { Metadata } from "next";
import { ogImage, pageMetadata } from "@/lib/seo";
import { getLaunches } from "@/lib/catalog";
import { PageHeader } from "@/components/ui/PageHeader";
import { LaunchShowcase } from "@/components/home/LaunchShowcase";
import { ProductCard } from "@/components/product/ProductCard";

export const metadata: Metadata = pageMetadata({
  title: "Lançamentos",
  description: "Lançamentos da DT Log apresentados pela Tina, nossa embaixadora digital.",
  path: "/lancamentos",
  image: ogImage("lancamentos", "Lançamentos DT Log: armação de metal fina dourada"),
});

export default function LancamentosPage() {
  const launches = getLaunches();
  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { label: "Lançamentos" }]} eyebrow="Novidades DT Log" title="Lançamentos" className="pb-0 md:pb-0" />
      <LaunchShowcase />
      {launches.length > 0 && (
        <section aria-labelledby="todos-lancamentos" className="container-dt pb-24 md:pb-32">
          <h2 id="todos-lancamentos" className="border-b border-ink/10 pb-4 text-[18px] font-[600]">
            Todos os lançamentos
          </h2>
          <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
            {launches.map((p) => (
              <li key={p.slug}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
