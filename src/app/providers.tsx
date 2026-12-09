"use client";

import { MotionConfig } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useCart } from "@/store/cart";
import { useFavorites } from "@/store/favorites";
import { useUI } from "@/store/ui";

export function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    Promise.all([useCart.persist.rehydrate(), useFavorites.persist.rehydrate()]).finally(() => useUI.getState().setHydrated());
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
