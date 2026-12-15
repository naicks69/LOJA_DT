import { Foto as Image } from "@/components/media/Foto";
import Link from "next/link";
import type { NewsItem } from "@/types/news";
import { TinaSays } from "@/components/news/TinaSays";
import { IconArrowRight } from "@/components/icons/Icons";
import { formatDateLong, formatDateShort } from "@/lib/format";
import { isExternal, newsHref, newsKindLabel } from "@/lib/news";
import { cn } from "@/lib/cn";

/** Card de notícia ou promoção, com a Tina apresentando. */
export function NewsCard({ item, surface = "paper" }: { item: NewsItem; surface?: "paper" | "mist" }) {
  const href = newsHref(item);
  const external = href ? isExternal(href) : false;
  const cta = item.body?.length ? "Ler a novidade" : item.link?.label;
  const promo = item.kind === "promocao";

  return (
    <article
      className={cn(
        "group/news relative flex h-full flex-col overflow-hidden rounded-[22px]",
        surface === "paper" ? "bg-paper" : "bg-mist",
      )}
    >
      {item.image && (
        <div className="relative aspect-[4/3] overflow-hidden bg-fog">
          <Image
            src={item.image.src}
            alt={item.image.alt}
            fill
            sizes="(max-width: 768px) 92vw, (max-width: 1024px) 46vw, 30vw"
            quality={85}
            className="object-cover transition-transform duration-[900ms] ease-[var(--ease-expo)] group-hover/news:scale-[1.03]"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col p-6 md:p-7">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[10.5px] font-[600] uppercase tracking-[0.12em] text-paper",
              promo ? "bg-signal" : "bg-ink",
            )}
          >
            {newsKindLabel[item.kind]}
          </span>
          <time dateTime={item.date} className="text-[13px] text-steel">
            {formatDateLong(item.date)}
          </time>
        </div>
        <h3 className="mt-4 text-[20px] font-[600] leading-[1.15] tracking-[-0.01em] md:text-[22px]">
          {href ? (
            <Link
              href={href}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="after:absolute after:inset-0 after:rounded-[22px] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-signal"
            >
              {item.title}
            </Link>
          ) : (
            item.title
          )}
        </h3>
        <p className="mt-3 text-[15px] leading-relaxed text-graphite">{item.summary}</p>
        {promo && (
          <p className="mt-3 text-[13px] font-[600] text-signal">Válida até {formatDateShort(item.validUntil)}</p>
        )}
        {item.tinaSays && (
          <TinaSays surface={surface} className="mt-6">
            {item.tinaSays}
          </TinaSays>
        )}
        {href && cta && (
          <span aria-hidden="true" className="mt-auto inline-flex items-center gap-2 pt-6 text-[14px] font-[560]">
            {cta}
            <IconArrowRight size={14} className="transition-transform duration-500 ease-[var(--ease-expo)] group-hover/news:translate-x-1" />
          </span>
        )}
      </div>
    </article>
  );
}
