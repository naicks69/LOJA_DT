"use client";

import { MotionConfig } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useCart } from "@/store/cart";
import { useFavorites } from "@/store/favorites";
import { useUI } from "@/store/ui";
import { useConsent } from "@/store/consent";
import { CHAVE_REGISTRO } from "@/lib/consent/config";
import { revogadas } from "@/lib/consent/registro";
import { INTEGRACOES } from "@/lib/consent/integracoes";

export function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    Promise.all([useCart.persist.rehydrate(), useFavorites.persist.rehydrate()]).finally(() => useUI.getState().setHydrated());
    useConsent.getState().carregar();
    // Escolha mudada em outra aba: atualiza aqui; se revogou algo que já rodou nesta aba, recarrega.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== CHAVE_REGISTRO) return;
      const antes = useConsent.getState().escolhas;
      useConsent.getState().carregar();
      const cats = revogadas(antes, useConsent.getState().escolhas);
      if (INTEGRACOES.some((i) => cats.includes(i.categoria))) window.location.reload();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => {
    const s = useUI.getState();
    if (s.menuOpen) s.setMenu(false);
    if (s.searchOpen) s.setSearch(false);
  }, [pathname]);
  return (
    <MotionConfig reducedMotion="user" transition={{ ease: [0.16, 1, 0.3, 1] }}>
      {children}
    </MotionConfig>
  );
}
