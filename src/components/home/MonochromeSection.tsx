"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { LensPanel, LensStage, useLensState } from "./LensExperience";
import { ConstructionPanel, ConstructionStage, useConstructionState } from "./ConstructionExperience";
import { RevealWords, Reveal } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

const ease = [0.16, 1, 0.3, 1] as const;

const OPTIONS = [
  { id: "lentes", label: "Tecnologia das lentes", short: "Lentes", title: "A luz muda a lente." },
  { id: "construcao", label: "Qualidade e construção", short: "Construção", title: "Cada encaixe, à vista." },
] as const;
type OptionId = (typeof OPTIONS)[number]["id"];

/**
 * Lançamento especial — Coleção Monocromática.
 * Somente DUAS formas de exploração, alternadas sem recarregar a página.
 */
export function MonochromeExplorer({ compactIntro = false }: { compactIntro?: boolean }) {
  const [option, setOption] = useState<OptionId>("lentes");
  const stageRef = useRef<HTMLDivElement>(null);
  const near = useInView(stageRef, { margin: "400px 0px", once: true });
  const visible = useInView(stageRef, { amount: 0.35 });
  const lens = useLensState();
  const build = useConstructionState();
  const current = OPTIONS.find((o) => o.id === option)!;

  const onKeyTabs = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = option === "lentes" ? "construcao" : "lentes";
    setOption(next);
    document.getElementById(`mono-tab-${next}`)?.focus();
  };

  return (
    <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-14">
      {/* Mídia (referência: imagem grande arredondada à esquerda) */}
      <Reveal className="lg:col-span-7" y={40}>
        <div
          ref={stageRef}
          id="mono-panel"
          role="tabpanel"
          aria-labelledby={`mono-tab-${option}`}
          className="relative aspect-[4/3.4] overflow-hidden rounded-[22px] bg-mist sm:aspect-[16/11] md:rounded-[28px]"
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={option}
              className="absolute inset-0"
              initial={{ clipPath: "inset(0 0 0 100% round 28px)", scale: 1.04 }}
              animate={{ clipPath: "inset(0 0 0 0% round 28px)", scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.5, delay: 0.35 } }}
              transition={{ duration: 1.05, ease }}
            >
              {option === "lentes" ? (
                <LensStage state={lens} inView={near} />
              ) : (
                <ConstructionStage state={build} inView={visible} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Reveal>

      {/* Painel (referência: título + seletor em pílula + texto curto) */}
      <div className="lg:col-span-5">
        <Reveal y={20}>
          <p className="label text-steel">Explore a coleção</p>
          <div
            role="tablist"
            aria-label="Formas de explorar a Coleção Monocromática"
            onKeyDown={onKeyTabs}
            className="mt-5 inline-flex rounded-full bg-mist p-1"
          >
            {OPTIONS.map((o) => (
              <button
                key={o.id}
                id={`mono-tab-${o.id}`}
                role="tab"
                type="button"
                aria-selected={option === o.id}
                aria-controls="mono-panel"
                tabIndex={option === o.id ? 0 : -1}
                onClick={() => setOption(o.id)}
                className={cn(
                  "relative h-11 rounded-full px-5 text-[13px] font-[560] transition-colors duration-300 sm:px-6 sm:text-[14px]",
                  option === o.id ? "text-paper" : "text-graphite hover:text-ink",
                )}
              >
                {option === o.id && (
                  <motion.span layoutId="mono-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 420, damping: 36 }} />
                )}
                <span className="relative hidden sm:inline">{o.label}</span>
                <span className="relative sm:hidden">{o.short}</span>
              </button>
            ))}
          </div>
        </Reveal>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={option}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.55, ease }}
            className="mt-8"
          >
            <h3 className="stretch-semi text-[28px] font-[600] leading-[1] tracking-[-0.03em] md:text-[36px]">{current.title}</h3>
            <div className="mt-5">{option === "lentes" ? <LensPanel state={lens} /> : <ConstructionPanel state={build} />}</div>
          </motion.div>
        </AnimatePresence>
        {!compactIntro && (
          <div className="mt-10">
            <ButtonLink href="/colecao-monocromatica" variant="outline">Conhecer a coleção</ButtonLink>
          </div>
        )}
      </div>
    </div>
  );
}

export function MonochromeSection() {
  return (
    <section id="monocromatica" aria-labelledby="mono-title" className="relative z-10 bg-paper pb-24 pt-20 md:pb-36 md:pt-32">
      <div className="container-dt">
        <div className="grid gap-6 md:grid-cols-12 md:items-end">
          <div className="md:col-span-12">
            <Reveal>
              <p className="label flex items-center gap-2 text-signal">
                <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Lançamento especial
              </p>
            </Reveal>
            <h2 id="mono-title" className="mt-5">
              <RevealWords as="p" text="Coleção" className="font-serif text-[clamp(2.2rem,5vw,4.5rem)] italic leading-[0.9] text-graphite" />
              <RevealWords
                as="p"
                text="Monocromática"
                delay={0.12}
                className="stretch-wide text-[clamp(2.6rem,9.6vw,9.6rem)] font-[640] leading-[0.86] tracking-[-0.055em]"
              />
            </h2>
          </div>
          <Reveal className="md:col-span-5 md:col-start-8 lg:col-span-4 lg:col-start-9" delay={0.2}>
            <p className="max-w-[38ch] text-[16px] leading-relaxed text-graphite">
              Duas formas de explorar a nova coleção: a luz que transforma as lentes e os detalhes que constroem cada
              armação.
            </p>
          </Reveal>
        </div>
        <div className="mt-14 md:mt-20">
          <MonochromeExplorer />
        </div>
      </div>
    </section>
  );
}
