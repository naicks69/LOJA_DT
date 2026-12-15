"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { relatar } from "@/lib/monitoramento/cliente";
import { concluirNavegacao } from "@/lib/monitoramento/navegacao";

/** Navegação entre páginas acima disto vira relato de lentidão. */
const NAVEGACAO_LENTA_MS = 3000;

const CLASSIFICACAO = { good: "bom", "needs-improvement": "precisa-melhorar", poor: "ruim" } as const;

/**
 * Lentidão percebida pelo visitante, sem nenhuma ferramenta externa:
 * - métricas da web do próprio navegador (LCP, INP, CLS, FCP, TTFB) — só as que passaram do limite bom;
 * - trocas de página que levaram mais de 3 s.
 * Erros de JavaScript e recursos que falharam são capturados em src/instrumentation-client.ts.
 */
export function Monitoramento() {
  useReportWebVitals((m) => {
    if (m.rating === "good") return;
    relatar({
      tipo: "lentidao",
      detalhe: m.name,
      nome: m.name,
      valor: m.name === "CLS" ? m.value : Math.round(m.value),
      classificacao: CLASSIFICACAO[m.rating as keyof typeof CLASSIFICACAO],
    });
  });

  const caminho = usePathname();
  useEffect(() => {
    const ms = concluirNavegacao(caminho);
    if (ms !== null && ms > NAVEGACAO_LENTA_MS) relatar({ tipo: "lentidao", detalhe: "navegacao", alvo: caminho, duracaoMs: Math.round(ms) });
  }, [caminho]);

  return null;
}
