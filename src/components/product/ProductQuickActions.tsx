"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { Product } from "@/types/catalog";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { IconBag, IconChat, IconChevronRight, IconHeart, IconLink, IconShare } from "@/components/icons/Icons";
import { useFavorites } from "@/store/favorites";
import { useUI } from "@/store/ui";
import { whatsappLink } from "@/lib/site";
import { cn } from "@/lib/cn";

const row =
  "flex min-h-[3.5rem] w-full items-center gap-4 border-b border-ink/[0.06] text-left text-[15px] font-[560] transition-colors last:border-b-0 hover:text-signal";

function Row({ icon, children, hint }: { icon: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mist text-ink">{icon}</span>
      <span className="flex-1">
        {children}
        {hint && <span className="mt-0.5 block text-[12px] font-[400] text-steel">{hint}</span>}
      </span>
      <IconChevronRight size={16} className="shrink-0 text-steel" />
    </>
  );
}

/**
 * Ações rápidas da página de produto num painel inferior: compartilhar (folha nativa do aparelho
 * quando existe), copiar o link, perguntar pelo WhatsApp, favoritar e ir para a sacola.
 * Item de demonstração não oferece WhatsApp: não é um produto à venda.
 */
export function ProductQuickActions({ product }: { product: Product }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const toast = useUI((s) => s.toast);
  const hydrated = useUI((s) => s.hydrated);
  const fav = useFavorites((s) => s.slugs.includes(product.slug));
  const toggle = useFavorites((s) => s.toggle);
  const on = hydrated && fav;

  const url = () => `${window.location.origin}/produto/${product.slug}`;
  const canShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      toast({ message: "Link copiado" });
    } catch {
      toast({ message: "Não foi possível copiar o link neste navegador", tone: "erro" });
    }
    close();
  };

  const share = async () => {
    if (!canShare()) return copy();
    try {
      await navigator.share({ title: `${product.name} · DT Log`, url: url() });
      close();
    } catch (e) {
      // Cancelar a folha de compartilhamento não é erro.
      if ((e as DOMException)?.name !== "AbortError") await copy();
    }
  };

  const message = `Olá! Tenho interesse na armação ${product.name} (Ref. ${product.code}). Link: ${typeof window !== "undefined" ? url() : ""}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`Compartilhar e mais ações para ${product.name}`}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-ink/10 transition-colors hover:text-signal"
      >
        <IconShare size={18} />
      </button>

      <BottomSheet open={open} onClose={close} title="Ações rápidas" description={product.name} closeLabel="Fechar ações rápidas">
        <ul className="py-1">
          <li>
            <button type="button" className={row} onClick={share}>
              <Row icon={<IconShare size={18} />} hint="Envie a página para alguém">
                Compartilhar
              </Row>
            </button>
          </li>
          <li>
            <button type="button" className={row} onClick={copy}>
              <Row icon={<IconLink size={18} />}>Copiar link</Row>
            </button>
          </li>
          {!product.demo && (
            <li>
              <a href={whatsappLink(message)} target="_blank" rel="noopener noreferrer" className={row} onClick={close}>
                <Row icon={<IconChat size={18} />} hint="Abre o WhatsApp da DT Log com a referência preenchida">
                  Tirar dúvidas no WhatsApp
                </Row>
              </a>
            </li>
          )}
          <li>
            <button
              type="button"
              aria-pressed={on}
              className={cn(row, on && "text-signal")}
              onClick={() => {
                const now = toggle(product.slug);
                toast({ message: now ? "Salvo nos favoritos" : "Removido dos favoritos", action: now ? { label: "Ver favoritos", href: "/favoritos" } : undefined });
              }}
            >
              <Row icon={<IconHeart size={18} filled={on} />}>{on ? "Remover dos favoritos" : "Salvar nos favoritos"}</Row>
            </button>
          </li>
          <li>
            <Link href="/sacola" className={row} onClick={close}>
              <Row icon={<IconBag size={18} />}>Ver sacola</Row>
            </Link>
          </li>
        </ul>
      </BottomSheet>
    </>
  );
}
