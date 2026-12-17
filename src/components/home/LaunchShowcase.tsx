import { Foto as Image } from "@/components/media/Foto";
import { launchSlots } from "@/data/launches";
import { highlightSlots } from "@/data/highlights";
import { tinaPortrait } from "@/data/media";
import { getProductBySlug } from "@/lib/catalog";
import { LaunchCard } from "@/components/product/LaunchCard";
import { Reveal, RevealWords } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";

const variants = {
  /** Home: armações que estão vendendo bastante (pedido da DT Log). */
  destaques: {
    id: "destaques",
    /** Sem título visível na home (pedido da DT Log, 2026-12-11): a seção abre direto na Tina. */
    heading: false,
    eyebrow: "Destaques",
    title: "As mais vendidas.",
    accent: ["vendidas"],
    cta: { href: "/armacoes", label: "Ver todas as armações" },
    shelf: "Vitrine de destaques",
    item: "destaque",
    tag: "Mais vendida",
    slots: highlightSlots,
  },
  /** Página /lancamentos. */
  lancamentos: {
    id: "lancamentos",
    heading: true,
    eyebrow: "Lançamentos",
    title: "Recém-chegados, vistos na Tina.",
    accent: ["Tina"],
    cta: { href: "/lancamentos", label: "Ver todos os lançamentos" },
    shelf: "Vitrine de lançamentos",
    item: "lançamento",
    tag: "Lançamento",
    slots: launchSlots,
  },
} as const;

/**
 * Vitrine com a Tina, embaixadora digital da DT Log (referências: Nike para a
 * campanha, Warby Parker para a troca produto → pessoa). Na home mostra os
 * destaques (mais vendidas); em /lancamentos, os lançamentos. A imagem de
 * apresentação dela é sem óculos — nunca aparece como se já usasse um modelo.
 */
export function LaunchShowcase({
  showIntro = true,
  kind = "lancamentos",
}: {
  showIntro?: boolean;
  kind?: keyof typeof variants;
}) {
  const v = variants[kind];
  const slots = v.slots.map((s) => ({ ...s, product: s.productSlug ? getProductBySlug(s.productSlug) : undefined }));
  const ready = slots.filter((s) => s.product || s.frame).length;

  return (
    <section id={v.id} aria-labelledby={`${v.id}-title`} className="relative bg-paper py-16 md:py-20">
      <div className="container-dt">
        {v.heading ? (
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Reveal>
                <p className="label flex items-center gap-2 text-steel">
                  <span className="h-1.5 w-1.5 rounded-full bg-signal" /> {v.eyebrow}
                </p>
              </Reveal>
              <RevealWords
                id={`${v.id}-title`}
                text={v.title}
                accent={[...v.accent]}
                className="stretch-semi mt-5 max-w-[14ch] text-[clamp(2.3rem,6vw,5.4rem)] font-[600] leading-[0.94] tracking-[-0.045em]"
              />
            </div>
            <Reveal delay={0.1}>
              <ButtonLink href={v.cta.href} variant="outline" size="sm">
                {v.cta.label}
              </ButtonLink>
            </Reveal>
          </div>
        ) : (
          <h2 id={`${v.id}-title`} className="sr-only">
            {v.eyebrow}
          </h2>
        )}

        {showIntro && (
          <div className={`grid gap-8 md:grid-cols-12 md:items-center md:gap-10 ${v.heading ? "mt-10 md:mt-12" : ""}`}>
            <Reveal className="@container md:col-span-5" amount={0.15}>
              <figure className="relative h-[min(calc(100svh-7rem),125cqw)] overflow-hidden rounded-[22px] bg-mist md:h-[min(calc(100svh-7rem),130cqw)] md:rounded-[28px]">
                {/* Tina de corpo inteiro, em pé dentro do quadro (a imagem tem fundo transparente) */}
                <div className="absolute bottom-6 left-1/2 aspect-[1024/1535] h-[calc(100%-4.5rem)] -translate-x-1/2">
                  {/* Sombra no chão, sob os pés (na imagem: de 43% a 72% da largura, 0,8% acima da base) */}
                  <span aria-hidden="true" className="absolute bottom-[0.8%] left-[57%] h-[2.2%] w-[36%] -translate-x-1/2 translate-y-1/2 rounded-[50%] bg-ink/15 blur-[6px]" />
                  <Image
                    src={tinaPortrait.src}
                    alt="Tina, a embaixadora digital da DT Log, acenando, de camisa polo com o logo DT Log"
                    fill
                    sizes="(max-width: 768px) 60vw, 26vw"
                    quality={90}
                    className="object-contain object-bottom"
                  />
                </div>
                <p className="absolute left-5 top-5 rounded-[18px] rounded-bl-[6px] bg-paper px-4 py-2.5 text-[14px] font-[600] shadow-[0_10px_30px_-18px_rgba(0,0,0,0.45)] md:left-6 md:top-6 md:text-[15px]">
                  Oi! Eu sou a Tina.
                </p>
              </figure>
            </Reveal>

            <div className="flex flex-col justify-center md:col-span-6 md:col-start-7">
              <Reveal>
                <p className="label text-steel">A cara da DT Log</p>
                <h3 className="destaque mt-4 text-[clamp(3rem,7vw,6.5rem)] font-[600] leading-[0.9] tracking-[-0.045em]">Tina</h3>
                <p className="mt-6 max-w-[42ch] text-[17px] leading-relaxed text-graphite">
                  A embaixadora digital da DT Log. É ela quem apresenta os lançamentos, as notícias e as promoções da
                  marca, explicando cada detalhe de um jeito simples, didático e bem-humorado — porque escolher óculos
                  também pode ser divertido.
                </p>
                <p className="mt-4 max-w-[42ch] text-[17px] leading-relaxed text-graphite">
                  Nos lançamentos, a Tina aparece usando cada modelo, para você ver a armação no rosto antes de
                  escolher.
                </p>
              </Reveal>
            </div>
          </div>
        )}

        <div className="mt-14 md:mt-16">
          <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-ink/10 pb-4">
            <p className="text-[15px] font-[600]">{v.shelf}</p>
            <p className="label text-steel">
              {ready === slots.length ? (
                <>
                  <span className="md:hidden">Toque em “Ver na Tina”</span>
                  <span className="hidden md:inline">Passe o cursor ou toque em “Ver na Tina”</span>
                </>
              ) : ready > 0
                  ? `${ready} de ${slots.length} publicados`
                  : "Estrutura pronta · produtos em cadastro"}
            </p>
          </div>
          <ul
            className={`no-scrollbar -mx-[var(--gutter)] flex snap-x snap-mandatory scroll-px-[var(--gutter)] gap-3 overflow-x-auto overflow-y-hidden px-[var(--gutter)] pb-2 md:mx-0 md:grid md:gap-5 md:overflow-visible md:px-0 ${
              slots.length === 4 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3"
            }`}
          >
            {slots.map((s, i) => (
              <Reveal as="li" key={s.id} delay={0.08 * i} className="w-[80vw] shrink-0 snap-start xs:w-[70vw] md:w-auto">
                <LaunchCard index={i} label={v.item} tag={v.tag} product={s.product} frame={s.frame} tina={s.tina} />
              </Reveal>
            ))}
          </ul>
          {ready === 0 && (
            <p className="mt-5 max-w-[60ch] text-[13px] leading-relaxed text-steel">
              Os cards acima mostram a estrutura da vitrine. Nome, preço, fotografia da armação e a foto da Tina com o
              modelo entram assim que cada {v.item} for cadastrado.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
