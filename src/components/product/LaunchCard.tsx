"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { Product, ProductImage } from "@/types/catalog";
import { categoryName } from "@/data/categories";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { SwatchRow } from "@/components/ui/Swatches";
import { IconGlasses, IconUser } from "@/components/icons/Icons";
import { effectivePrice } from "@/lib/catalog";
import { formatPrice, pad2 } from "@/lib/format";
import { cn } from "@/lib/cn";

/** Silhueta abstrata (não é a Tina): marca o lugar da foto que ainda está em produção. */
function ModelSilhouette({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 240" className={className} fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <path d="M100 38c-22 0-38 17-38 40 0 26 15 46 38 46s38-20 38-46c0-23-16-40-38-40Z" />
      <path d="M134 60c14 4 24 18 22 40-2 16-8 30-4 44" strokeLinecap="round" />
      <path d="M40 240c4-48 28-78 60-82 32 4 56 34 60 82" />
      <rect x="68" y="72" width="27" height="18" rx="7" />
      <rect x="105" y="72" width="27" height="18" rx="7" />
      <path d="M95 79c3-2 7-2 10 0M62 78h6M132 78h6" strokeLinecap="round" />
    </svg>
  );
}

interface LaunchCardProps {
  index: number;
  /** Nome do espaço enquanto não há produto: "lançamento" ou "destaque". */
  label?: string;
  /** Selo do canto quando há foto da armação mas o produto ainda não está cadastrado. */
  tag?: string;
  /** Foto real da armação, usada enquanto o produto não está cadastrado. */
  frame?: ProductImage;
  product?: Product;
  tina?: ProductImage;
}

/**
 * Card de lançamento (referência: Warby Parker "recém-chegados").
 * Hover (ou toque em "Ver na Tina") troca a foto da armação pela Tina usando
 * EXATAMENTE o mesmo óculos. Sem produto/foto, mostra a estrutura sinalizada.
 * As duas fotos carregam junto com a página (arquivos pequenos, já prontos): quando a
 * pessoa chega à vitrine ou passa o cursor, a imagem já está lá.
 */
export function LaunchCard({ index, label = "lançamento", tag, product, frame, tina }: LaunchCardProps) {
  const [touchOn, setTouchOn] = useState(false);
  const n = pad2(index + 1);
  const pack = product?.images.find((i) => i.kind !== "modelo") ?? product?.images[0] ?? frame;
  const model = tina ?? product?.tina;
  const href = product ? `/produto/${product.slug}` : undefined;
  const name = product?.name ?? `${label.charAt(0).toUpperCase()}${label.slice(1)} ${n}`;
  const price = product ? effectivePrice(product) : null;

  return (
    <article
      className={cn("group/card relative flex h-full flex-col overflow-hidden bg-mist", touchOn && "is-tina")}
      data-tina={touchOn ? "on" : "off"}
    >
      {/* Camadas de imagem */}
      <div className="relative aspect-[4/3.3] w-full overflow-hidden">
        {/* 1. Armação */}
        <div className="absolute inset-0 grid place-items-center p-8 transition-[transform,opacity] duration-[900ms] ease-[var(--ease-expo)] group-hover/card:scale-95 group-hover/card:opacity-0 group-[.is-tina]/card:scale-95 group-[.is-tina]/card:opacity-0">
          {pack ? (
            <Image src={pack.src} alt={pack.alt} fill loading="eager" sizes="(max-width: 768px) 80vw, 25vw" className="object-contain p-6" />
          ) : (
            <span className="flex flex-col items-center gap-3 text-silver">
              <IconGlasses size={88} strokeWidth={0.9} />
              <span className="label text-steel">Fotografia do {label} {n}</span>
            </span>
          )}
        </div>

        {/* 2. Tina usando o mesmo óculos (revelação de baixo para cima) */}
        <div className="absolute inset-0 [clip-path:inset(100%_0_0_0)] transition-[clip-path] duration-[900ms] ease-[var(--ease-expo)] group-hover/card:[clip-path:inset(0_0_0_0)] group-[.is-tina]/card:[clip-path:inset(0_0_0_0)]">
          {model ? (
            <Image
              src={model.src}
              alt={model.alt}
              fill
              loading="eager"
              sizes="(max-width: 768px) 80vw, 25vw"
              className="scale-110 object-cover object-top transition-transform duration-[1400ms] ease-[var(--ease-expo)] group-hover/card:scale-100 group-[.is-tina]/card:scale-100"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-ink px-6 text-center text-paper">
              <ModelSilhouette className="h-28 w-28 text-paper/50" />
              <p className="font-serif text-[22px] italic leading-tight">Tina com o {label} {n}</p>
              <p className="label text-paper/50">Fotografia em produção</p>
            </div>
          )}
        </div>

        {/* Ações do topo */}
        <div className="absolute inset-x-3 top-3 z-10 flex items-center justify-between md:inset-x-4 md:top-4">
          {product ? (
            <FavoriteButton slug={product.slug} name={product.name} className="h-9 w-9" />
          ) : (
            <span className="label rounded-full bg-paper/80 px-3 py-2 text-[10px] text-graphite backdrop-blur">
              {frame && tag ? tag : "Estrutura"}
            </span>
          )}
          <button
            type="button"
            onClick={() => setTouchOn((v) => !v)}
            aria-pressed={touchOn}
            className="flex h-9 items-center gap-1.5 rounded-full bg-paper px-3.5 text-[12px] font-[560] transition-colors hover:bg-ink hover:text-paper"
          >
            <IconUser size={14} />
            {touchOn ? "Ver armação" : "Ver na Tina"}
          </button>
        </div>
      </div>

      {/* Informações */}
      <div className="flex flex-1 flex-col px-5 pb-5 pt-4 md:px-6 md:pb-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            {product && <p className="label mb-1.5 text-steel">{categoryName(product.category)}</p>}
            <h3 className="truncate font-serif text-[26px] leading-none">
              {href ? (
                <Link href={href} className="after:absolute after:inset-0 after:z-0">{name}</Link>
              ) : (
                name
              )}
            </h3>
          </div>
          <p className={cn("tabular shrink-0 text-[14px] font-[600]", price == null && "font-[400] text-steel")}>{formatPrice(price)}</p>
        </div>
        <div className="mt-3 h-4">{product && <SwatchRow colors={product.colors} />}</div>
        <div className="relative z-10 mt-5">
          {href ? (
            <Link
              href={href}
              className="flex h-11 w-full items-center justify-center rounded-full border border-ink/70 text-[13px] font-[560] transition-colors duration-300 hover:bg-ink hover:text-paper"
            >
              Ver detalhes e comprar
            </Link>
          ) : (
            <span className="flex h-11 w-full items-center justify-center rounded-full border border-ink/15 text-[13px] font-[560] text-steel">
              {frame ? "Detalhes em breve" : "Em breve"}
            </span>
          )}
        </div>
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left scale-x-0 bg-signal transition-transform duration-700 ease-[var(--ease-expo)] group-hover/card:scale-x-100 group-[.is-tina]/card:scale-x-100"
      />
    </article>
  );
}
