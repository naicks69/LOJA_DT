import type { Falha, Resultado } from "./requisicao.ts";

/**
 * Controle de envio de formulário: um envio por vez (clique duplo, Enter repetido ou toque duplo não
 * mandam o pedido duas vezes), estado sempre coerente (ocioso → enviando → sucesso | erro) e falha nunca
 * vira sucesso. Os dados digitados ficam no formulário: o controle não os apaga em caso de erro, para a
 * pessoa só tocar em "Tentar novamente".
 */

export type EstadoEnvio<T> =
  | { fase: "ocioso" }
  | { fase: "enviando" }
  | { fase: "sucesso"; dados: T }
  | { fase: "erro"; falha: Falha };

export interface ControleDeEnvio<A extends unknown[], T> {
  /** Envia; devolve `null` quando já havia um envio em andamento (o pedido repetido é ignorado). */
  enviar: (...args: A) => Promise<Resultado<T> | null>;
  reiniciar: () => void;
  estado: () => EstadoEnvio<T>;
  assinar: (fn: () => void) => () => void;
}

export function criarControleDeEnvio<A extends unknown[], T>(acao: (...args: A) => Promise<Resultado<T>>): ControleDeEnvio<A, T> {
  let estado: EstadoEnvio<T> = { fase: "ocioso" };
  const ouvintes = new Set<() => void>();
  const mudar = (novo: EstadoEnvio<T>) => {
    estado = novo;
    ouvintes.forEach((fn) => fn());
  };
  return {
    enviar: async (...args) => {
      if (estado.fase === "enviando") return null;
      mudar({ fase: "enviando" });
      let r: Resultado<T>;
      try {
        r = await acao(...args);
      } catch {
        // A ação não deveria lançar (requisitar nunca lança), mas, se lançar, vira falha — nunca sucesso.
        r = { ok: false, falha: { tipo: "rede", tentarDeNovo: true } };
      }
      mudar(r.ok ? { fase: "sucesso", dados: r.dados } : { fase: "erro", falha: r.falha });
      return r;
    },
    reiniciar: () => {
      if (estado.fase !== "enviando") mudar({ fase: "ocioso" });
    },
    estado: () => estado,
    assinar: (fn) => {
      ouvintes.add(fn);
      return () => ouvintes.delete(fn);
    },
  };
}
