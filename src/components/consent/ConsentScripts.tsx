"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { integracoesPermitidas } from "@/lib/consent/integracoes";
import { useConsent } from "@/store/consent";

/**
 * Carrega as ferramentas opcionais somente depois do consentimento da categoria de cada uma.
 * Antes de ler o registro (`pronto`) ou sem permissão, não renderiza nada: nenhum script opcional vai
 * no HTML nem é baixado. Sem ferramentas configuradas no ambiente, este componente nunca faz nada.
 */
export function ConsentScripts() {
  const pronto = useConsent((s) => s.pronto);
  const escolhas = useConsent((s) => s.escolhas);
  const pathname = usePathname();
  const ativas = pronto ? integracoesPermitidas(escolhas) : [];
  const ativasRef = useRef(ativas);
  ativasRef.current = ativas;
  const primeira = useRef(true);

  // Troca de página sem recarregar: avisa as ferramentas que precisam (a primeira página já é contada no carregamento).
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    for (const i of ativasRef.current) i.aoNavegar?.(pathname);
  }, [pathname]);

  if (!ativas.length) return null;
  return (
    <>
      {ativas.flatMap((i) =>
        i.scripts.map((s) =>
          s.src ? (
            <Script key={s.id} id={s.id} src={s.src} strategy="afterInteractive" data-consentimento={i.categoria} />
          ) : (
            <Script key={s.id} id={s.id} strategy="afterInteractive" data-consentimento={i.categoria}>
              {s.codigo}
            </Script>
          ),
        ),
      )}
    </>
  );
}
