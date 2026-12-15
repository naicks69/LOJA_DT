"use client";

import { useRef, useSyncExternalStore } from "react";
import { criarControleDeEnvio, type ControleDeEnvio, type EstadoEnvio } from "@/lib/rede/envio";
import type { Resultado } from "@/lib/rede/requisicao";

/**
 * Envio de formulário com estado (ocioso, enviando, sucesso, erro) e proteção contra envio duplicado.
 * Uso, quando houver API de verdade:
 *
 *   const envio = useEnvio((dados: Contato) => requisitar("/api/contato", { metodo: "POST", corpo: dados, chave: "contato" }));
 *   <Button type="submit" disabled={envio.estado.fase === "enviando"}>…</Button>
 *   {envio.estado.fase === "erro" && <AvisoDeFalha mensagem={mensagemDaFalha(envio.estado.falha)} onTentar={…} />}
 *
 * A ação mais recente é sempre a usada (sem refazer o controle a cada render).
 */
export function useEnvio<A extends unknown[], T>(acao: (...args: A) => Promise<Resultado<T>>) {
  const ultima = useRef(acao);
  ultima.current = acao;
  const controle = useRef<ControleDeEnvio<A, T> | null>(null);
  if (!controle.current) controle.current = criarControleDeEnvio<A, T>((...args) => ultima.current(...args));
  const c = controle.current;
  const estado: EstadoEnvio<T> = useSyncExternalStore(c.assinar, c.estado, c.estado);
  return { estado, enviar: c.enviar, reiniciar: c.reiniciar };
}
