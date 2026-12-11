import { getPublishedNews } from "@/lib/news";
import { NewsList } from "@/components/news/NewsList";
import { NewsEmpty } from "@/components/news/NewsEmpty";
import { Reveal, RevealWords } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";

/** "Novidades com a Tina": as 3 notícias/promoções mais recentes, apresentadas por ela. */
export function TinaNews() {
  const items = getPublishedNews();
  const latest = items.slice(0, 3);

  return (
    <section id="novidades" aria-labelledby="novidades-title" className="relative bg-mist py-16 md:py-20">
      <div className="container-dt">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Reveal>
              <p className="label flex items-center gap-2 text-steel">
                <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Novidades
              </p>
            </Reveal>
            <RevealWords
              id="novidades-title"
              text="Novidades com a Tina."
              accent={["Tina"]}
              className="stretch-semi mt-5 max-w-[12ch] text-[clamp(2.3rem,6vw,5.4rem)] font-[600] leading-[0.94] tracking-[-0.045em]"
            />
          </div>
          <Reveal delay={0.1} className="flex max-w-[36ch] flex-col items-start gap-5">
            <p className="text-[16px] leading-relaxed text-graphite">
              Notícias e promoções da DT Log, contadas pela Tina do jeito dela: simples, didático e bem-humorado.
            </p>
            {items.length > 0 && (
              <ButtonLink href="/novidades" variant="outline" size="sm">
                Ver todas as novidades
              </ButtonLink>
            )}
          </Reveal>
        </div>

        <div className="mt-10 md:mt-12">
          {latest.length > 0 ? (
            <NewsList items={latest} surface="paper" />
          ) : (
            <Reveal amount={0.2}>
              <NewsEmpty surface="paper" />
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}
