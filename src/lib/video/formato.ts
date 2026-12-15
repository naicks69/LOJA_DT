import { useSyncExternalStore } from "react";
import { videosAv1 } from "@/data/videos-av1";

/**
 * Formato dos filmes do site (docs/PERFORMANCE.md).
 *
 * Cada filme existe em H.264 (toca em qualquer navegador) e, quando vale a pena, também em AV1: a
 * mesma imagem em cerca de metade dos bytes. O AV1 só é usado quando o aparelho declara que toca o
 * formato sem engasgar; em celular e tablet, só quando decodifica em hardware (sem gastar bateria
 * a mais). Na dúvida, H.264.
 */
export type FormatoDeVideo = "av1" | "h264";

/** AV1 perfil principal, 8 bits, nível 4.0 (até 1080p). */
export const TIPO_AV1 = 'video/mp4; codecs="av01.0.08M.08"';

export interface CapacidadeAv1 {
  /** Resposta de video.canPlayType(TIPO_AV1). */
  podeTocar: string;
  /** navigator.mediaCapabilities.decodingInfo, quando o navegador tem. */
  info?: { supported: boolean; smooth: boolean; powerEfficient: boolean } | null;
  /** Tela de toque (celular/tablet): exige decodificação econômica. */
  toque: boolean;
}

/** Decisão pura (testável): AV1 só com resposta "probably" e, se houver, a confirmação do aparelho. */
export function escolherFormato(c: CapacidadeAv1): FormatoDeVideo {
  if (c.podeTocar !== "probably") return "h264";
  if (!c.info) return c.toque ? "h264" : "av1";
  if (!c.info.supported || !c.info.smooth) return "h264";
  if (c.toque && !c.info.powerEfficient) return "h264";
  return "av1";
}

/** Endereço do filme no formato escolhido (o AV1, se existir; senão o H.264 de sempre). */
export function fonteDoVideo(src: string, formato: FormatoDeVideo | null, mapa: Record<string, string> = videosAv1): string | undefined {
  if (!formato) return undefined;
  if (formato === "h264") return src;
  return mapa[src.split("?")[0]] ?? src;
}

let formato: FormatoDeVideo | null = null;
let iniciado = false;
const ouvintes = new Set<() => void>();

function definir(f: FormatoDeVideo) {
  formato = f;
  ouvintes.forEach((o) => o());
}

/** Decide uma vez por visita (a resposta do aparelho não muda). */
function decidir() {
  if (iniciado || typeof window === "undefined") return;
  iniciado = true;
  try {
    const podeTocar = document.createElement("video").canPlayType(TIPO_AV1);
    const toque = window.matchMedia("(pointer: coarse)").matches;
    const mc = navigator.mediaCapabilities;
    if (podeTocar !== "probably" || !mc?.decodingInfo) {
      definir(escolherFormato({ podeTocar, toque }));
      return;
    }
    mc.decodingInfo({ type: "file", video: { contentType: TIPO_AV1, width: 1920, height: 1080, bitrate: 1_500_000, framerate: 24 } })
      .then((info) => definir(escolherFormato({ podeTocar, toque, info })))
      .catch(() => definir("h264"));
  } catch {
    definir("h264");
  }
}

/** Formato a usar; `null` no servidor e até o aparelho responder (alguns milissegundos). */
export function useFormatoDeVideo(): FormatoDeVideo | null {
  return useSyncExternalStore(
    (cb) => {
      ouvintes.add(cb);
      decidir();
      return () => ouvintes.delete(cb);
    },
    () => formato,
    () => null,
  );
}

/**
 * Economia de dados: o visitante ligou "economizar dados" no navegador ou está numa conexão 2G.
 * Nesses casos os filmes não são baixados sozinhos; fica a primeira imagem de cada um (o pôster).
 */
export function conexaoEconomica(): boolean {
  if (typeof navigator === "undefined") return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || c.effectiveType === "2g" || c.effectiveType === "slow-2g");
}

const nada = () => () => {};
/** `conexaoEconomica()` como gancho: `false` no servidor e na hidratação. */
export const useConexaoEconomica = () => useSyncExternalStore(nada, conexaoEconomica, () => false);
