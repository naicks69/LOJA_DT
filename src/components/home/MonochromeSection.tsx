"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Foto as Image } from "@/components/media/Foto";
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, type AnimationPlaybackControls } from "motion/react";
import { monoColors, type MonoColor } from "@/data/media";
import { Reveal } from "@/components/ui/Reveal";
import { Button, ButtonLink } from "@/components/ui/Button";
import { IconSun } from "@/components/icons/Icons";
import { LensBadge, LensCanvas, LensControl, preloadFrames, retryFrames, statusOf, useFramesFailed, useFramesLoaded, type LensStatus } from "@/components/home/LensTest";
import { useHydrated, useIsMobile, useMediaQuery, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { fonteDoVideo, useConexaoEconomica, useFormatoDeVideo } from "@/lib/video/formato";
import { usePaginaCarregada } from "@/lib/carregamento";
import { cn } from "@/lib/cn";
import { useUI } from "@/store/ui";

const CROSSFADE_MS = 700;
const ease = [0.16, 1, 0.3, 1] as const;
const inOut = [0.65, 0, 0.35, 1] as const;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Segundo do filme da cor `i` para a posição `p` (0 = lente clara, 1 = lente escura) do teste. */
const timeAt = (i: number, p: number) => {
  const { from, to } = monoColors[i].lensTest;
  return from + (to - from) * p;
};

const framesFor = (c: MonoColor, mobile: boolean) => (mobile ? c.lensTest.framesMobile : c.lensTest.frames);

/**
 * Coleção Fotossensível (até 2026-12-11 chamada "Monocromática") — uma só vitrine (referência: "Explore the Tech" da Gentle Monster):
 * filme grande à esquerda; à direita, título curto, as cores e um texto sobre a lente.
 *
 * Os filmes das três cores ficam empilhados. Trocar a cor leva o filme novo para o MESMO segundo
 * do anterior (módulo a duração dele) e cruza as imagens: nada recomeça. Sem controles de vídeo.
 * Fora da tela, o filme pausa; com movimento reduzido, fica parado no primeiro quadro.
 *
 * Teste virtual (pedido da DT Log, 2026-12-11; ver LensTest.tsx): "Testar virtualmente" para o filme
 * e mostra, sobre ele, os quadros reais do trecho em que a lente escurece. A linha que se arrasta
 * fica FORA do filme — no painel ao lado (computador) ou logo abaixo dele (celular/tablet).
 * Ao abrir, uma demonstração leva a lente do claro ao escuro e de volta (some ao primeiro toque;
 * não roda com movimento reduzido). As cores trocam no meio do teste, mantendo a posição.
 */
export function MonochromeExplorer({
  cta = { href: "/colecao-fotossensivel", label: "Conhecer a coleção" },
}: {
  cta?: { href: string; label: string };
}) {
  const [active, setActive] = useState(0);
  const [near, setNear] = useState(false);
  const [testing, setTesting] = useState(false);
  const [touched, setTouched] = useState(false);
  const [pct, setPct] = useState(0);
  const [status, setStatus] = useState<LensStatus>("sem-sol");
  // Filmes que já podem baixar por inteiro: o da cor escolhida e os que a pessoa "mirou" (cursor ou foco
  // na amostra, ou toque). Os outros baixam só o começo (metadata), o bastante para a troca no mesmo segundo.
  const [aquecidos, setAquecidos] = useState<ReadonlySet<number>>(() => new Set([0]));
  const formato = useFormatoDeVideo();
  const economica = useConexaoEconomica();
  const carregada = usePaginaCarregada();
  const light = useMotionValue(0);
  const stage = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLDivElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const swatches = useRef<(HTMLButtonElement | null)[]>([]);
  const visible = useRef(false);
  const activeRef = useRef(0);
  const testingRef = useRef(false);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const lastLight = useRef(0);
  const rising = useRef(true);
  const seekTimer = useRef<number | undefined>(undefined);
  const reduced = usePrefersReducedMotion();
  const isMobile = useIsMobile();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const hydrated = useHydrated();
  const stageId = useId();
  const setLensTest = useUI((s) => s.setLensTest);

  const color = monoColors[active];
  const frameSet = framesFor(color, isMobile);
  const loaded = useFramesLoaded(frameSet, testing);
  const failed = useFramesFailed(frameSet, testing);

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

  /** Leva o filme (parado, por baixo dos quadros) ao mesmo ponto: ao sair do teste, nada salta. */
  const alignVideo = useCallback(() => {
    const i = activeRef.current;
    const v = videos.current[i];
    if (v) v.currentTime = timeAt(i, light.get());
  }, [light]);

  useMotionValueEvent(light, "change", (v) => {
    if (Math.abs(v - lastLight.current) > 0.0005) rising.current = v > lastLight.current;
    lastLight.current = v;
    const p = Math.round(v * 100);
    setPct(p);
    setStatus(statusOf(p, rising.current));
    // Um só ajuste do filme quando a linha para (durante o arraste só os quadros mudam)
    window.clearTimeout(seekTimer.current);
    seekTimer.current = window.setTimeout(alignVideo, 160);
  });

  useEffect(() => () => window.clearTimeout(seekTimer.current), []);

  // No celular e no tablet o controle fica embaixo do filme, perto do canto do "voltar ao topo"
  useEffect(() => {
    setLensTest(testing && !isDesktop);
    return () => setLensTest(false);
  }, [testing, isDesktop, setLensTest]);

  const stopAnim = () => {
    anim.current?.stop();
    anim.current = null;
  };

  /** Arraste ou teclado: a posição vai direto para onde a pessoa pôs. */
  const userSet = (v: number) => {
    stopAnim();
    setTouched(true);
    light.set(clamp01(v));
  };

  /** Botões "Sem sol" / "Sob o sol": a linha corre até a ponta, passando pelos quadros. */
  const go = (target: 0 | 1) => {
    stopAnim();
    setTouched(true);
    if (reduced) {
      light.set(target);
      return;
    }
    anim.current = animate(light, target, { duration: 0.5 + 1.3 * Math.abs(target - light.get()), ease: inOut });
  };

  // Demonstração ao abrir: claro → escuro → claro, quando todos os quadros da cor chegaram
  const allLoaded = loaded >= frameSet.count;
  useEffect(() => {
    if (!testing || touched || reduced || !allLoaded) return;
    let cancelled = false;
    const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
    (async () => {
      await wait(450);
      if (cancelled) return;
      anim.current = animate(light, 1, { duration: 2.4, ease: inOut });
      await anim.current;
      if (cancelled) return;
      await wait(800);
      if (cancelled) return;
      anim.current = animate(light, 0, { duration: 1.8, ease: inOut });
      await anim.current;
    })();
    return () => {
      cancelled = true;
    };
  }, [testing, touched, reduced, allLoaded, light]);

  const warmUp = () => preloadFrames(frameSet);

  const startTest = () => {
    // Quadros da cor escolhida primeiro; as outras cores vêm logo atrás
    preloadFrames(frameSet);
    monoColors.forEach((c) => preloadFrames(framesFor(c, isMobile)));
    testingRef.current = true;
    stopAnim();
    light.set(0);
    lastLight.current = 0;
    setTouched(false);
    setTesting(true);
    videos.current.forEach((v) => v?.pause());
    alignVideo();
    // Traz o filme (e, no celular, o controle logo abaixo dele) para a tela. A ancoragem de rolagem
    // do navegador fica desligada por um instante: senão, ao entrar o controle acima do botão, ela
    // desce a página para manter o botão no lugar e o filme sai da tela. A rolagem espera o controle
    // entrar (a animação de altura mede a página e devolve a rolagem ao ponto de antes).
    const root = document.documentElement;
    root.style.overflowAnchor = "none";
    window.setTimeout(() => {
      const el = stage.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const behavior: ScrollBehavior = reduced ? "instant" : "smooth";
        if (!isDesktop && (r.top < 64 || r.top > window.innerHeight * 0.3)) {
          window.scrollTo({ top: window.scrollY + r.top - 84, behavior });
        } else if (isDesktop && (r.top < 64 || r.bottom > window.innerHeight)) {
          el.scrollIntoView({ block: "center", behavior });
        }
      }
      window.setTimeout(() => (root.style.overflowAnchor = ""), 1000);
    }, 80);
  };

  const stopTest = () => {
    stopAnim();
    window.clearTimeout(seekTimer.current);
    alignVideo();
    testingRef.current = false;
    setTesting(false);
    sync(); // o filme segue dali mesmo
  };

  const aquecer = (i: number) => setAquecidos((a) => (a.has(i) ? a : new Set(a).add(i)));

  const choose = (i: number) => {
    aquecer(i);
    if (i === activeRef.current) return;
    const from = videos.current[activeRef.current];
    const to = videos.current[i];
    if (testingRef.current) {
      // No teste, a cor nova aparece no mesmo ponto da linha (os quadros dela cruzam com os da anterior)
      activeRef.current = i;
      setActive(i);
      alignVideo();
      return;
    }
    const t = from?.currentTime ?? 0;
    if (to) {
      const seek = () => {
        to.currentTime = to.duration ? t % to.duration : t;
      };
      if (to.readyState >= 1) seek();
      else to.addEventListener("loadedmetadata", seek, { once: true });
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

  const control = (className?: string) => (
    <LensControl
      light={light}
      pct={pct}
      status={status}
      loading={Math.min(1, loaded / frameSet.count)}
      failed={failed}
      total={frameSet.count}
      onRetry={() => retryFrames(frameSet)}
      sliderRef={slider}
      onUserSet={userSet}
      onGo={go}
      onExit={stopTest}
      controls={stageId}
      className={className}
    />
  );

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
            aria-label={
              testing
                ? `Teste virtual da lente, cor ${color.label.toLowerCase()}: ${status === "sob-o-sol" ? "lente escura, sob o sol" : status === "sem-sol" ? "lente clara, sem sol" : "lente em transição"}`
                : `Filme da Coleção Fotossensível, cor ${color.label.toLowerCase()}: ${color.piece}`
            }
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
                preload={!near ? "none" : aquecidos.has(i) ? "auto" : "metadata"}
                // No teste o pôster sai: um filme que ainda não tocou mostraria o pôster em vez do quadro buscado
                poster={testing ? undefined : c.poster}
                src={hydrated && near && carregada && !economica ? fonteDoVideo(isMobile ? c.srcMobile : c.src, formato) : undefined}
                onLoadedData={i === active ? sync : undefined}
                aria-hidden="true"
              />
            ))}

            {/* Quadros reais do trecho em que a lente escurece */}
            <AnimatePresence>
              {testing && (
                <motion.div
                  key="quadros"
                  className="absolute inset-0"
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.45, ease }}
                >
                  {monoColors.map((c, i) => (
                    <LensCanvas key={c.id} set={framesFor(c, isMobile)} light={light} active={i === active} />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <AnimatePresence>
            {testing && (
              <motion.div key="selo" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.4, ease }}>
                <LensBadge light={light} label={color.label} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Celular e tablet: o controle fica logo abaixo do filme */}
        <AnimatePresence initial={false}>
          {testing && !isDesktop && (
            <motion.div
              key="controle-abaixo"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.5, ease }}
              className="overflow-hidden"
            >
              {control("mt-4")}
            </motion.div>
          )}
        </AnimatePresence>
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
        <p className="destaque mt-8 text-[22px] leading-none">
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
              onPointerEnter={() => aquecer(i)}
              onFocus={() => aquecer(i)}
              onTouchStart={() => aquecer(i)}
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

        {/* Computador: no teste, o controle ocupa o lugar do texto, ao lado do filme */}
        <AnimatePresence mode="wait" initial={false}>
          {testing && isDesktop ? (
            <motion.div
              key="controle"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.45, ease }}
              className="mt-7 w-full max-w-[29rem]"
            >
              {control()}
            </motion.div>
          ) : (
            <motion.div
              key="texto"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.45, ease }}
              className="flex flex-col items-center"
            >
              <p className="mt-8 max-w-[42ch] text-pretty text-[15.5px] leading-relaxed text-graphite md:text-[16px]">
                Lentes fotocromáticas, nas três cores: em contato com os raios ultravioleta (UV), escurecem; em ambientes
                fechados ou sem UV, clareiam de volta. Os mesmos óculos servem dentro e fora, sem precisar trocar. Na
                armação, nada de aro: hastes trabalhadas e detalhes em metal.
              </p>
              <p className="mt-5 text-[16px] font-[600] text-ink">A cor, você escolhe. A luz, a lente resolve.</p>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href={cta.href} variant="outline">
            {cta.label}
          </ButtonLink>
          <Button
            variant="solid"
            onClick={testing ? stopTest : startTest}
            onPointerEnter={warmUp}
            onFocus={warmUp}
            aria-controls={stageId}
          >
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
