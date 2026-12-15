"use client";

import type { ReactNode } from "react";
import { catchError, type ErrorInfo } from "next/error";
import { AvisoDeFalha } from "./AvisoDeFalha";
import { useRelatarErroDeTela } from "./RelatoDeFalha";
import { ehFalhaDeCarregamento } from "@/lib/monitoramento/cliente";

/**
 * Limite de erro de uma parte da tela (error boundary). Se um bloco quebrar — um filme, o teste da
 * lente, a sacola lateral — só ele é trocado; o resto da página continua funcionando.
 *
 * - `silencioso`: não mostra nada no lugar (painéis e avisos flutuantes); a falha é só relatada.
 *   Com `substituto`, mostra essa versão simples no lugar (ex.: o cabeçalho de reserva).
 * - `bloco` (padrão): mostra o aviso com "Tentar novamente".
 * Ao navegar para outra página, o erro é esquecido (comportamento do catchError do Next.js).
 */

function Silencioso({ erro, nome, substituto }: { erro: unknown; nome: string; substituto?: ReactNode }) {
  useRelatarErroDeTela(erro, nome);
  return substituto ?? null;
}

function Bloco({ erro, nome, titulo, reset }: { erro: unknown; nome: string; titulo?: string; reset: () => void }) {
  useRelatarErroDeTela(erro, nome);
  if (ehFalhaDeCarregamento(erro)) {
    return (
      <AvisoDeFalha
        titulo={titulo}
        mensagem="O site foi atualizado enquanto você navegava. Recarregue a página para ver esta parte."
        textoTentar="Recarregar a página"
        onTentar={() => window.location.reload()}
      />
    );
  }
  return (
    <AvisoDeFalha
      titulo={titulo}
      mensagem="Esta parte da página não carregou. O resto do site continua funcionando."
      onTentar={reset}
    />
  );
}

function Fallback(props: { nome: string; titulo?: string; silencioso?: boolean; substituto?: ReactNode }, { error, reset }: ErrorInfo) {
  return props.silencioso ? (
    <Silencioso erro={error} nome={props.nome} substituto={props.substituto} />
  ) : (
    <Bloco erro={error} nome={props.nome} titulo={props.titulo} reset={reset} />
  );
}

export const LimiteDeErro = catchError(Fallback);
