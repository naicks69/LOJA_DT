"use client";

import { Button } from "@/components/ui/Button";
import { CATEGORIAS, VERSAO_POLITICA } from "@/lib/consent/config";
import { ROTULO_METODO } from "@/lib/consent/registro";
import { useConsent } from "@/store/consent";

const dataHora = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** Escolha atual, histórico local e ações (alterar, revogar). Usado na Política de Cookies. */
export function ConsentStatus() {
  const pronto = useConsent((s) => s.pronto);
  const registro = useConsent((s) => s.registro);
  const pendente = useConsent((s) => s.pendente);
  const escolhas = useConsent((s) => s.escolhas);
  const abrirPainel = useConsent((s) => s.abrirPainel);
  const revogar = useConsent((s) => s.revogar);
  const algumOpcional = escolhas.analise || escolhas.marketing;

  return (
    <div className="rounded-[22px] bg-mist p-5 md:p-7" aria-live="polite">
      <h3 className="text-[16px] font-[600]">Sua escolha neste navegador</h3>
      {!pronto ? (
        <p className="mt-3 text-[14px] text-steel">Carregando…</p>
      ) : (
        <>
          <p className="mt-2 text-[14px] leading-relaxed text-graphite">
            {registro && !pendente
              ? `Registrada em ${dataHora(registro.atualizadoEm)} (versão ${registro.versaoPolitica} da política) · ${ROTULO_METODO[registro.metodo]}.`
              : registro
                ? `Sua última escolha foi feita em ${dataHora(registro.atualizadoEm)}, mas venceu ou é de uma versão anterior da política (atual: ${VERSAO_POLITICA}). Nada opcional está liberado até você escolher de novo.`
                : "Você ainda não fez uma escolha. Nada opcional está liberado."}
          </p>
          <ul className="mt-4 grid gap-2 text-[14px] sm:grid-cols-3">
            {CATEGORIAS.map((c) => {
              const on = c.id === "necessarios" || escolhas[c.id];
              return (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-[14px] bg-paper px-4 py-3">
                  <span>{c.titulo}</span>
                  <span className={on ? "font-[600]" : "text-steel"}>{c.id === "necessarios" ? "Sempre" : on ? "Permitido" : "Não permitido"}</span>
                </li>
              );
            })}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={abrirPainel} aria-haspopup="dialog">
              Alterar preferências
            </Button>
            {algumOpcional && (
              <Button variant="outline" onClick={revogar}>
                Revogar consentimento
              </Button>
            )}
          </div>
          {registro && registro.historico.length > 0 && (
            <details className="mt-5 text-[13px] text-graphite">
              <summary className="cursor-pointer font-[560]">Histórico de alterações ({registro.historico.length})</summary>
              <ol className="mt-3 space-y-1.5">
                {[...registro.historico].reverse().map((e, i) => (
                  <li key={`${e.em}-${i}`} className="tabular">
                    {dataHora(e.em)} · {ROTULO_METODO[e.metodo]} · análise: {e.escolhas.analise ? "sim" : "não"} · marketing:{" "}
                    {e.escolhas.marketing ? "sim" : "não"} · versão {e.versaoPolitica}
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-steel">Código do registro: {registro.id}. Ele não identifica você; só este registro.</p>
            </details>
          )}
        </>
      )}
    </div>
  );
}
