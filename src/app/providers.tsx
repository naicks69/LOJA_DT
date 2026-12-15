"use client";

import { MotionConfig } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { CHAVE_SACOLA, useCart } from "@/store/cart";
import { CHAVE_FAVORITOS, useFavorites } from "@/store/favorites";
import { useUI } from "@/store/ui";
import { useConsent } from "@/store/consent";
import { CHAVE_REGISTRO } from "@/lib/consent/config";
import { revogadas } from "@/lib/consent/registro";
import { INTEGRACOES } from "@/lib/consent/integracoes";

/** Relê a sacola ou os favoritos do navegador; um problema aqui nunca impede o site de abrir. */
function reler(loja: { persist?: { rehydrate: () => Promise<void> | void } }): Promise<void> {
  try {
    return Promise.resolve(loja.persist?.rehydrate()).catch(() => undefined);
  } catch {
    return Promise.resolve();
  }
}

export function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    Promise.all([reler(useCart), reler(useFavorites)]).finally(() => useUI.getState().setHydrated());
    useConsent.getState().carregar();
    // Escolha mudada em outra aba: atualiza aqui; se revogou algo que já rodou nesta aba, recarrega.
    const onStorage = (e: StorageEvent) => {
      // Sacola ou favoritos mudados em outra aba: relê aqui, para as duas abas não mostrarem coisas
      // diferentes e uma não apagar o que a outra gravou. `key` nulo = armazenamento limpo por inteiro.
      if (e.key === CHAVE_SACOLA || e.key === null) void reler(useCart);
      if (e.key === CHAVE_FAVORITOS || e.key === null) void reler(useFavorites);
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
