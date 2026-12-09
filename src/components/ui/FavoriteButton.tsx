"use client";

import { motion, AnimatePresence } from "motion/react";
import { IconHeart } from "@/components/icons/Icons";
import { useFavorites } from "@/store/favorites";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";

export function FavoriteButton({
  slug,
  name,
  className,
  tone = "ink",
  disabled,
}: {
  slug: string;
  name: string;
  className?: string;
  tone?: "ink" | "paper";
  disabled?: boolean;
}) {
  const active = useFavorites((s) => s.slugs.includes(slug));
  const hydrated = useUI((s) => s.hydrated);
  const toggle = useFavorites((s) => s.toggle);
  const toast = useUI((s) => s.toast);
  const on = hydrated && active;

  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={on}
      aria-label={on ? `Remover ${name} dos favoritos` : `Salvar ${name} nos favoritos`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const now = toggle(slug);
        toast({ message: now ? "Salvo nos favoritos" : "Removido dos favoritos", action: now ? { label: "Ver favoritos", href: "/favoritos" } : undefined });
      }}
      className={cn(
        "relative grid h-10 w-10 place-items-center rounded-full transition-colors duration-300",
        tone === "paper" ? "bg-paper/90 text-ink hover:bg-paper" : "bg-paper text-ink hover:text-signal",
        on && "text-signal",
        className,
      )}
    >
      <motion.span key={on ? "on" : "off"} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 520, damping: 16 }}>
        <IconHeart size={18} filled={on} />
      </motion.span>
      <AnimatePresence>
        {on && (
          <motion.span
            key="ring"
            className="pointer-events-none absolute inset-0 rounded-full border border-signal"
            initial={{ scale: 0.6, opacity: 0.9 }}
            animate={{ scale: 1.5, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          />
        )}
      </AnimatePresence>
    </button>
  );
}
