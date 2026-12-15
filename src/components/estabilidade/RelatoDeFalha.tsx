"use client";

import { useEffect } from "react";
import { descreverErro, ehFalhaDeCarregamento, relatar, type NovoEvento } from "@/lib/monitoramento/cliente";
import { origemDaNavegacao } from "@/lib/monitoramento/navegacao";

/** Digest do erro do servidor (Next.js), quando houver. */
export function digestDe(erro: unknown): string | undefined {
  return typeof erro === "object" && erro !== null && "digest" in erro && typeof (erro as { digest: unknown }).digest === "string"
    ? (erro as { digest: string }).digest
    : undefined;
}

/** Relata, uma vez, o erro que trocou uma parte da tela pelo aviso de falha. */
export function useRelatarErroDeTela(erro: unknown, onde: string) {
  useEffect(() => {
    const chunk = ehFalhaDeCarregamento(erro);
    relatar({
      tipo: chunk ? "navegacao" : "erro_renderizacao",
      detalhe: chunk ? "chunk" : onde,
      ...descreverErro(erro),
      digest: digestDe(erro),
    });
  }, [erro, onde]);
}

/** Componente que só relata (para fallbacks que não mostram nada). */
export function RelatoDeFalha({ evento }: { evento: NovoEvento }) {
  useEffect(() => {
    relatar(evento);
    // relata uma vez por montagem
  }, []);
  return null;
}

/**
 * Página não encontrada. Se a pessoa chegou por um link do próprio site, é link quebrado nosso
 * ("404-link-interno", com a página de onde veio em `alvo`); se veio de fora ou digitou, só "404".
 */
export function RelatoPaginaNaoEncontrada() {
  useEffect(() => {
    // Link do próprio site: pela troca de página do roteador (o referrer não muda nela) ou, se a
    // página foi aberta inteira, pelo referrer do mesmo endereço.
    let origem: string | undefined = origemDaNavegacao(window.location.pathname) ?? undefined;
    try {
      const r = !origem && document.referrer ? new URL(document.referrer) : null;
      if (r && r.origin === window.location.origin && r.pathname !== window.location.pathname) origem = r.pathname;
    } catch {
      /* referência ilegível: trata como vinda de fora */
    }
    relatar({ tipo: "navegacao", detalhe: origem ? "404-link-interno" : "404", alvo: origem });
  }, []);
  return null;
}
