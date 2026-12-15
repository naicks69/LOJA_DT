"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { assinarNavegacao, navegacaoEmAndamento } from "@/lib/monitoramento/navegacao";

/** Só aparece se a troca de página passar disto — as rápidas não piscam nada na tela. */
const ESPERA_MS = 250;
/** Trava de segurança: o indicador nunca fica preso na tela se a navegação não terminar. */
const LIMITE_MS = 20_000;

const nenhum = () => null;

/**
 * Barra fina no topo enquanto a próxima página carrega, com aviso para leitores de tela.
 *
 * Substitui o esqueleto global (app/loading.tsx), que deixava o HTML de todas as páginas só com o
 * esqueleto: se o JavaScript não rodasse (navegador antigo, rede corporativa, arquivo bloqueado), o
 * visitante via blocos cinza para sempre. Assim, o HTML continua com a página inteira e o retorno
 * visual da navegação lenta fica por conta desta barra.
 */
export function IndicadorDeNavegacao() {
  const destino = useSyncExternalStore(assinarNavegacao, navegacaoEmAndamento, nenhum);
  const caminho = usePathname();
  const [visivel, setVisivel] = useState(false);

  const pendente = destino !== null && destino !== caminho;

  useEffect(() => {
    if (!pendente) {
      setVisivel(false);
      return;
    }
    const mostrar = window.setTimeout(() => setVisivel(true), ESPERA_MS);
    const esconder = window.setTimeout(() => setVisivel(false), LIMITE_MS);
    return () => {
      window.clearTimeout(mostrar);
      window.clearTimeout(esconder);
    };
  }, [pendente, destino]);

  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {visivel ? "Carregando a página…" : ""}
      </div>
      {visivel && (
        <div aria-hidden="true" data-dt-navegando="" className="pointer-events-none fixed inset-x-0 top-0 z-[95] h-[3px] overflow-hidden">
          <div className="barra-navegacao h-full w-full origin-left bg-signal" />
        </div>
      )}
    </>
  );
}
