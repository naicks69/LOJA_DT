"use client";

import dynamic from "next/dynamic";
import { LimiteDeErro } from "@/components/estabilidade/LimiteDeErro";
import { usePaginaCarregada } from "@/lib/carregamento";
import { useConsent } from "@/store/consent";
import { useUI } from "@/store/ui";

// Partes que só aparecem quando a pessoa abre: ficam fora do JavaScript inicial da página.
const MobileMenu = dynamic(() => import("./MobileMenu").then((m) => m.MobileMenu), { ssr: false });
const SearchOverlay = dynamic(() => import("./SearchOverlay").then((m) => m.SearchOverlay), { ssr: false });
const CartDrawer = dynamic(() => import("./CartDrawer").then((m) => m.CartDrawer), { ssr: false });
const CookiePreferences = dynamic(() => import("@/components/consent/CookiePreferences").then((m) => m.CookiePreferences), { ssr: false });

/**
 * Menu do celular, busca, sacola lateral e preferências de cookies (docs/PERFORMANCE.md). Fechados, não
 * desenham nada; por isso o código deles chega depois que a página termina de carregar, sem disputar com
 * o que aparece primeiro. Se a pessoa abrir algum antes disso, o código vem na hora.
 */
export function CamadasSobDemanda() {
  const carregada = usePaginaCarregada();
  const abriuCamada = useUI((s) => s.menuOpen || s.searchOpen || s.cartOpen);
  const abriuPreferencias = useConsent((s) => s.painelAberto);
  if (!carregada && !abriuCamada && !abriuPreferencias) return null;
  return (
    <>
      <LimiteDeErro nome="menu" silencioso>
        <MobileMenu />
      </LimiteDeErro>
      <LimiteDeErro nome="busca" silencioso>
        <SearchOverlay />
      </LimiteDeErro>
      <LimiteDeErro nome="sacola-lateral" silencioso>
        <CartDrawer />
      </LimiteDeErro>
      <LimiteDeErro nome="preferencias-cookies" silencioso>
        <CookiePreferences />
      </LimiteDeErro>
    </>
  );
}
