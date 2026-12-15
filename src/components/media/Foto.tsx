import Image, { getImageProps, type ImageProps } from "next/image";
import { preload } from "react-dom";
import { avifLoader, temAvif } from "@/lib/image-loader";

/**
 * Foto do site (troca direta do next/image). Quando a foto tem versões AVIF prontas, vira um <picture>:
 * o navegador que entende AVIF baixa a versão AVIF (cerca de 30% menor, mesma imagem); os outros ficam
 * com a WebP de sempre. Larguras, `sizes`, carregamento sob demanda (lazy) e dimensões são os mesmos do
 * next/image, então nada muda no layout. Ver docs/PERFORMANCE.md.
 */
export function Foto(props: ImageProps) {
  const src = typeof props.src === "string" ? props.src : null;
  if (!src || props.unoptimized || !temAvif(src)) return <Image {...props} />;

  const { props: img } = getImageProps(props);
  const { props: avif } = getImageProps({ ...props, loader: avifLoader });
  // Foto principal da página (priority/preload): pede a versão AVIF com prioridade, como o next/image
  // faz com a WebP. Navegadores sem AVIF ignoram esse aviso e seguem pelo <img>.
  if (props.priority || props.preload) {
    preload(avif.src, { as: "image", type: "image/avif", imageSrcSet: avif.srcSet, imageSizes: avif.sizes, fetchPriority: "high" });
  }
  return (
    <picture style={{ display: "contents" }}>
      <source type="image/avif" srcSet={avif.srcSet} sizes={avif.sizes} />
      <img {...img} />
    </picture>
  );
}
