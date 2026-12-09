"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Product } from "@/types/catalog";
import { getBrand } from "@/data/brands";
import { categories } from "@/data/categories";
import { ProductGallery } from "./ProductGallery";
import { FrameMeasures } from "./FrameMeasures";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { Swatch } from "@/components/ui/Swatches";
import { Button } from "@/components/ui/Button";
import { IconBag, IconChevronDown, IconMinus, IconPlus } from "@/components/icons/Icons";
import { useCart, MAX_QTY } from "@/store/cart";
import { useUI } from "@/store/ui";
import { effectivePrice, isPurchasable } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";

function Accordion({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-ink/10">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between py-5 text-left text-[15px] font-[600]"
      >
        {title}
        <IconChevronDown size={18} className={cn("transition-transform duration-500 ease-[var(--ease-expo)]", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="pb-6 text-[14px] leading-relaxed text-graphite">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Spec({ rows }: { rows: [string, string | undefined][] }) {
  const shown = rows.filter((r): r is [string, string] => !!r[1]);
  if (!shown.length) return null;
  return (
    <dl className="divide-y divide-ink/10">
      {shown.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 py-2.5">
          <dt className="text-steel">{k}</dt>
          <dd className="text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const availabilityText: Record<Product["availability"], string> = {
  disponivel: "Disponível",
  "sob-encomenda": "Sob encomenda",
  indisponivel: "Indisponível no momento",
};

export function ProductDetail({ product }: { product: Product }) {
  const brand = getBrand(product.brand);
  const [colorId, setColorId] = useState(product.colors[0]?.id);
  const color = product.colors.find((c) => c.id === colorId);
  const variantsForColor = useMemo(() => product.variants.filter((v) => !colorId || v.colorId === colorId), [product.variants, colorId]);
  const sizes = variantsForColor.filter((v) => v.size);
  const [sku, setSku] = useState<string | undefined>(undefined);
  const variant = variantsForColor.find((v) => v.sku === sku) ?? variantsForColor[0];
  const [qty, setQty] = useState(1);
  const add = useCart((s) => s.add);
  const { setCart, toast, bumpCart } = useUI();

  const unitPrice = variant?.price ?? effectivePrice(product);
  const purchasable = isPurchasable(product) && !!variant?.available;
  const maxQty = variant?.stock != null ? Math.max(1, Math.min(variant.stock, MAX_QTY)) : MAX_QTY;
  const images = color?.images?.length ? color.images : product.images;

  const onAdd = () => {
    if (!variant) return;
    add(
      {
        productId: product.id,
        slug: product.slug,
        sku: variant.sku,
        name: product.name,
        brand: brand?.name ?? product.brand,
        colorName: color?.name,
        colorHex: color?.hex,
        image: images[0]?.src,
        unitPrice: product.demo ? null : unitPrice,
        demo: product.demo,
        maxQty: variant.stock != null ? maxQty : undefined,
      },
      qty,
    );
    bumpCart();
    toast({
      message: product.demo ? "Item de demonstração adicionado — não pode ser comprado" : "Adicionado ao carrinho",
    });
    setCart(true);
  };

  const cats = product.categories.map((c) => categories.find((x) => x.slug === c)?.name).filter(Boolean).join(" · ");
  const f = product.frame;
  const l = product.lens;

  return (
    <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-14 xl:gap-20">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <ProductGallery images={images} name={product.name} demo={product.demo} />
      </div>

      <div>
        {product.demo && (
          <div role="note" className="mb-6 rounded-[16px] bg-ink p-4 text-[13px] leading-relaxed text-paper/80">
            <strong className="font-[600] text-paper">Página de demonstração.</strong> Este item mostra a estrutura da página
            de produto. Não é um produto à venda: não tem fotografia, preço, estoque nem características reais.
          </div>
        )}

        <div className="flex items-start justify-between gap-4">
          <div>
            {brand && (
              <Link href={`/marcas/${brand.slug}`} className="label link-line text-steel hover:text-ink">
                {brand.name}
              </Link>
            )}
            <h1 className="stretch-semi mt-3 text-[clamp(2rem,4vw,3.4rem)] font-[600] leading-[0.95] tracking-[-0.04em]">{product.name}</h1>
            <p className="mt-3 text-[12px] text-steel">
              Ref. {product.code}
              {cats && <> · {cats}</>}
            </p>
          </div>
          <FavoriteButton slug={product.slug} name={product.name} className="h-11 w-11 shrink-0 border border-ink/10" />
        </div>

        <div className="mt-6 flex items-baseline gap-3">
          <p className={cn("tabular text-[24px]", unitPrice == null ? "text-steel" : "font-[600]")}>{formatPrice(product.demo ? null : unitPrice)}</p>
          {product.compareAtPrice != null && unitPrice != null && product.compareAtPrice > unitPrice && (
            <p className="tabular text-[15px] text-steel line-through">{formatPrice(product.compareAtPrice)}</p>
          )}
        </div>

        {product.colors.length > 0 && (
          <fieldset className="mt-8">
            <legend className="text-[13px]">
              <span className="font-[600]">Cor</span>
              {color && <span className="text-steel"> · {color.name}</span>}
            </legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {product.colors.map((c) => (
                <label key={c.id} className="cursor-pointer" title={c.name}>
                  <input
                    type="radio"
                    name="cor"
                    value={c.id}
                    checked={c.id === colorId}
                    onChange={() => {
                      setColorId(c.id);
                      setSku(undefined);
                    }}
                    className="peer sr-only"
                  />
                  <span className="grid h-11 w-11 place-items-center rounded-full ring-1 ring-ink/10 transition-[box-shadow] peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-signal">
                    <Swatch color={c.hex} size={30} />
                  </span>
                  <span className="sr-only">{c.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {sizes.length > 0 && (
          <fieldset className="mt-6">
            <legend className="text-[13px] font-[600]">Tamanho</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {sizes.map((v) => (
                <label key={v.sku} className="cursor-pointer">
                  <input
                    type="radio"
                    name="tamanho"
                    value={v.sku}
                    checked={variant?.sku === v.sku}
                    disabled={!v.available}
                    onChange={() => setSku(v.sku)}
                    className="peer sr-only"
                  />
                  <span className="flex h-11 min-w-14 items-center justify-center rounded-full border border-ink/15 px-4 text-[13px] font-[560] peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-disabled:opacity-40 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-signal">
                    {v.size}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <p className="mt-6 flex items-center gap-2 text-[13px]">
          <span className={cn("h-2 w-2 rounded-full", purchasable ? "bg-ink" : "bg-silver")} />
          {product.demo
            ? "Demonstração · não disponível para compra"
            : unitPrice == null
              ? "Preço a definir · compra liberada quando o preço for publicado"
              : availabilityText[product.availability]}
        </p>

        <div className="mt-6 flex gap-3">
          <div className="flex h-14 items-center rounded-full border border-ink/15" role="group" aria-label="Quantidade">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
              aria-label="Diminuir quantidade"
              className="grid h-14 w-12 place-items-center disabled:opacity-30"
            >
              <IconMinus size={16} />
            </button>
            <span className="tabular w-6 text-center text-[15px] font-[600]" aria-live="polite">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
              disabled={qty >= maxQty}
              aria-label="Aumentar quantidade"
              className="grid h-14 w-12 place-items-center disabled:opacity-30"
            >
              <IconPlus size={16} />
            </button>
          </div>
          {product.demo ? (
            <Button size="lg" variant="outline" className="flex-1" onClick={onAdd}>
              <IconBag size={18} /> Testar carrinho
            </Button>
          ) : (
            <Button size="lg" className="flex-1" onClick={onAdd} disabled={!purchasable}>
              <IconBag size={18} /> {purchasable ? "Adicionar ao carrinho" : "Indisponível"}
            </Button>
          )}
        </div>
        {product.demo && (
          <p className="mt-3 text-[12px] leading-relaxed text-steel">
            “Testar carrinho” adiciona o item de demonstração para você conferir o carrinho. Ele não segue para pagamento.
          </p>
        )}
        <p className="mt-4 text-[12px] leading-relaxed text-steel">
          Prazos e valores de entrega são calculados no checkout, após a integração com o serviço de entrega.
        </p>

        <div className="mt-10 border-t border-ink/10">
          {(product.description || product.features?.length) && (
            <Accordion title="Descrição" defaultOpen>
              {product.description && <p>{product.description}</p>}
              {!!product.features?.length && (
                <ul className="mt-4 space-y-2">
                  {product.features.map((x) => (
                    <li key={x} className="flex gap-3">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-signal" />
                      {x}
                    </li>
                  ))}
                </ul>
              )}
            </Accordion>
          )}
          {f && (f.material || f.formato || f.aro || f.peso) && (
            <Accordion title="Armação">
              <Spec rows={[["Material", f.material], ["Formato", f.formato], ["Aro", f.aro], ["Peso", f.peso]]} />
            </Accordion>
          )}
          {l && (l.tipo || l.protecao || l.tratamentos?.length || l.polarizada != null || l.fotossensivel != null) && (
            <Accordion title="Lentes">
              <Spec
                rows={[
                  ["Tipo", l.tipo],
                  ["Proteção", l.protecao],
                  ["Tratamentos", l.tratamentos?.join(", ")],
                  ["Polarizada", l.polarizada == null ? undefined : l.polarizada ? "Sim" : "Não"],
                  ["Fotossensível", l.fotossensivel == null ? undefined : l.fotossensivel ? "Sim" : "Não"],
                ]}
              />
            </Accordion>
          )}
          <Accordion title="Medidas">
            <FrameMeasures measures={f?.medidas} />
          </Accordion>
        </div>
      </div>
    </div>
  );
}
