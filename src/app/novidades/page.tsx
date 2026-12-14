import type { Metadata } from "next";
import { ogImage, pageMetadata } from "@/lib/seo";
import { getPublishedNews } from "@/lib/news";
import { PageHeader } from "@/components/ui/PageHeader";
import { NewsList } from "@/components/news/NewsList";
import { NewsEmpty } from "@/components/news/NewsEmpty";

/** Regera a cada hora: itens agendados entram e promoções vencidas saem sem novo deploy. */
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Novidades",
  description: "Notícias e promoções da DT Log, apresentadas pela Tina, nossa embaixadora digital.",
  path: "/novidades",
  image: ogImage("novidades", "Tina, a embaixadora digital da DT Log, acenando"),
});

export default function NovidadesPage() {
  const items = getPublishedNews();
  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { label: "Novidades" }]} eyebrow="Com a Tina" title="Novidades">
        <p className="mt-6 max-w-[52ch] text-[17px] leading-relaxed text-graphite">
          Notícias e promoções da DT Log, contadas pela Tina do jeito dela: simples, didático e bem-humorado.
        </p>
      </PageHeader>
      <section aria-label="Lista de novidades" className="container-dt pb-24 md:pb-32">
        {items.length > 0 ? <NewsList items={items} surface="mist" /> : <NewsEmpty surface="mist" />}
      </section>
    </>
  );
}
