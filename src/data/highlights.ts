import type { LaunchSlot } from "./launches";
import { highlightFiles } from "./highlight-files";

/**
 * Vitrine de destaques da home: armações que estão vendendo bastante, segundo a
 * DT Log (fotos enviadas em 2026-12-11; no mesmo dia a DT Log pediu para tirar a
 * foto do óculos de sol de lente escura — mesma armação do destaque 02 — e a da
 * Tina apontando, guardadas em assets-originais/destaques/fora-do-site/). Cada destaque tem a foto real da
 * armação e a da Tina usando essa mesma armação (pares conferidos pelo
 * formato e pela cor). Nome, marca e preço ainda não foram informados: o card
 * mostra "Destaque 0N" e "Preço para lojistas" até a DT Log enviar.
 *
 * Originais em assets-originais/destaques/; scripts/preparar-destaques.py gera
 * as versões do site e highlight-files.ts.
 */
function slot(id: string, frameAlt: string, tinaAlt: string): LaunchSlot {
  const f = highlightFiles[id];
  return {
    id,
    frame: { ...f.frame, alt: frameAlt, kind: "packshot" },
    tina: { ...f.tina, alt: tinaAlt, kind: "modelo" },
  };
}

export const highlightSlots: LaunchSlot[] = [
  slot(
    "destaque-01",
    "Armação estilo gatinho cinza translúcida com os cantos superiores pretos, vista de frente",
    "Tina, a embaixadora digital da DT Log, ajeitando no rosto a armação cinza translúcida com os cantos pretos",
  ),
  slot(
    "destaque-02",
    "Armação estilo gatinho preta brilhante, vista de frente",
    "Tina usando a armação gatinho preta, com a mão no queixo",
  ),
  slot(
    "destaque-03",
    "Armação de metal fina dourada, com plaquetas transparentes, vista de frente",
    "Tina usando a armação de metal fina, com a mão no queixo",
  ),
];
