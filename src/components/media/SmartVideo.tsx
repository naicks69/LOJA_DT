"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { preload } from "react-dom";
import { useHydrated, useIsMobile, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";
import { fonteDoVideo, useConexaoEconomica, useFormatoDeVideo } from "@/lib/video/formato";
import { usePaginaCarregada } from "@/lib/carregamento";

export interface SmartVideoHandle {
  el: HTMLVideoElement | null;
}

/**
 * Vídeo otimizado: sem áudio, carrega só perto da tela e depois do resto da página, pausa fora dela,
 * escolhe a versão mobile em telas pequenas e o formato mais leve que o aparelho
 * toca bem (AV1 ou H.264), e não inicia sozinho quando o visitante prefere
 * movimento reduzido. Com "economizar dados" ou em 2G, fica o pôster.
 */
export const SmartVideo = forwardRef<
  SmartVideoHandle,
  {
    src: string;
    srcMobile?: string;
    poster?: string;
    className?: string;
    loop?: boolean;
    /** Carrega imediatamente (primeira dobra). */
    eager?: boolean;
    /** Controlado externamente: quando false, pausa. */
    active?: boolean;
    autoPlay?: boolean;
    label: string;
    onEnded?: () => void;
    onTime?: (t: number, d: number) => void;
    rootMargin?: string;
  }
>(function SmartVideo(
  { src, srcMobile, poster, className, loop = true, eager, active = true, autoPlay = true, label, onEnded, onTime, rootMargin = "300px" },
  ref,
) {
  const v = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(!!eager);
  const [visible, setVisible] = useState(!!eager);
  const [buffering, setBuffering] = useState(false);
  // Vídeo que não carregou (rede, arquivo): o indicador para de girar e fica o pôster — nada de
  // "carregando" eterno. A falha é relatada pelo monitoramento (src/instrumentation-client.ts).
  const [falhou, setFalhou] = useState(false);
  const isMobile = useIsMobile();
  const hydrated = useHydrated();
  const reduced = usePrefersReducedMotion();
  const formato = useFormatoDeVideo();
  const economica = useConexaoEconomica();
  // O arquivo do filme só começa a baixar depois do resto da página (texto, estilo, JavaScript): até lá
  // aparece o pôster. Na primeira dobra, o pôster vem com prioridade alta.
  const carregada = usePaginaCarregada();
  if (eager && poster) preload(poster, { as: "image", fetchPriority: "high" });
  useImperativeHandle(ref, () => ({ el: v.current }), []);

  useEffect(() => {
    const el = v.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setNear(true);
        setVisible(e.intersectionRatio > 0.05);
      },
      { rootMargin, threshold: [0, 0.05, 0.25] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);

  const source = hydrated && near && carregada && !economica ? fonteDoVideo(isMobile && srcMobile ? srcMobile : src, formato) : undefined;

  // O play acompanha a chegada do `src`: antes dele, um play() falha sem nova tentativa (o filme ficava
  // parado no pôster).
  useEffect(() => {
    const el = v.current;
    if (!el || !source) return;
    if (active && visible && autoPlay && !reduced) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [active, visible, autoPlay, reduced, source]);

  return (
    <div className={cn("relative", className)}>
      <video
        ref={v}
        className="h-full w-full object-cover"
        muted
        playsInline
        loop={loop}
        preload={eager ? "auto" : near ? "metadata" : "none"}
        poster={poster}
        aria-label={label}
        disablePictureInPicture
        onEnded={onEnded}
        onWaiting={() => !falhou && setBuffering(true)}
        onPlaying={() => {
          setBuffering(false);
          setFalhou(false);
        }}
        onCanPlay={() => setBuffering(false)}
        onError={() => {
          setBuffering(false);
          setFalhou(true);
        }}
        onTimeUpdate={onTime ? (e) => onTime(e.currentTarget.currentTime, e.currentTarget.duration || 0) : undefined}
        src={source}
      />
      {buffering && active && (
        <span className="pointer-events-none absolute bottom-4 right-4 h-5 w-5 animate-spin-slow rounded-full border-[1.5px] border-ink/15 border-t-signal" aria-hidden="true" />
      )}
    </div>
  );
});
