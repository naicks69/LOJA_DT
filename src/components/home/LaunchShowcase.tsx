import Image from "next/image";
import { launchSlots } from "@/data/launches";
import { tinaReference } from "@/data/media";
import { getProductBySlug } from "@/lib/catalog";
import { LaunchCard } from "@/components/product/LaunchCard";
import { Reveal, RevealWords } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";

const steps = [
  { n: "01", t: "A armação em destaque", d: "Cada lançamento aparece primeiro sozinho, com a fotografia real do modelo." },
  { n: "02", t: "Passe o cursor ou toque", d: "No computador, passe o mouse sobre o card. No celular, toque em “Ver na Tina”." },
  { n: "03", t: "A Tina com o mesmo óculos", d: "A apresentação muda e revela a Tina usando exatamente aquela armação." },
];

/**
 * Lançamentos com a modelo Tina (referências: Nike para a campanha, Warby Parker
 * para a troca produto → pessoa). A foto de referência da Tina só aparece na
 * apresentação dela — nunca como se já estivesse usando um lançamento.
 */
export function LaunchShowcase({ showIntro = true }: { showIntro?: boolean }) {
  const slots = launchSlots.map((s) => ({ ...s, product: s.productSlug ? getProductBySlug(s.productSlug) : undefined }));
  const ready = slots.filter((s) => s.product).length;

  return (
    <section id="lancamentos" aria-labelledby="lancamentos-title" className="relative bg-paper py-24 md:py-36">
      <div className="container-dt">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Reveal>
              <p className="label flex items-center gap-2 text-steel">
                <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Lançamentos
              </p>
            </Reveal>
            <RevealWords
              id="lancamentos-title"
              text="Recém-chegados, vistos na Tina."
              accent={["Tina"]}
              className="stretch-semi mt-5 max-w-[14ch] text-[clamp(2.3rem,6vw,5.4rem)] font-[600] leading-[0.94] tracking-[-0.045em]"
            />
          </div>
          <Reveal delay={0.1}>
            <ButtonLink href="/lancamentos" variant="outline" size="sm">
              Ver todos os lançamentos
            </ButtonLink>
          </Reveal>
        </div>

        {showIntro && (
          <div className="mt-14 grid gap-8 md:mt-20 md:grid-cols-12 md:gap-10">
            <Reveal className="md:col-span-5" amount={0.15}>
              <figure>
                <div className="relative aspect-[4/5] overflow-hidden rounded-[22px] bg-mist md:aspect-[2/2.6] md:rounded-[28px]">
                  <Image
                    src={tinaReference.src}
                    alt="Tina, modelo da DT Eyewear — imagem de referência"
                    fill
                    sizes="(max-width: 768px) 92vw, 40vw"
                    className="object-cover object-[50%_18%]"
                  />
                  <span className="label absolute left-4 top-4 rounded-full bg-paper/85 px-3 py-2 text-[10px] text-graphite backdrop-blur">
                    Imagem de referência
                  </span>
                </div>
                <figcaption className="mt-3 text-[12px] leading-relaxed text-steel">
                  Imagem de referência da modelo. As fotografias da Tina com cada lançamento estão em produção.
                </figcaption>
              </figure>
            </Reveal>

            <div className="flex flex-col justify-center md:col-span-6 md:col-start-7">
              <Reveal>
                <p className="label text-steel">Quem apresenta</p>
                <h3 className="mt-4 font-serif text-[clamp(3rem,7vw,6.5rem)] italic leading-[0.9]">Tina</h3>
                <p className="mt-6 max-w-[42ch] text-[17px] leading-relaxed text-graphite">
                  A modelo que apresenta os lançamentos da DT Eyewear. Cada novidade vem acompanhada de uma fotografia
                  dela usando aquele mesmo modelo, para você ver a armação no rosto antes de escolher.
                </p>
              </Reveal>
              <ol className="mt-10 divide-y divide-ink/10 border-y border-ink/10">
                {steps.map((s, i) => (
                  <Reveal as="li" key={s.n} delay={0.08 * i} className="grid grid-cols-[3rem_1fr] gap-4 py-5">
                    <span className="tabular text-[13px] font-[600] text-signal">{s.n}</span>
                    <span>
                      <span className="block text-[16px] font-[600]">{s.t}</span>
                      <span className="mt-1 block text-[14px] leading-relaxed text-steel">{s.d}</span>
                    </span>
                  </Reveal>
                ))}
              </ol>
            </div>
          </div>
        )}

        <div className="mt-16 md:mt-24">
          <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-ink/10 pb-4">
            <p className="text-[15px] font-[600]">Vitrine de lançamentos</p>
            <p className="label text-steel">
              {ready > 0 ? `${ready} de ${slots.length} publicados` : "Estrutura pronta · produtos em cadastro"}
            </p>
          </div>
          <ul className="no-scrollbar -mx-[var(--gutter)] flex snap-x snap-mandatory scroll-px-[var(--gutter)] gap-3 overflow-x-auto px-[var(--gutter)] pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0">
            {slots.map((s, i) => (
              <Reveal as="li" key={s.id} delay={0.08 * i} className="w-[80vw] shrink-0 snap-start xs:w-[70vw] md:w-auto">
                <LaunchCard index={i} product={s.product} tina={s.tina} />
              </Reveal>
            ))}
          </ul>
          {ready === 0 && (
            <p className="mt-5 max-w-[60ch] text-[13px] leading-relaxed text-steel">
              Os cards acima mostram a estrutura da vitrine. Nome, preço, fotografia da armação e a foto da Tina com o
              modelo entram assim que cada lançamento for cadastrado.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
