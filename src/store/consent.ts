"use client";

import { create } from "zustand";
import { CHAVE_REGISTRO, LOG_URL } from "@/lib/consent/config";
import {
  NENHUMA,
  TODAS,
  escolhasEfetivas,
  lerRegistro,
  precisaPerguntar,
  registrar,
  revogadas,
  type Escolhas,
  type Metodo,
  type RegistroConsentimento,
} from "@/lib/consent/registro";
import { INTEGRACOES, apagarCookies } from "@/lib/consent/integracoes";

interface ConsentState {
  /** Já leu o registro do navegador (antes disso nada aparece e nada opcional roda). */
  pronto: boolean;
  registro: RegistroConsentimento | null;
  /** Escolhas que valem agora (registro vencido ou de outra versão = nada liberado). */
  escolhas: Escolhas;
  /** O aviso deve aparecer. */
  pendente: boolean;
  painelAberto: boolean;
  carregar: () => void;
  decidir: (escolhas: Escolhas, metodo: Metodo) => void;
  aceitarTodos: () => void;
  recusar: () => void;
  revogar: () => void;
  abrirPainel: () => void;
  fecharPainel: () => void;
}

function ler(): RegistroConsentimento | null {
  try {
    return lerRegistro(window.localStorage.getItem(CHAVE_REGISTRO));
  } catch {
    return null; // navegação privada ou armazenamento bloqueado: pergunta de novo a cada visita
  }
}

function gravar(r: RegistroConsentimento) {
  try {
    window.localStorage.setItem(CHAVE_REGISTRO, JSON.stringify(r));
  } catch {
    /* sem armazenamento: a escolha vale só nesta página */
  }
}

function enviarLog(r: RegistroConsentimento) {
  if (!LOG_URL || typeof navigator === "undefined" || !navigator.sendBeacon) return;
  const { id, versaoPolitica, atualizadoEm, metodo, escolhas } = r;
  navigator.sendBeacon(LOG_URL, new Blob([JSON.stringify({ id, versaoPolitica, em: atualizadoEm, metodo, escolhas })], { type: "application/json" }));
}

/**
 * Estado do consentimento de cookies. A escolha fica registrada no navegador (com data, versão da política
 * e histórico) e pode ser mudada ou revogada a qualquer momento pelo rodapé ou pela Política de Cookies.
 */
export const useConsent = create<ConsentState>()((set, get) => ({
  pronto: false,
  registro: null,
  escolhas: { ...NENHUMA },
  pendente: false,
  painelAberto: false,

  carregar: () => {
    const registro = ler();
    set({ pronto: true, registro, escolhas: escolhasEfetivas(registro), pendente: precisaPerguntar(registro) });
  },

  decidir: (novas, metodo) => {
    const antes = get().escolhas;
    const registro = registrar(get().registro, novas, metodo);
    gravar(registro);
    enviarLog(registro);
    set({ registro, escolhas: { ...novas }, pendente: false, painelAberto: false });
    window.dispatchEvent(new CustomEvent("dt:consentimento", { detail: { escolhas: { ...novas }, metodo } }));

    // Revogação: apaga os cookies das ferramentas da categoria e recarrega a página, porque um script
    // que já rodou não pode ser "descarregado".
    const cats = revogadas(antes, novas);
    const afetadas = INTEGRACOES.filter((i) => cats.includes(i.categoria));
    if (afetadas.length) {
      apagarCookies(afetadas.flatMap((i) => i.apagarAoRevogar));
      window.location.reload();
    }
  },

  aceitarTodos: () => get().decidir({ ...TODAS }, "aceitar-todos"),
  recusar: () => get().decidir({ ...NENHUMA }, "recusar-nao-essenciais"),
  revogar: () => get().decidir({ ...NENHUMA }, "revogacao"),
  abrirPainel: () => set({ painelAberto: true }),
  fecharPainel: () => set({ painelAberto: false }),
}));
