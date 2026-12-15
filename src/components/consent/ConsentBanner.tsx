"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { useConsent } from "@/store/consent";

/**
 * Aviso de cookies. Aparece na primeira visita, quando a política muda de versão ou depois de 12 meses.
 * Não bloqueia o site (sem "muro"): a pessoa pode navegar e decidir depois; enquanto não decide, nada
 * opcional roda. "Aceitar todos" e "Recusar não essenciais" têm o mesmo peso visual, de propósito.
 */
export function ConsentBanner() {
  // Antes de ler o registro do navegador (no servidor e na hidratação), o aviso vai no HTML marcado
  // como provisório: aparece com a página para quem ainda não respondeu e fica escondido, por CSS, para
  // quem já respondeu (script do <head>; ver SCRIPT_AVISO_RESPONDIDO). Lido o registro, vale o estado.
  const provisorio = useConsent((s) => !s.pronto);
  const visivel = useConsent((s) => s.pronto && s.pendente && !s.painelAberto);
  const aceitarTodos = useConsent((s) => s.aceitarTodos);
  const recusar = useConsent((s) => s.recusar);
  const abrirPainel = useConsent((s) => s.abrirPainel);

  return (
    <AnimatePresence>
      {(provisorio || visivel) && (
        <motion.section
          key="aviso-cookies"
          aria-labelledby="cookies-aviso-titulo"
          aria-describedby="cookies-aviso-texto"
          data-consent-banner=""
          data-provisorio={provisorio ? "" : undefined}
          // Primeira vez: vem pronto no HTML e aparece junto com a página, sem entrada animada. É o maior
          // texto da primeira dobra no celular; com um esmaecimento, o Chrome só o conta como exibido (LCP)
          // quando ele termina, e a medição mostrou 1,5 s a mais (docs/PERFORMANCE.md). Se voltar depois
          // (painel fechado sem decidir), entra animado. A saída, ao decidir, é animada aqui.
          initial={provisorio ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.45 }}
          className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[65] rounded-[22px] border border-ink/10 bg-paper p-5 shadow-[0_24px_70px_-24px_rgba(11,11,12,0.45)] sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[min(30rem,calc(100vw-3rem))] md:p-6"
        >
          <h2 id="cookies-aviso-titulo" className="label flex items-center gap-2 text-graphite">
            <span className="h-1.5 w-1.5 rounded-full bg-signal" aria-hidden="true" /> Cookies e privacidade
          </h2>
          <p id="cookies-aviso-texto" className="mt-3 text-[14px] leading-relaxed text-graphite">
            Usamos cookies essenciais para o site funcionar, como a sacola. Os de análise e de publicidade só são usados com a sua
            permissão.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button onClick={recusar} className="h-auto min-h-12 px-3 py-2 text-[13px] leading-[1.15] sm:text-[14px]">
              Recusar não essenciais
            </Button>
            <Button onClick={aceitarTodos} className="h-auto min-h-12 px-3 py-2 text-[13px] leading-[1.15] sm:text-[14px]">
              Aceitar todos
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px]">
            <button type="button" onClick={abrirPainel} className="min-h-11 font-[560] underline underline-offset-4 hover:text-signal">
              Personalizar preferências
            </button>
            <Link href="/politica-de-cookies" className="min-h-11 content-center text-graphite underline underline-offset-4 hover:text-ink">
              Política de Cookies
            </Link>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
