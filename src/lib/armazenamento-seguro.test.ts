import { afterEach, describe, expect, it, vi } from "vitest";
import { armazenamentoLocalSeguro } from "./armazenamento-seguro.ts";

function storageFalso(opcoes: { gravar?: "ok" | "cheio" } = {}): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (opcoes.gravar === "cheio") throw new DOMException("cheio", "QuotaExceededError");
      m.set(k, v);
    },
    removeItem: (k: string) => void m.delete(k),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("armazenamento seguro da sacola e dos favoritos", () => {
  it("usa o localStorage quando o navegador deixa", () => {
    const ls = storageFalso();
    vi.stubGlobal("window", { localStorage: ls });
    const s = armazenamentoLocalSeguro();
    s.setItem("dt-carrinho", "{}");
    expect(ls.getItem("dt-carrinho")).toBe("{}");
    expect(s.getItem("dt-carrinho")).toBe("{}");
    s.removeItem("dt-carrinho");
    expect(ls.getItem("dt-carrinho")).toBeNull();
  });

  it("armazenamento bloqueado (tocar nele lança erro): nada quebra e vale só na memória da página", () => {
    const janela = {};
    Object.defineProperty(janela, "localStorage", {
      get() {
        throw new DOMException("bloqueado", "SecurityError");
      },
    });
    vi.stubGlobal("window", janela);
    const s = armazenamentoLocalSeguro();
    expect(s.getItem("dt-carrinho")).toBeNull();
    expect(() => s.setItem("dt-carrinho", "{\"a\":1}")).not.toThrow();
    expect(s.getItem("dt-carrinho")).toBe("{\"a\":1}");
    expect(() => s.removeItem("dt-carrinho")).not.toThrow();
    expect(s.getItem("dt-carrinho")).toBeNull();
  });

  it("espaço cheio: a última versão fica na memória, sem erro para quem clicou", () => {
    vi.stubGlobal("window", { localStorage: storageFalso({ gravar: "cheio" }) });
    const s = armazenamentoLocalSeguro();
    expect(() => s.setItem("dt-favoritos", "[1]")).not.toThrow();
    expect(s.getItem("dt-favoritos")).toBe("[1]");
  });

  it("no servidor (sem window) não lança erro", () => {
    const s = armazenamentoLocalSeguro();
    expect(s.getItem("x")).toBeNull();
    expect(() => s.setItem("x", "1")).not.toThrow();
  });
});
