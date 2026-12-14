"use client";

import type { ReactNode } from "react";
import { useConsent } from "@/store/consent";

/** Abre o painel de preferências de cookies (rodapé, Política de Cookies). */
export function CookiePreferencesButton({ className, children }: { className?: string; children?: ReactNode }) {
  const abrirPainel = useConsent((s) => s.abrirPainel);
  return (
    <button type="button" onClick={abrirPainel} aria-haspopup="dialog" className={className}>
      {children ?? "Preferências de cookies"}
    </button>
  );
}
