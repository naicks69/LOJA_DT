"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ROTULO_STATUS, TRANSICOES } from "@/lib/pedidos/regras";
import type { StatusDoPedido } from "@/types/pedido";
import { cn } from "@/lib/cn";

/**
 * Só para o administrador: muda a situação do pedido pelos caminhos permitidos (src/lib/pedidos/regras.ts).
 * Cada botão pede confirmação com um segundo clique; nada é apagado e a mudança fica no histórico do pedido.
 */
export function BotoesDoPedido({ id, numero, status }: { id: number; numero: string; status: StatusDoPedido }) {
  const router = useRouter();
  const [escolhido, setEscolhido] = useState<StatusDoPedido | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  const proximos = TRANSICOES[status];
  if (!proximos.length) return null;

  const confirmar = async (para: StatusDoPedido) => {
    setEnviando(true);
    setFalha(null);
    try {
      const r = await fetch("/api/pedidos/status", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id, para }),
      });
      if (!r.ok) {
        const corpo = (await r.json().catch(() => null)) as { erro?: string } | null;
        setFalha(corpo?.erro ?? "Não deu para mudar agora. Nada foi alterado.");
        return;
      }
      setEscolhido(null);
      router.refresh();
    } catch {
      setFalha("Sem conexão com o site. Nada foi alterado.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="mt-3">
      {escolhido ? (
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span>
            Mudar {numero} para <strong className="font-[600]">{ROTULO_STATUS[escolhido]}</strong>?
          </span>
          <button
            type="button"
            disabled={enviando}
            onClick={() => confirmar(escolhido)}
            className="h-9 rounded-full bg-ink px-4 text-[13px] font-[560] text-paper disabled:opacity-50"
          >
            {enviando ? "Mudando…" : "Confirmar"}
          </button>
          <button type="button" disabled={enviando} onClick={() => setEscolhido(null)} className="h-9 px-2 text-[13px] underline underline-offset-4">
            Voltar
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2" role="group" aria-label={`Mudar a situação do pedido ${numero}`}>
          {proximos.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setEscolhido(s)}
              className={cn(
                "h-9 rounded-full border px-4 text-[12px] font-[560] transition-colors",
                s === "cancelado" || s === "pagamento-recusado" ? "border-ink/15 text-graphite hover:border-signal hover:text-signal" : "border-ink/25 hover:bg-ink hover:text-paper",
              )}
            >
              {ROTULO_STATUS[s]}
            </button>
          ))}
        </div>
      )}
      {falha && (
        <p role="alert" className="mt-2 text-[13px] text-signal">
          {falha}
        </p>
      )}
    </div>
  );
}
