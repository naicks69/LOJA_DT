"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { motion, useScroll, useTransform } from "motion/react";
import { heroFilm } from "@/data/media";
import { useHydrated, usePortrait, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { fonteDoVideo, useConexaoEconomica, useFormatoDeVideo } from "@/lib/video/formato";
import { usePaginaCarregada } from "@/lib/carregamento";

/** Frases que se alternam no título — perguntas e sugestões, sem afirmar nada sobre vendas. */
const SLOGANS = [
  "Qual delas é a sua?",
  "Talvez seja esta.",
  "Você ainda não sabe, mas já escolheu.",
  "Uma delas já é sua.",
] as const;
const SLOGAN_MS = 7000; // tempo de cada frase na tela — calmo, para sugerir sem pressionar

/**
 * Primeira dobra: um único filme contínuo (montado por scripts/montar-hero.mjs) em tela
 * cheia — passa por trás do menu e da legenda mínima, centralizada sobre a parte de baixo.
 */
export function Hero() {
  const [paused, setPaused] = useState(false);
  // O filme só aparece quando está tocando de fato: até lá fica a foto do primeiro quadro (abaixo).
  // No Safari do iPhone, ao começar a carregar o filme o pôster do <video> some e sobrava só o cinza.
  const [rodando, setRodando] = useState(false);
  const [slogan, setSlogan] = useState(0);
  const [naTela, setNaTela] = useState(true);
  const reduced = usePrefersReducedMotion();
  const portrait = usePortrait();
  const hydrated = useHydrated();
  // O filme (o arquivo mais pesado da página) começa a baixar depois do resto da primeira dobra, no
  // formato mais leve que o aparelho toca bem; até lá aparece o pôster, que é o primeiro quadro dele.
  // Com "economizar dados" ligado ou em 2G, fica só o pôster (docs/PERFORMANCE.md).
  const formato = useFormatoDeVideo();
  const carregada = usePaginaCarregada();
  const economica = useConexaoEconomica();
  const filme = hydrated && carregada && !economica ? fonteDoVideo(portrait ? heroFilm.srcMobile : heroFilm.src, formato) : undefined;

  const section = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const visible = useRef(true);
  const pausedRef = useRef(paused);

  // Pôster (primeiro quadro do filme) com prioridade máxima: é a primeira imagem que aparece.
  preload(heroFilm.poster, { as: "image", fetchPriority: "high", media: "(orientation: landscape)" });
  preload(heroFilm.posterMobile, { as: "image", fetchPriority: "high", media: "(orientation: portrait)" });

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  const filmY = useTransform(scrollYProgress, [0, 1], ["0%", "14%"]);
  const captionOpacity = useTransform(scrollYProgress, [0, 0.35], [1, 0]);
  const captionY = useTransform(scrollYProgress, [0, 0.35], [0, -24]);

  /** Reproduz só quando não está pausado e o hero está na tela. */
  const sync = useCallback(() => {
    const v = video.current;
    if (!v) return;
    if (!pausedRef.current && visible.current) v.play().catch(() => {});
    else v.pause();
  }, []);

  // Movimento reduzido: o filme fica parado no primeiro quadro até o visitante pedir.
  useEffect(() => {
    if (reduced) setPaused(true);
  }, [reduced]);

  useEffect(() => {
    pausedRef.current = paused;
    sync();
  }, [paused, sync]);

  // O título troca de frase junto com o filme; com movimento reduzido (filme parado no primeiro
  // quadro) fica só a primeira frase.
  // Fora da tela o filme pausa e as frases também: nada fica recalculando a página enquanto o hero não aparece.
  useEffect(() => {
    if (paused || !naTela) return;
    const id = window.setInterval(() => setSlogan((i) => (i + 1) % SLOGANS.length), SLOGAN_MS);
    return () => window.clearInterval(id);
  }, [paused, naTela]);

  // Fora da tela, o filme pausa (economia de bateria e dados).
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      visible.current = e.isIntersecting;
      setNaTela(e.isIntersecting);
      sync();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [sync]);

  return (
    <section
      ref={section}
      aria-label="Armações em exposição"
      // Altura: a tela inteira com as barras do navegador recolhidas (lvh) mais --hero-extra (só no
      // iPhone/iPad, globals.css): no celular o filme vai até a borda de baixo também com a barra de
      // endereço aberta por cima dele, então a primeira tela mostra só o filme, como no computador.
      // No computador lvh = svh = altura da janela e --hero-extra = 0.
      className="hero-altura relative min-h-[560px] overflow-hidden"
      style={{ backgroundColor: heroFilm.stage }}
    >
      {/* O filme ocupa a primeira dobra inteira, sem máscara, com o menu (transparente) e a
          legenda por cima: nos trechos de longe as bordas já são o cinza da seção; nos de perto,
          a peça é cortada pela borda da tela, como uma foto. Paisagem: 1920×1080 | retrato: 720×1560 (proporção
          do celular: no retrato cada cena aparece inteira na largura da tela). */}
      <motion.div className="absolute inset-0" style={reduced ? undefined : { y: filmY }}>
        {/* Primeiro quadro do filme como foto, já no HTML: aparece assim que a página abre (antes do
            JavaScript e do filme) e fica por baixo até o filme estar tocando. Com movimento reduzido ou
            "economizar dados" é o que fica na tela. */}
        <picture aria-hidden="true">
          <source media="(orientation: portrait)" srcSet={heroFilm.posterMobile} />
          <img
            src={heroFilm.poster}
            alt=""
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-[50%_46%] portrait:object-center"
          />
        </picture>
        <video
          ref={video}
          className={`relative h-full w-full object-cover object-[50%_46%] transition-opacity duration-300 portrait:object-center ${rodando ? "opacity-100" : "opacity-0"}`}
          muted
          loop
          playsInline
          preload="auto"
          src={filme}
          onLoadedData={sync}
          onPlaying={() => setRodando(true)}
          onEmptied={() => setRodando(false)} // troca de arquivo (ex.: girar o celular): a foto volta até o novo tocar
          disablePictureInPicture
          aria-label={`Armações em exposição, de longe e em detalhes de perto, em sequência: ${heroFilm.pieces.join(", ")}`}
        />
      </motion.div>

      {/* Legenda mínima, centralizada sobre a parte de baixo do filme. A distância da base soma a
          altura das barras do navegador (100lvh − 100svh) e o --hero-extra: ela fica acima da barra
          de endereço quando a barra está aberta, no mesmo lugar em que ficava antes. */}
      <motion.div
        className="absolute inset-x-0 bottom-[calc(clamp(3.25rem,9svh,5.5rem)+100lvh-100svh+var(--hero-extra))] z-10 px-6 text-center"
        style={reduced ? undefined : { opacity: captionOpacity, y: captionY }}
      >
        {/* Entrada em CSS (globals.css): começa no primeiro desenho da página, sem esperar o JavaScript */}
        <div className="entrada-legenda">
          {/* Todas as frases ocupam a mesma célula da grade: a altura é a da mais longa, então a
              troca não empurra o resto da legenda. Leitores de tela ouvem só a primeira, fixa. */}
          <h1 className="stretch-semi grid items-end justify-items-center text-[clamp(0.9rem,1.2vw,1.15rem)] font-[640] uppercase leading-[1.08] tracking-[0.015em] text-ink">
            <span className="sr-only">{SLOGANS[0]}</span>
            {SLOGANS.map((frase, i) => {
              const ativa = i === slogan;
              const saindo = i === (slogan - 1 + SLOGANS.length) % SLOGANS.length;
              return (
                <span
                  key={frase}
                  aria-hidden="true"
                  className={`col-start-1 row-start-1 text-balance transition-[opacity,transform] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
                    // A que sai some depressa; a próxima entra devagar, logo depois — sem duas frases
                    // legíveis ao mesmo tempo.
                    ativa ? "duration-[1100ms] delay-[350ms]" : "duration-[450ms]"
                  }`}
                  style={{
                    opacity: ativa ? 1 : 0,
                    transform: ativa ? "none" : `translateY(${saindo ? "-0.3em" : "0.3em"})`,
                  }}
                >
                  {frase}
                </span>
              );
            })}
          </h1>
          <p className="mt-3.5 flex items-center justify-center gap-3 text-[11px] font-[540] uppercase tracking-[0.18em] text-ink/65 md:text-[12px]">
            <span>Grau</span>
            <span aria-hidden="true" className="h-3 w-px bg-ink/35" />
            <span>Solar</span>
          </p>
        </div>
      </motion.div>

    </section>
  );
}
