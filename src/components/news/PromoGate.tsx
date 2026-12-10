"use client";

import { useEffect, useState, type ReactNode } from "react";
import { todayISO } from "@/lib/format";

/**
 * Confere de novo, no navegador, se a promoção ainda vale. A página é gerada no
 * servidor e pode ficar em cache por um tempo: assim uma promoção vencida nunca
 * aparece como ativa, nem por alguns minutos.
 */
export function PromoGate({
  validUntil,
  initiallyExpired = false,
  fallback = null,
  children,
}: {
  validUntil: string;
  initiallyExpired?: boolean;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const [expired, setExpired] = useState(initiallyExpired);
  useEffect(() => {
    setExpired(todayISO() > validUntil);
  }, [validUntil]);
  return <>{expired ? fallback : children}</>;
}
