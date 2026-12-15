"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useOffline } from "next/offline";
import { IconCheck, IconOffline } from "@/components/icons/Icons";
import { relatar } from "@/lib/monitoramento/cliente";

/**
 * Aviso de conexão. Duas fontes: o aviso do próprio navegador (online/offline) e o do Next.js
 * (experimental.useOffline em next.config.ts), que percebe quando a troca de página falhou por falta
 * de rede mesmo com o navegador dizendo "online" (Wi-Fi sem internet, túnel, elevador).
 *
 * Sem conexão, a página atual continua na tela; um clique em outra página espera a internet voltar e
 * abre sozinho — em vez da tela de erro do navegador. Ao voltar, avisa por alguns segundos.
 */
export function AvisoDeConexao() {
  const offlineNext = useOffline();
  const [offlineNavegador, setOfflineNavegador] = useState(false);
  const [voltou, setVoltou] = useState(false);
  const estava = useRef(false);
  const offline = offlineNext || offlineNavegador;

  useEffect(() => {
    const atualizar = () => setOfflineNavegador(navigator.onLine === false);
    atualizar();
    window.addEventListener("online", atualizar);
    window.addEventListener("offline", atualizar);
    return () => {
      window.removeEventListener("online", atualizar);
      window.removeEventListener("offline", atualizar);
    };
  }, []);

  useEffect(() => {
    if (offline) {
      estava.current = true;
      setVoltou(false);
      relatar({ tipo: "navegacao", detalhe: "offline" });
      return;
    }
    if (!estava.current) return;
    estava.current = false;
    setVoltou(true);
    const t = window.setTimeout(() => setVoltou(false), 3500);
    return () => window.clearTimeout(t);
  }, [offline]);

  const visivel = offline || voltou;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(4.75rem+env(safe-area-inset-top))] z-[85] flex justify-center px-4 md:top-[calc(5.25rem+env(safe-area-inset-top))]">
      <AnimatePresence>
        {visivel && (
          <motion.div
            key={offline ? "off" : "on"}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto flex max-w-[34rem] items-center gap-3 rounded-full bg-ink py-2.5 pl-3 pr-5 text-[13px] leading-snug text-paper shadow-[0_12px_40px_-12px_rgba(0,0,0,0.5)]"
          >
            {offline ? (
              <>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-signal">
                  <IconOffline size={14} />
                </span>
                <span>
                  <strong className="font-[600]">Sem conexão.</strong> Esta página continua aqui; a próxima abre quando a internet voltar.
                </span>
              </>
            ) : (
              <>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-paper text-ink">
                  <IconCheck size={14} />
                </span>
                <span>Conexão restabelecida.</span>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
