import type { Metadata } from "next";
import { ogImage, pageMetadata } from "@/lib/seo";
import { Foto as Image } from "@/components/media/Foto";
import { notFound } from "next/navigation";
import { news } from "@/data/news";
import { getNewsBySlug, isExpired, isExternal, newsKindLabel } from "@/lib/news";
import { formatDateLong, todayISO } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { TinaSays } from "@/components/news/TinaSays";
import { PromoGate } from "@/components/news/PromoGate";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return news.map((n) => ({ slug: n.slug }));
}

export const dynamicParams = false;
/** Regera a cada hora: a página só abre a partir de `date` e marca a promoção como encerrada depois de `validUntil`. */
export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = getNewsBySlug(slug);
  if (!item) return {};
  return pageMetadata({
    title: item.title,
    description: item.summary,
    path: `/novidades/${item.slug}`,
    type: "article",
    image: item.image ? { url: item.image.src, alt: item.image.alt } : ogImage("novidades", "Novidades DT Log com a Tina"),
  });
}

export default async function NovidadePage({ params }: Props) {
  const { slug } = await params;
  const item = getNewsBySlug(slug);
  const today = todayISO();
  if (!item || item.date > today) notFound();
  const expired = isExpired(item, today);
  const link = item.link;
  const cta = link && (
    <ButtonLink
      href={link.href}
      {...(isExternal(link.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {link.label}
    </ButtonLink>
  );

  return (
    <>
      <PageHeader
        crumbs={[{ href: "/", label: "Início" }, { href: "/novidades", label: "Novidades" }, { label: item.title }]}
        eyebrow={newsKindLabel[item.kind]}
        title={item.title}
        size="md"
      >
        <p className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-steel">
          <time dateTime={item.date}>{formatDateLong(item.date)}</time>
          {item.kind === "promocao" && (
            <PromoGate
              validUntil={item.validUntil}
              initiallyExpired={expired}
              fallback={<span className="font-[600] text-graphite">Promoção encerrada em {formatDateLong(item.validUntil)}</span>}
            >
              <span className="font-[600] text-signal">Válida até {formatDateLong(item.validUntil)}</span>
            </PromoGate>
          )}
        </p>
      </PageHeader>

      <article className="container-dt pb-24 md:pb-32">
        <div className="grid gap-10 md:grid-cols-12 md:gap-12">
          <div className="md:col-span-7">
            {item.image && (
              <figure className="relative overflow-hidden rounded-[22px] bg-mist md:rounded-[28px]">
                <Image
                  src={item.image.src}
                  alt={item.image.alt}
                  width={item.image.width}
                  height={item.image.height}
                  sizes="(max-width: 768px) 92vw, 56vw"
                  quality={90}
                  className="h-auto w-full"
                  priority
                />
              </figure>
            )}
            <p className="mt-8 max-w-[62ch] text-[19px] font-[560] leading-relaxed">{item.summary}</p>
            {item.body?.map((p, i) => (
              <p key={i} className="mt-5 max-w-[62ch] text-[17px] leading-relaxed text-graphite">
                {p}
              </p>
            ))}
            {cta && (
              <div className="mt-10">
                {item.kind === "promocao" ? (
                  <PromoGate validUntil={item.validUntil} initiallyExpired={expired}>
                    {cta}
                  </PromoGate>
                ) : (
                  cta
                )}
              </div>
            )}
          </div>
          {item.tinaSays && (
            <aside aria-label="A Tina explica" className="md:col-span-4 md:col-start-9">
              <div className="rounded-[22px] bg-mist p-6 md:sticky md:top-28">
                <p className="label text-steel">A Tina explica</p>
                <TinaSays surface="mist" className="mt-5">
                  {item.tinaSays}
                </TinaSays>
              </div>
            </aside>
          )}
        </div>
      </article>
    </>
  );
}
