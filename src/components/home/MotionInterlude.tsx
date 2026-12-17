"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { interludeReel } from "@/data/media";
import { SmartVideo } from "@/components/media/SmartVideo";
import { RevealWords, Reveal } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { useIsMobile, usePrefersReducedMotion } from "@/hooks/useMediaQuery";

/**
 * "Em movimento" — storytelling em vídeo (referência Nike), com dois vídeos reais
 * (bordô com pingente e, desde 2026-12-17, a VDT KIDS cinza com hastes laranja).
 */
export function MotionInterlude() {
  const ref = useRef<HTMLElement>(null);
  const reduced = usePrefersReducedMotion();
  const mobile = useIsMobile();
  const still = reduced || mobile;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const yA = useTransform(scrollYProgress, [0, 1], ["8%", "-8%"]);
  const yB = useTransform(scrollYProgress, [0, 1], ["18%", "-14%"]);
  const scaleA = useTransform(scrollYProgress, [0.1, 0.5], [0.92, 1]);
  const [a, b] = interludeReel;

  return (
    <section ref={ref} aria-labelledby="movimento-title" className="relative overflow-hidden bg-ink pb-16 pt-20 text-paper md:pb-20 md:pt-24">
      <div className="container-dt">
        <div className="grid gap-6 md:grid-cols-12 md:items-end">
          <div className="md:col-span-8">
            <Reveal>
              <p className="label flex items-center gap-2 text-paper/60">
                <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Em movimento
              </p>
            </Reveal>
            <RevealWords
              id="movimento-title"
              text="Cada detalhe conta uma história."
              accent={["história"]}
              className="stretch-semi mt-5 text-[clamp(2.3rem,6vw,5.4rem)] font-[600] leading-[0.94] tracking-[-0.045em]"
            />
          </div>
          <Reveal className="md:col-span-4 md:col-start-9" delay={0.15}>
            <p className="max-w-[36ch] text-[16px] leading-relaxed text-paper/65">
              Pingentes, cores, rebites e ponteiras. As peças da DT Log se revelam de perto — gire, aproxime e
              descubra.
            </p>
          </Reveal>
        </div>

        <div className="mt-12 grid grid-cols-12 gap-3 md:mt-14 md:gap-5">
          <motion.figure className="@container col-span-12 md:col-span-7" style={still ? undefined : { y: yA, scale: scaleA }}>
            <SmartVideo
              src={a.src}
              srcMobile={a.srcMobile}
              poster={a.poster}
              label={`${a.label}: ${a.detail}`}
              className="h-[min(calc(100svh-10rem),68.75cqw)] overflow-hidden rounded-[22px] bg-ink-2 md:h-[min(calc(100svh-10rem),75cqw)] md:rounded-[28px]"
            />
            <figcaption className="mt-4 flex items-baseline justify-between gap-4 text-[13px] text-paper/60">
              <span className="text-paper">{a.label}</span>
              <span>{a.detail}</span>
            </figcaption>
          </motion.figure>
          <motion.figure className="@container col-span-12 md:col-span-5 md:mt-10" style={still ? undefined : { y: yB }}>
            <SmartVideo
              src={b.src}
              srcMobile={b.srcMobile}
              poster={b.poster}
              label={`${b.label}: ${b.detail}`}
              className="h-[min(calc(100svh-10rem),125cqw)] overflow-hidden rounded-[22px] bg-ink-2 md:rounded-[28px] [&_video]:object-[50%_50%]"
            />
            <figcaption className="mt-4 flex items-baseline justify-between gap-4 text-[13px] text-paper/60">
              <span className="text-paper">{b.label}</span>
              <span>{b.detail}</span>
            </figcaption>
          </motion.figure>
        </div>

        <Reveal className="mt-12 flex flex-wrap items-center gap-4 md:mt-10">
          <ButtonLink href="/armacoes" variant="paper">Ver todas as armações</ButtonLink>
          <ButtonLink href="/lancamentos" variant="outline-paper">Lançamentos</ButtonLink>
        </Reveal>
      </div>
    </section>
  );
}
