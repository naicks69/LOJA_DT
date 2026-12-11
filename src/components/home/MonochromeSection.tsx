"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { monoColors } from "@/data/media";
import { Reveal } from "@/components/ui/Reveal";
import { Button, ButtonLink } from "@/components/ui/Button";
import { IconClose, IconDrag, IconSun } from "@/components/icons/Icons";
import { useHydrated, useIsMobile, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";

const CROSSFADE_MS = 700;
/** Margem da linha até a borda do filme, para o puxador nunca ficar cortado. */
const EDGE = 28;
const ease = [0.16, 1, 0.3, 1] as const;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Segundo do filme da cor `i` para a posição `p` (0 = lente clara, 1 = lente escura) da linha. */
const timeAt = (i: number, p: number) => {
  const { from, to } = monoColors[i].lensTest;
  return from + (to - from) * p;
};

const valueText = (p: number) =>
  p <= 0.04 ? "Lente clara, sem raios UV" : p >= 0.96 ? "Lente escura, com raios UV" : `Lente escurecendo: ${Math.round(p * 100)}%`;

/**
 * Coleção Fotossensível (até 2026-12-11 chamada "Monocromática") — uma só vitrine (referência: "Explore the Tech" da Gentle Monster):
 * filme grande à esquerda; à direita, título curto, as cores e um texto sobre a lente.
 *
 * Os filmes das três cores ficam empilhados. Trocar a cor leva o filme novo para o MESMO segundo
 * do anterior (módulo a duração dele) e cruza as imagens: nada recomeça. Sem controles de vídeo.
 * Fora da tela, o filme pausa; com movimento reduzido, fica parado no primeiro quadro.
 *
 * Teste virtual (pedido da DT Log, 2026-12-11): o botão "Testar virtualmente" para o filme e põe
 * uma linha sobre ele. Arrastar a linha para a direita percorre o trecho do filme em que a lente
 * escurece (`lensTest` em media.ts) — são os quadros reais do filme, nada é pintado por cima.
 * Funciona com mouse, toque (a rolagem vertical da página continua livre) e teclado (setas,
 * Home/End). As cores continuam trocáveis no teste, mantendo a posição da linha.
 */
export function MonochromeExplorer({
  cta = { href: "/colecao-fotossensivel", label: "Conhecer a coleção" },
}: {
  cta?: { href: string; label: string };
}) {
  const [active, setActive] = useState(0);
  const [near, setNear] = useState(false);
  const [testing, setTesting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [touched, setTouched] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLDivElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const pending = useRef<(number | null)[]>([]);
  const swatches = useRef<(HTMLButtonElement | null)[]>([]);
  const visible = useRef(false);
  const activeRef = useRef(0);
  const testingRef = useRef(false);
  const progressRef = useRef(0);
  const dragging = useRef(false);
  const reduced = usePrefersReducedMotion();
  const isMobile = useIsMobile();
  const hydrated = useHydrated();
  const stageId = useId();

  /** Toca só o filme da cor escolhida, e só com a vitrine na tela (no teste, o filme fica parado). */
  const sync = useCallback(() => {
    const v = videos.current[activeRef.current];
    if (!v) return;
    if (visible.current && !reduced && !testingRef.current) v.play().catch(() => {});
    else v.pause();
  }, [reduced]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setNear(true);
        visible.current = e.intersectionRatio > 0.1;
        sync();
      },
      { rootMargin: "400px 0px", threshold: [0, 0.1, 0.3] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [sync]);

  /** Busca o quadro sem enfileirar: enquanto um salto não termina, só o último pedido vale. */
  const seek = useCallback((i: number, t: number) => {
    const v = videos.current[i];
    if (!v) return;
    pending.current[i] = t;
    if (!v.seeking) v.currentTime = t;
  }, []);

  const onSeeked = (i: number) => {
    const v = videos.current[i];
    const t = pending.current[i];
    if (!v || t == null || !testingRef.current) return;
    if (Math.abs(v.currentTime - t) > 0.02) v.currentTime = t;
    else pending.current[i] = null;
  };

  const setP = useCallback(
    (p: number) => {
      const q = clamp01(p);
      progressRef.current = q;
      setProgress(q);
      seek(activeRef.current, timeAt(activeRef.current, q));
    },
    [seek],
  );

  const startTest = () => {
    testingRef.current = true;
    setTesting(true);
    setTouched(false);
    videos.current.forEach((v) => v?.pause());
    setP(0);
    // No celular o filme fica acima do botão: traz o filme para a tela
    const el = stage.current;
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 64 || r.bottom > window.innerHeight) {
        el.scrollIntoView({ block: "center", behavior: reduced ? "instant" : "smooth" });
      }
    }
    requestAnimationFrame(() => slider.current?.focus({ preventScroll: true }));
  };

  const stopTest = () => {
    testingRef.current = false;
    dragging.current = false;
    setTesting(false);
    pending.current = [];
    sync(); // o filme segue dali mesmo
  };

  const choose = (i: number) => {
    if (i === activeRef.current) return;
    const from = videos.current[activeRef.current];
    const to = videos.current[i];
    if (testingRef.current) {
      // No teste, a cor nova aparece no mesmo ponto da linha
      activeRef.current = i;
      setActive(i);
      seek(i, timeAt(i, progressRef.current));
      return;
    }
    const t = from?.currentTime ?? 0;
    if (to) {
      const go = () => {
        to.currentTime = to.duration ? t % to.duration : t;
      };
      if (to.readyState >= 1) go();
      else to.addEventListener("loadedmetadata", go, { once: true });
    }
    activeRef.current = i;
    setActive(i);
    sync();
    // O anterior para depois da fusão (se o visitante não voltou para ele).
    window.setTimeout(() => {
      if (activeRef.current !== i) return;
      videos.current.forEach((v, k) => k !== i && v?.pause());
    }, CROSSFADE_MS);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + monoColors.length) % monoColors.length;
    choose(next);
    swatches.current[next]?.focus();
  };

  /* ── Linha do teste: mouse, toque e teclado ── */
  const fromClientX = (x: number) => {
    const r = area.current?.getBoundingClientRect();
    if (!r) return;
    setP((x - r.left - EDGE) / Math.max(1, r.width - 2 * EDGE));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setTouched(true);
    fromClientX(e.clientX);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging.current) fromClientX(e.clientX);
  };

  const endDrag = () => {
    dragging.current = false;
  };

  const onSliderKey = (e: React.KeyboardEvent) => {
    let p = progressRef.current;
    switch (e.key) {
      case "ArrowRight":
      case "ArrowUp":
        p += 0.05;
        break;
      case "ArrowLeft":
      case "ArrowDown":
        p -= 0.05;
        break;
      case "PageUp":
        p += 0.2;
        break;
      case "PageDown":
        p -= 0.2;
        break;
      case "Home":
        p = 0;
        break;
      case "End":
        p = 1;
        break;
      case "Escape":
        e.preventDefault();
        stopTest();
        return;
      default:
        return;
    }
    e.preventDefault();
    setTouched(true);
    setP(p);
  };

  const color = monoColors[active];

  return (
    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
      {/* Filme (referência: imagem grande arredondada à esquerda) */}
      <Reveal className="@container lg:col-span-7" y={40}>
        <div
          id={stageId}
          className="relative h-[min(calc(100svh-7rem),85cqw)] overflow-hidden rounded-[22px] bg-mist sm:h-[min(calc(100svh-7rem),68.75cqw)] md:rounded-[28px]"
        >
          <div
            ref={stage}
            role="img"
            aria-label={`Filme da Coleção Fotossensível, cor ${color.label.toLowerCase()}: ${color.piece}`}
            className="absolute inset-0"
          >
            {monoColors.map((c, i) => (
              <video
                key={c.id}
                ref={(el) => {
                  videos.current[i] = el;
                }}
                className={cn(
                  "absolute inset-0 h-full w-full object-cover transition-opacity ease-out motion-reduce:transition-none",
                  i === active ? "opacity-100" : "opacity-0",
                )}
                style={{ transitionDuration: `${CROSSFADE_MS}ms` }}
                muted
                loop
                playsInline
                disablePictureInPicture
                preload={near ? "auto" : "none"}
                // No teste o pôster sai: um filme que ainda não tocou mostraria o pôster em vez do quadro buscado
                poster={testing ? undefined : c.poster}
                src={hydrated && near ? (isMobile ? c.srcMobile : c.src) : undefined}
                onLoadedData={i === active ? sync : undefined}
                onSeeked={() => onSeeked(i)}
                aria-hidden="true"
              />
            ))}
          </div>

          {/* Teste virtual: a linha que percorre o trecho em que a lente escurece */}
          <AnimatePresence>
            {testing && (
              <motion.div
                key="teste"
                ref={area}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                className="absolute inset-0 z-10 cursor-ew-resize touch-pan-y select-none"
              >
                <div
                  className="pointer-events-none absolute inset-y-0 w-0"
                  style={{ left: `calc(${EDGE}px + (100% - ${2 * EDGE}px) * ${progress})` }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 -left-px w-[2px] bg-paper shadow-[0_0_0_0.5px_rgba(11,11,12,0.12),0_0_22px_rgba(11,11,12,0.28)]"
                  />
                  <div
                    ref={slider}
                    role="slider"
                    tabIndex={0}
                    aria-label="Teste virtual da lente: arraste para a direita para escurecer"
                    aria-controls={stageId}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progress * 100)}
                    aria-valuetext={valueText(progress)}
                    onKeyDown={onSliderKey}
                    className="pointer-events-auto absolute left-0 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-paper text-ink shadow-[0_10px_30px_-10px_rgba(11,11,12,0.55)] outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2"
                  >
                    <motion.span
                      aria-hidden="true"
                      className="grid place-items-center"
                      animate={touched ? { x: 0 } : { x: [0, 5, 0, 5, 0] }}
                      transition={touched ? { duration: 0.2 } : { duration: 1.6, delay: 0.5, ease: "easeInOut" }}
                    >
                      <IconDrag size={20} />
                    </motion.span>
                  </div>
                </div>

                <AnimatePresence>
                  {!touched && (
                    <motion.p
                      key="dica"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.35, ease }}
                      className="pointer-events-none absolute left-4 top-4 rounded-full bg-ink/80 px-3.5 py-2 text-[12.5px] font-[560] text-paper backdrop-blur md:left-5 md:top-5 md:text-[13px]"
                    >
                      Arraste a linha para a direita
                    </motion.p>
                  )}
                </AnimatePresence>

                <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 text-[11.5px] font-[600] md:inset-x-5 md:bottom-5 md:text-[12.5px]">
                  <span className="rounded-full bg-paper/90 px-3 py-1.5 text-ink backdrop-blur">Sem UV · lente clara</span>
                  <span className="rounded-full bg-ink/80 px-3 py-1.5 text-paper backdrop-blur">Com UV · lente escura</span>
                </div>

                <button
                  type="button"
                  onClick={stopTest}
                  onPointerDown={(e) => e.stopPropagation()}
                  aria-label="Sair do teste virtual"
                  className="absolute right-3 top-3 grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-paper/90 text-ink backdrop-blur transition-colors hover:bg-ink hover:text-paper md:right-5 md:top-5"
                >
                  <IconClose size={16} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Reveal>

      {/* Painel (referência: título curto, seletor e texto, centralizados) */}
      <Reveal className="flex flex-col items-center text-center lg:col-span-5" y={20}>
        <p className="label flex items-center gap-2 text-signal">
          <span className="h-1.5 w-1.5 rounded-full bg-signal" /> Coleção Fotossensível
        </p>
        <h2 id="mono-title" className="stretch-semi mt-4 text-balance text-[clamp(1.6rem,2.5vw,2.15rem)] font-[600] leading-[1.05] tracking-[-0.03em]">
          A lente que acompanha a luz.
        </h2>

        {/* Cores (referência: nome + amostras redondas) */}
        <p className="mt-8 font-serif text-[22px] italic leading-none">
          {color.label}
        </p>
        <div role="radiogroup" aria-label="Cor" onKeyDown={onKey} className="mt-3 flex items-center gap-2">
          {monoColors.map((c, i) => (
            <button
              key={c.id}
              ref={(el) => {
                swatches.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={i === active}
              aria-label={c.label}
              tabIndex={i === active ? 0 : -1}
              onClick={() => choose(i)}
              className="group relative grid h-10 w-10 place-items-center rounded-full"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-[3px] rounded-full border transition-colors duration-300",
                  i === active ? "border-ink" : "border-transparent group-hover:border-ink/25",
                )}
              />
              <Image src={c.swatch} alt="" width={26} height={26} unoptimized className="h-[26px] w-[26px] rounded-full object-cover" />
            </button>
          ))}
        </div>

        <p className="mt-8 max-w-[42ch] text-pretty text-[15.5px] leading-relaxed text-graphite md:text-[16px]">
          Lentes fotocromáticas, nas três cores: em contato com os raios ultravioleta (UV), escurecem; em ambientes
          fechados ou sem UV, clareiam de volta. Os mesmos óculos servem dentro e fora, sem precisar trocar. Na armação,
          nada de aro: hastes trabalhadas e detalhes em metal.
        </p>
        <p className="mt-5 text-[16px] font-[600] text-ink">A cor, você escolhe. A luz, a lente resolve.</p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href={cta.href} variant="outline">
            {cta.label}
          </ButtonLink>
          <Button variant="solid" onClick={testing ? stopTest : startTest} aria-controls={stageId}>
            {testing ? (
              "Voltar ao filme"
            ) : (
              <>
                <IconSun size={17} /> Testar virtualmente
              </>
            )}
          </Button>
        </div>
      </Reveal>
    </div>
  );
}

export function MonochromeSection() {
  return (
    <section id="fotossensivel" aria-labelledby="mono-title" className="relative z-10 bg-paper py-16 md:py-20">
      <div className="container-dt">
        <MonochromeExplorer />
      </div>
    </section>
  );
}
