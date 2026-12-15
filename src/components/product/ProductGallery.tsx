"use client";

import { Foto as Image } from "@/components/media/Foto";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { ProductImage } from "@/types/catalog";
import { ProductImagePlaceholder } from "./ProductCard";
import { cn } from "@/lib/cn";

/** Galeria da página de produto. Sem fotos, mostra o espaço reservado — nunca imagem genérica. */
export function ProductGallery({ images, name, demo }: { images: ProductImage[]; name: string; demo?: boolean }) {
  const [i, setI] = useState(0);
  const current = images[i];

  if (!images.length) {
    return (
      <div className="@container grid gap-3 sm:grid-cols-2">
        <div className="relative h-[min(calc(100svh-8rem),90cqw)] overflow-hidden rounded-[22px] bg-mist sm:col-span-2">
          <ProductImagePlaceholder label={demo ? "Fotografias reais entram aqui · demonstração" : "Fotografias em breve"} />
        </div>
        {["Vista lateral", "Detalhe"].map((t) => (
          <div key={t} className="hidden aspect-square place-items-center rounded-[22px] border border-dashed border-ink/15 sm:grid">
            <span className="label text-[10px] text-steel">{t}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 md:flex-row-reverse">
      <div className="@container flex-1">
        <div className="relative h-[min(calc(100svh-8rem),90cqw)] overflow-hidden rounded-[22px] bg-mist">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={current.src}
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <Image
                src={current.src}
                alt={current.alt}
                fill
                priority={i === 0}
                sizes="(max-width: 1024px) 100vw, 55vw"
                className={current.kind === "modelo" ? "object-cover" : "object-contain p-8"}
              />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      {images.length > 1 && (
        <ul className="no-scrollbar flex gap-2 overflow-x-auto md:w-20 md:flex-col" aria-label={`Fotos de ${name}`}>
          {images.map((img, idx) => (
            <li key={img.src} className="shrink-0">
              <button
                type="button"
                onClick={() => setI(idx)}
                aria-label={`Ver foto ${idx + 1}: ${img.alt}`}
                aria-current={idx === i}
                className={cn(
                  "relative block h-20 w-20 overflow-hidden rounded-[12px] bg-mist ring-1 transition-[box-shadow]",
                  idx === i ? "ring-ink" : "ring-transparent hover:ring-ink/30",
                )}
              >
                <Image src={img.src} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
