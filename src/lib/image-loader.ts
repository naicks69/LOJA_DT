import { imageVariants } from "../data/image-variants";

/** Caminho de uma versão pronta: <pasta>/_v/<nome>-<largura>-<hash>.webp */
export function variantPath(src: string, width: number, hash: string): string {
  return src.replace(/\/([^/]+)\.[a-z0-9]+$/i, (_, stem: string) => `/_v/${stem}-${width}-${hash}.webp`);
}

/**
 * Loader do next/image (next.config.ts → images.loaderFile).
 *
 * Antes, cada foto era otimizada no servidor na hora do pedido; no Render isso
 * levava de 6 a 13 segundos por foto e chegava a derrubar o site. Agora o loader
 * aponta para versões WebP já prontas (scripts/gerar-variantes-imagens.py),
 * servidas como arquivo estático com cache de um ano: a foto aparece na hora.
 *
 * Escolhe a menor versão com pelo menos a largura pedida. Se nenhuma serve, usa a
 * maior versão WebP de uma foto JPG/PNG, ou o próprio original quando ele já é
 * WebP (o original é sempre a maior). Foto sem versões: o original.
 * A qualidade é a das versões prontas (82; logos PNG sem perda), por isso o
 * parâmetro quality não muda o arquivo.
 */
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  const list = imageVariants[src];
  if (!list?.length) return src;
  const hit = list.find(([w]) => w >= width) ?? (/\.webp$/i.test(src) ? undefined : list[list.length - 1]);
  return hit ? variantPath(src, hit[0], hit[1]) : src;
}
