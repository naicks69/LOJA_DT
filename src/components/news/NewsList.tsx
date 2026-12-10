import type { NewsItem } from "@/types/news";
import { NewsCard } from "@/components/news/NewsCard";
import { PromoGate } from "@/components/news/PromoGate";
import { Reveal } from "@/components/ui/Reveal";
import { cn } from "@/lib/cn";

/** Grade de novidades. Promoções passam pelo PromoGate (somem no dia seguinte ao fim). */
export function NewsList({
  items,
  surface = "paper",
  className,
}: {
  items: NewsItem[];
  surface?: "paper" | "mist";
  className?: string;
}) {
  return (
    <ul className={cn("grid gap-4 md:grid-cols-2 md:gap-5 lg:grid-cols-3", className)}>
      {items.map((item, i) => {
        const li = (
          <Reveal as="li" key={item.slug} delay={0.08 * (i % 3)} amount={0.15}>
            <NewsCard item={item} surface={surface} />
          </Reveal>
        );
        return item.kind === "promocao" ? (
          <PromoGate key={item.slug} validUntil={item.validUntil}>
            {li}
          </PromoGate>
        ) : (
          li
        );
      })}
    </ul>
  );
}
