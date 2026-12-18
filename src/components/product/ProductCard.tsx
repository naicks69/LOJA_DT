"use client";

import { Foto as Image } from "@/components/media/Foto";
import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/types/catalog";
import { categoryName } from "@/data/categories";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { Swatch } from "@/components/ui/Swatches";
import { IconGlasses } from "@/components/icons/Icons";
import { effectivePrice } from "@/lib/catalog-rules";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";
import { precoParaLoja, useLoja } from "@/store/loja";

/** Espaço reservado quando o produto ainda não tem fotografia (nunca foto genérica). */
export function ProductImagePlaceholder({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn("flex h-full w-full flex-col items-center justify-center gap-3 text-silver", className)}>
      <IconGlasses size={72} strokeWidth={0.9} />
      <span className="label text-center text-[10px] text-steel">{label}</span>
    </div>
  );
}

/**
 * Card do catálogo (referência Ray-Ban): troca de cor nas amostras e segunda
 * foto ao passar o mouse, quando houver.
 */
export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const [colorId, setColorId] = useState(product.colors[0]?.id);
  const color = product.colors.find((c) => c.id === colorId);
  const imgs = color?.images?.length ? color.images : product.images;
  const [a, b] = imgs;
  const href = `/produto/${product.slug}`;
  const price = effectivePrice(product);
  // Preço só para a loja com login (src/store/loja.ts); visitante vê "Preço para lojistas".
  const loja = useLoja();
  const daLoja = product.demo ? null : precoParaLoja(loja, product.id);
  const textoPreco =
    product.demo && price == null
      ? "Demonstração"
      : daLoja?.tipo === "preco"
        ? formatPrice(daLoja.reais)
        : daLoja?.tipo === "sem-preco"
          ? "Indisponível agora"
          : daLoja?.tipo === "fora"
            ? "Preço não carregou"
            : formatPrice(price);
  const comPreco = daLoja?.tipo === "preco" || price != null;

  return (
    <article className="group/pc relative flex flex-col">
      <div className="relative aspect-[4/4.6] overflow-hidden rounded-[14px] bg-mist sm:aspect-[4/3.6] sm:rounded-[18px]">
        {a ? (
          <>
            <Image
              src={a.src}
              alt={a.alt}
              fill
              priority={priority}
              sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
              className={cn("object-contain p-6 transition-[opacity,transform] duration-700 ease-[var(--ease-expo)] group-hover/pc:scale-[1.04]", b && "group-hover/pc:opacity-0")}
            />
            {b && (
              <Image
                src={b.src}
                alt=""
                fill
                sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
                className="object-cover opacity-0 transition-opacity duration-700 ease-[var(--ease-expo)] group-hover/pc:opacity-100"
              />
            )}
          </>
        ) : (
          <ProductImagePlaceholder
            className="pt-10 [&_svg]:h-14 [&_svg]:w-14 sm:pt-0 sm:[&_svg]:h-[72px] sm:[&_svg]:w-[72px]"
            label={product.demo ? "Sem fotografia · demonstração" : "Fotografia em breve"}
          />
        )}

        <div className="absolute inset-x-2.5 top-2.5 z-10 flex items-start justify-between gap-2 sm:inset-x-3 sm:top-3">
          <div className="flex flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:gap-1.5">
            {product.demo && (
              <span className="label rounded-full bg-ink px-2 py-1 text-[8px] text-paper sm:px-2.5 sm:py-1.5 sm:text-[9px]">Demonstração</span>
            )}
            {product.isLaunch && (
              <span className="label rounded-full bg-signal px-2 py-1 text-[8px] text-paper sm:px-2.5 sm:py-1.5 sm:text-[9px]">Lançamento</span>
            )}
          </div>
          <FavoriteButton slug={product.slug} name={product.name} className="h-9 w-9" />
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-4">
        <p className="label text-[10px] text-steel">{categoryName(product.category)}</p>
        <h3 className="mt-1.5 text-[15px] font-[560] leading-snug">
          <Link href={href} className="after:absolute after:inset-0 after:z-0 focus-visible:outline-none">
            {product.name}
          </Link>
        </h3>
        <p className={cn("tabular mt-1 text-[14px]", comPreco ? "font-[600]" : "text-steel")}>{textoPreco}</p>
        {product.colors.length > 0 && (
          <div className="relative z-10 mt-3 flex items-center gap-1.5" role="radiogroup" aria-label={`Cores de ${product.name}`}>
            {product.colors.slice(0, 5).map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={c.id === colorId}
                aria-label={c.name}
                title={c.name}
                onClick={() => setColorId(c.id)}
                className={cn(
                  "grid h-6 w-6 place-items-center rounded-full ring-1 transition-[box-shadow] duration-300",
                  c.id === colorId ? "ring-ink" : "ring-transparent hover:ring-ink/30",
                )}
              >
                <Swatch color={c.hex} size={16} />
              </button>
            ))}
            {product.colors.length > 5 && <span className="text-[11px] text-steel">+{product.colors.length - 5}</span>}
          </div>
        )}
      </div>
    </article>
  );
}
