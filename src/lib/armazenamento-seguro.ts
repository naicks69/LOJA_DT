import type { StateStorage } from "zustand/middleware";

/**
 * Armazenamento do navegador (localStorage) que nunca derruba o site.
 *
 * Em navegadores com "bloquear todos os cookies", em alguns modos privados e com o espaço cheio, só
 * de tocar no localStorage o navegador lança erro. Sem esta camada, a sacola e os favoritos não
 * conseguiam nem começar e o site inteiro caía na tela de erro. Aqui:
 * - sem acesso ao armazenamento, o que a pessoa faz vale só enquanto a página estiver aberta (memória);
 * - se a gravação falhar (cheio, bloqueado depois), a última versão fica na memória desta página.
 */
export function armazenamentoLocalSeguro(): StateStorage {
  const memoria = new Map<string, string>();
  const local = (): Storage | null => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  };
  return {
    getItem: (chave) => {
      if (memoria.has(chave)) return memoria.get(chave) ?? null;
      try {
        return local()?.getItem(chave) ?? null;
      } catch {
        return null;
      }
    },
    setItem: (chave, valor) => {
      try {
        const s = local();
        if (!s) throw new Error("sem armazenamento");
        s.setItem(chave, valor);
        memoria.delete(chave);
      } catch {
        memoria.set(chave, valor);
      }
    },
    removeItem: (chave) => {
      memoria.delete(chave);
      try {
        local()?.removeItem(chave);
      } catch {
        /* nada a remover */
      }
    },
  };
}
