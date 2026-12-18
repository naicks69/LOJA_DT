"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Product } from "@/types/catalog";
import { catalogoDaCategoria, getCategory } from "@/data/categories";
import { ProductGallery } from "./ProductGallery";
import { FrameMeasures } from "./FrameMeasures";
import {
  BrandStory,
  FrameSpecs,
  LensSpecs,
  ProductCare,
  ProductDescription,
  ProductSpecs,
  temArmacao,
  temDescricao,
  temHistoriaDaMarca,
  temLentes,
} from "./ProductInfo";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { Swatch } from "@/components/ui/Swatches";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ProductQuickActions } from "./ProductQuickActions";
import { IconBag, IconChevronDown, IconChevronRight, IconMinus, IconPlus } from "@/components/icons/Icons";
import { useCart, MAX_QTY } from "@/store/cart";
import { useUI } from "@/store/ui";
import { precoParaLoja, useLoja } from "@/store/loja";
import { effectivePrice, isPurchasable } from "@/lib/catalog-rules";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";
import { CondicoesCompra } from "@/components/legal/Condicoes";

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

/**
 * Detalhe complementar: no celular vira uma linha que abre um painel inferior (a página fica curta e o
 * detalhe aparece inteiro, por cima, sem empurrar o botão de compra); do tablet para cima segue o acordeão.
 * As duas versões vêm no HTML e o CSS escolhe, para não trocar de layout depois da hidratação.
 */
function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="border-b border-ink/10 md:hidden">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-between py-5 text-left text-[15px] font-[600]"
        >
          {title}
          <IconChevronRight size={18} />
        </button>
        <BottomSheet open={open} onClose={() => setOpen(false)} title={title} closeLabel={`Fechar ${title.toLowerCase()}`}>
          <div className="py-5 text-[14px] leading-relaxed text-graphite">{children}</div>
        </BottomSheet>
      </div>
      <div className="hidden md:block">
        <Accordion title={title}>{children}</Accordion>
      </div>
    </>
  );
}

const availabilityText: Record<Product["availability"], string> = {
  disponivel: "Disponível",
  "sob-encomenda": "Sob encomenda",
  indisponivel: "Indisponível no momento",
};

export function ProductDetail({ product }: { product: Product }) {
  const category = getCategory(product.category);
  const categoryHref = catalogoDaCategoria(product.category);
  const [colorId, setColorId] = useState(product.colors[0]?.id);
  const color = product.colors.find((c) => c.id === colorId);
  const variantsForColor = useMemo(() => product.variants.filter((v) => !colorId || v.colorId === colorId), [product.variants, colorId]);
  const sizes = variantsForColor.filter((v) => v.size);
  const [sku, setSku] = useState<string | undefined>(undefined);
  const variant = variantsForColor.find((v) => v.sku === sku) ?? variantsForColor[0];
  const [qty, setQty] = useState(1);
  const add = useCart((s) => s.add);
  const { setCart, toast, bumpCart } = useUI();

  /** Preço da Tray para a loja com login (decisão de 2026-12-18: preço e compra só com login). */
  const loja = useLoja();
  const daLoja = product.demo ? null : precoParaLoja(loja, product.id);
  const precoDaLoja = daLoja?.tipo === "preco" ? daLoja.reais : null;
  const unitPrice = precoDaLoja ?? variant?.price ?? effectivePrice(product);
  /** Peça que a Tray deixa comprar, mas cujo preço só a loja com login vê. */
  const pecaNoAr = product.availability !== "indisponivel" && !!variant?.available;
  const purchasable = (isPurchasable(product) || (precoDaLoja != null && pecaNoAr)) && !!variant?.available;
  const soParaLojistas = !product.demo && unitPrice == null && pecaNoAr && daLoja?.tipo !== "sem-preco";
  const medidasNaFicha = !product.frame?.medidas && !!product.specs?.some((s) => s.label.startsWith("Tamanho"));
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
        brand: category?.name ?? product.category,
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

  const f = product.frame;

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

        {/* Marca e ações na mesma linha; o nome vem abaixo, com a largura toda (nome longo não empurra a tela). */}
        <div className="flex min-h-11 items-center justify-between gap-4">
          {category ? (
            <Link href={categoryHref} className="label link-line text-steel hover:text-ink">
              {category.name}
            </Link>
          ) : (
            <span />
          )}
          <div className="flex shrink-0 gap-2">
            <ProductQuickActions product={product} />
            <FavoriteButton slug={product.slug} name={product.name} className="h-11 w-11 shrink-0 border border-ink/10" />
          </div>
        </div>
        <h1 className="stretch-semi mt-2 text-[clamp(2rem,4vw,3.4rem)] font-[600] leading-[0.95] tracking-[-0.04em] [overflow-wrap:break-word]">{product.name}</h1>
        <p className="mt-3 text-[12px] text-steel">
          Ref. {product.code}
        </p>

        <div className="mt-6 flex items-baseline gap-3">
          <p className={cn("tabular text-[24px]", unitPrice == null ? "text-steel" : "font-[600]")}>{product.demo ? "Demonstração" : formatPrice(unitPrice)}</p>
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
          <span className={cn("h-2 w-2 rounded-full", purchasable || (!product.demo && pecaNoAr) ? "bg-ink" : "bg-silver")} />
          {product.demo
            ? "Demonstração · não disponível para compra"
            : daLoja?.tipo === "sem-preco"
              ? "Indisponível na Tray agora"
              : daLoja?.tipo === "fora"
                ? `${availabilityText[product.availability]} · o preço não carregou agora; tente de novo em instantes`
                : unitPrice == null
                  ? `${availabilityText[product.availability]} · preço e compra só para lojistas com login`
                  : `${availabilityText[product.availability]} · ${formatPrice(unitPrice)} a unidade`}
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
              <IconBag size={18} /> {purchasable ? "Adicionar ao carrinho" : soParaLojistas ? "Compra para lojistas" : "Indisponível"}
            </Button>
          )}
        </div>
        {soParaLojistas && daLoja?.tipo !== "fora" && (
          <p className="mt-3 text-[12px] leading-relaxed text-steel">
            O preço e a compra aparecem para a loja que entrou na conta.{" "}
            <Link href="/conta" className="font-[560] text-graphite underline underline-offset-4 hover:text-ink">
              Entrar na conta
            </Link>
            . Por enquanto, só as contas liberadas pela DT Log entram.
          </p>
        )}
        {product.demo && (
          <p className="mt-3 text-[12px] leading-relaxed text-steel">
            “Testar carrinho” adiciona o item de demonstração para você conferir o carrinho. Ele não segue para pagamento.
          </p>
        )}
        <p className="mt-4 text-[12px] leading-relaxed text-steel">
          Prazos e valores de entrega são calculados no checkout, após a integração com o serviço de entrega.
        </p>

        <div className="mt-10 border-t border-ink/10">
          {temDescricao(product) && (
            <Accordion title="Descrição" defaultOpen>
              <ProductDescription product={product} />
            </Accordion>
          )}
          {temArmacao(product) && (
            <DetailSection title="Armação">
              <FrameSpecs product={product} />
            </DetailSection>
          )}
          {temLentes(product) && (
            <DetailSection title="Lentes">
              <LensSpecs product={product} />
            </DetailSection>
          )}
          {!!product.specs?.length && (
            <DetailSection title={medidasNaFicha ? "Cor e medidas" : "Outras características"}>
              <ProductSpecs product={product} />
            </DetailSection>
          )}
          {/* Peças da Tray: as medidas vêm escritas na ficha (como a Tray informa), sem o desenho. */}
          {!medidasNaFicha && (
            <DetailSection title="Medidas">
              <FrameMeasures measures={f?.medidas} />
            </DetailSection>
          )}
          {!!product.care?.length && (
            <DetailSection title="Cuidados">
              <ProductCare product={product} />
            </DetailSection>
          )}
          {category?.brand && temHistoriaDaMarca(category.brand) && (
            <DetailSection title="Sobre a marca">
              <BrandStory slug={category.brand} nome={category.name} titulo={false} className="[&_div]:text-[14px]" />
            </DetailSection>
          )}
          <DetailSection title="Condições de compra">
            <CondicoesCompra variante="compacta" />
          </DetailSection>
        </div>
      </div>
    </div>
  );
}
