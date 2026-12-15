"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Aviso de falha usado em todo o site (tela inteira, bloco ou linha), no mesmo visual da página 404:
 * texto direto, sem detalhe técnico, e sempre um caminho — "Tentar novamente", recarregar ou voltar.
 * `codigo` é o identificador do erro do servidor (digest): ajuda o atendimento a achar o registro.
 */
export function AvisoDeFalha({
  variante = "bloco",
  rotulo = "Falha ao carregar",
  titulo,
  mensagem,
  onTentar,
  textoTentar = "Tentar novamente",
  acoes,
  codigo,
  className,
}: {
  variante?: "pagina" | "bloco" | "linha";
  rotulo?: string;
  titulo?: ReactNode;
  mensagem: ReactNode;
  onTentar?: () => void;
  textoTentar?: string;
  acoes?: ReactNode;
  codigo?: string;
  className?: string;
}) {
  const botaoTentar = onTentar && (
    <button
      type="button"
      onClick={onTentar}
      className={cn(
        "inline-flex items-center justify-center rounded-full font-[560] transition-colors duration-300",
        variante === "linha" ? "h-9 px-4 text-[13px] border border-ink/80 hover:bg-ink hover:text-paper" : "h-12 bg-ink px-6 text-[14px] text-paper hover:bg-signal",
      )}
    >
      {textoTentar}
    </button>
  );

  if (variante === "linha") {
    return (
      <div role="alert" className={cn("flex flex-wrap items-center gap-3 rounded-[16px] border border-ink/10 bg-mist p-4 text-[13px] leading-relaxed text-graphite", className)}>
        <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-signal" />
        <p className="min-w-0 flex-1">{mensagem}</p>
        {botaoTentar}
      </div>
    );
  }

  if (variante === "pagina") {
    return (
      <div role="alert" className={cn("container-dt flex min-h-[70svh] flex-col items-start justify-center pb-24 pt-32", className)}>
        <p className="label flex items-center gap-2 text-steel">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-signal" />
          {rotulo}
        </p>
        <h1 className="stretch-wide mt-4 text-[clamp(3rem,11vw,9rem)] font-[700] leading-[0.86] tracking-[-0.05em]">
          {titulo ?? (
            <>
              Algo saiu de <span className="destaque">foco.</span>
            </>
          )}
        </h1>
        <p className="mt-6 max-w-[48ch] text-[16px] leading-relaxed text-graphite">{mensagem}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {botaoTentar}
          {acoes ?? (
            <Link href="/" className="inline-flex h-12 items-center rounded-full border border-ink/80 px-6 text-[14px] font-[560] transition-colors hover:bg-ink hover:text-paper">
              Voltar ao início
            </Link>
          )}
        </div>
        {codigo && <p className="mt-8 text-[12px] text-steel">Código para o atendimento: {codigo}</p>}
      </div>
    );
  }

  return (
    <div role="alert" className={cn("container-dt py-12", className)}>
      <div className="flex flex-col items-start gap-4 rounded-[22px] bg-mist p-8 md:p-12">
        <p className="label flex items-center gap-2 text-steel">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-signal" />
          {rotulo}
        </p>
        {titulo && <p className="stretch-semi text-[clamp(1.6rem,3vw,2.2rem)] font-[600] leading-tight tracking-[-0.03em]">{titulo}</p>}
        <p className="max-w-[52ch] text-[15px] leading-relaxed text-graphite">{mensagem}</p>
        {(botaoTentar || acoes) && (
          <div className="mt-2 flex flex-wrap gap-3">
            {botaoTentar}
            {acoes}
          </div>
        )}
      </div>
    </div>
  );
}
