"use client";

import { Foto as Image } from "@/components/media/Foto";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { IconBag, IconGlasses, IconMinus, IconPlus, IconTrash } from "@/components/icons/Icons";
import { Button, ButtonLink } from "@/components/ui/Button";
import { lojaLogada, useLoja } from "@/store/loja";
import { useCart, cartSubtotal, cartHasUnpriced, cartHasDemo, MAX_QTY } from "@/store/cart";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";
import { LEI } from "@/data/empresa";
import { MINIMO_PRIMEIRA_COMPRA, totalDePecas } from "@/lib/pedidos/minimo";

const ease = [0.16, 1, 0.3, 1] as const;

/**
 * Peças da sacola usadas em dois lugares: no painel lateral (CartDrawer) e na página /sacola, que existe
 * para abrir a sacola direto por um link (deep link). `onNavigate` fecha o painel ao seguir um link.
 */

export function CartEmpty({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  return (
    <motion.div
      className={cn("flex flex-col items-center justify-center px-8 text-center", className)}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, duration: 0.7, ease }}
    >
      <span className="grid h-16 w-16 place-items-center rounded-full bg-mist"><IconBag size={26} /></span>
      <p className="stretch-semi mt-6 text-[22px] font-[560] tracking-[-0.02em]">Sua sacola está vazia</p>
      <p className="mt-2 max-w-[28ch] text-[14px] text-graphite">Explore as armações e adicione as que combinam com você.</p>
      <ButtonLink href="/armacoes" className="mt-8" onClick={onNavigate}>Explorar armações</ButtonLink>
    </motion.div>
  );
}

export function CartLines({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const lines = useCart((s) => s.lines);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  return (
    <ul className={className}>
      <AnimatePresence initial={false}>
        {lines.map((l, i) => (
          <motion.li
            key={l.key}
            layout
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0, transition: { delay: 0.1 + i * 0.05, duration: 0.6, ease } }}
            exit={{ opacity: 0, x: 60, height: 0, transition: { duration: 0.4, ease } }}
            className="flex gap-4 border-b border-ink/[0.08] py-5"
          >
            <Link href={`/produto/${l.slug}`} onClick={onNavigate} className="relative block h-[112px] w-[90px] shrink-0 overflow-hidden bg-mist">
              {l.image ? (
                <Image src={l.image} alt="" fill sizes="90px" className="object-contain p-1.5" />
              ) : (
                <span className="grid h-full w-full place-items-center text-silver"><IconGlasses size={34} /></span>
              )}
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="label text-steel">{l.brand}</p>
                  <Link href={`/produto/${l.slug}`} onClick={onNavigate} className="mt-1.5 block truncate text-[15px] font-[560] hover:text-signal">
                    {l.name}
                  </Link>
                  {l.colorName && (
                    <p className="mt-1 flex items-center gap-1.5 text-[12px] text-graphite">
                      {l.colorHex && <span className="h-2.5 w-2.5 rounded-full ring-1 ring-ink/15" style={{ background: l.colorHex }} />}
                      {l.colorName}
                    </p>
                  )}
                  {l.demo && <span className="label mt-2 inline-block rounded-full bg-mist px-2 py-1 text-graphite">Demonstração</span>}
                </div>
                <button type="button" onClick={() => remove(l.key)} aria-label={`Remover ${l.name}`} className="-mr-1 -mt-1 grid h-9 w-9 place-items-center text-steel hover:text-signal">
                  <IconTrash size={17} />
                </button>
              </div>
              <div className="mt-auto flex items-center justify-between pt-3">
                <div className="flex h-9 items-center rounded-full border border-ink/12">
                  <button type="button" onClick={() => setQty(l.key, l.qty - 1)} aria-label="Diminuir quantidade" className="grid h-9 w-9 place-items-center hover:text-signal">
                    <IconMinus size={14} />
                  </button>
                  <span className="tabular w-6 text-center text-[13px]" aria-live="polite" aria-label={`Quantidade: ${l.qty}`}>{l.qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty(l.key, l.qty + 1)}
                    disabled={l.qty >= (l.maxQty ?? MAX_QTY)}
                    aria-label="Aumentar quantidade"
                    className="grid h-9 w-9 place-items-center hover:text-signal disabled:opacity-30"
                  >
                    <IconPlus size={14} />
                  </button>
                </div>
                <p className="tabular text-[14px] font-[560]">{l.unitPrice == null ? "—" : formatPrice(l.unitPrice * l.qty)}</p>
              </div>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

export function CartSummary({ onNavigate, onContinue, className }: { onNavigate?: () => void; onContinue?: () => void; className?: string }) {
  const lines = useCart((s) => s.lines);
  const subtotal = cartSubtotal(lines);
  const unpriced = cartHasUnpriced(lines);
  const demo = cartHasDemo(lines);
  const pecas = totalDePecas(lines);
  // Trava do pedido mínimo (pedido da DT Log, 2026-12-18): a loja com login não segue para o pagamento com
  // menos peças do que o mínimo da primeira compra. O servidor confere de novo ao criar o pedido.
  const loja = useLoja();
  const logada = lojaLogada(loja);
  const minimo = logada ? loja.minimo : MINIMO_PRIMEIRA_COMPRA;
  const faltam = Math.max(0, minimo - pecas);
  const travado = logada && minimo > 0 && faltam > 0;
  return (
    <div className={className}>
      <dl className="space-y-2 text-[14px]">
        <div className="flex justify-between">
          <dt className="text-graphite">Subtotal</dt>
          <dd className="tabular font-[600]">{unpriced && subtotal === 0 ? "A definir" : formatPrice(subtotal)}</dd>
        </div>
        <div className="flex justify-between text-[13px]">
          <dt className="text-graphite">Entrega</dt>
          <dd className="text-steel">Calculada no checkout</dd>
        </div>
      </dl>
      <p className="mt-3 text-[12px] leading-relaxed text-steel">
        Você pode desistir em até {LEI.arrependimentoDias} dias depois de receber.{" "}
        <Link href="/atendimento#condicoes-de-compra" onClick={onNavigate} className="font-[560] text-graphite underline underline-offset-4 hover:text-ink">
          Condições de compra
        </Link>
      </p>
      <p id="sacola-minimo" className={cn("mt-3 text-[12px] leading-relaxed", travado ? "rounded-sm bg-mist px-3 py-2 text-graphite" : "text-steel")}>
        {logada && minimo === 0
          ? "Sua loja não tem pedido mínimo. Na sacola: "
          : `${logada ? "Primeira compra da sua loja" : "Loja nova: a primeira compra"} pede no mínimo ${minimo} peças, somando as unidades. Na sacola: `}
        <span className="tabular font-[600] text-graphite">{pecas} {pecas === 1 ? "peça" : "peças"}</span>
        {pecas > 0 && faltam > 0 && minimo > 0 ? <span className={cn(travado && "font-[600] text-signal")}>{` (faltam ${faltam})`}</span> : ""}.
        {travado && " Complete a sacola para seguir para o pagamento."}
      </p>
      {(unpriced || demo) && (
        <p className="mt-3 rounded-sm bg-mist px-3 py-2 text-[12px] text-graphite">
          {demo ? "Itens de demonstração não têm preço e não podem ser comprados." : "Há itens sem preço definido."}
        </p>
      )}
      {travado ? (
        <Button className="mt-5 w-full" size="lg" disabled aria-describedby="sacola-minimo">
          Finalizar compra
        </Button>
      ) : (
        <ButtonLink href="/checkout" onClick={onNavigate} className="mt-5 w-full" size="lg">
          Finalizar compra
        </ButtonLink>
      )}
      {onContinue ? (
        <button type="button" onClick={onContinue} className="link-line mx-auto mt-4 block text-[13px] font-[560]">
          Continuar comprando
        </button>
      ) : (
        <Link href="/armacoes" className="link-line mx-auto mt-4 block w-fit text-[13px] font-[560]">
          Continuar comprando
        </Link>
      )}
    </div>
  );
}
