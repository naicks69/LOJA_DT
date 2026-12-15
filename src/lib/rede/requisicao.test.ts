import { describe, expect, it, vi } from "vitest";
import { lerRetryAfter, mensagemDaFalha, requisitar, type OpcoesRequisicao } from "./requisicao.ts";
import { criarControleDeEnvio } from "./envio.ts";
import type { NovoEvento } from "../monitoramento/cliente.ts";

const json = (dados: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(dados), { status, headers: { "content-type": "application/json", ...extra } });

/** Opções de teste: sem esperar de verdade, online, relatos guardados numa lista. */
function base<T>(fetchFn: typeof fetch, extra: Partial<OpcoesRequisicao<T>> = {}) {
  const relatos: NovoEvento[] = [];
  const esperas: number[] = [];
  const o: OpcoesRequisicao<T> = {
    fetchFn,
    esperar: async (ms) => void esperas.push(ms),
    relator: (e) => void relatos.push(e),
    online: () => true,
    ...extra,
  };
  return { o, relatos, esperas };
}

let n = 0;
const url = (p = "/api/teste") => `${p}?n=${++n}`;

describe("requisitar", () => {
  it("devolve os dados quando a resposta é JSON válido", async () => {
    const { o, relatos } = base(vi.fn(async () => json({ itens: [1] })));
    const r = await requisitar(url(), o);
    expect(r).toEqual({ ok: true, dados: { itens: [1] }, status: 200 });
    expect(relatos).toEqual([]);
  });

  it("sem internet não tenta e devolve 'offline'", async () => {
    const f = vi.fn();
    const { o } = base(f as unknown as typeof fetch, { online: () => false });
    const r = await requisitar(url(), o);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.falha.tipo).toBe("offline");
    expect(f).not.toHaveBeenCalled();
  });

  it("tempo esgotado vira 'timeout' (e tenta de novo em leitura)", async () => {
    const lenta = vi.fn(
      (_: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_, rej) => init?.signal?.addEventListener("abort", () => rej(new DOMException("abortado", "AbortError")))),
    );
    const { o, relatos } = base(lenta as unknown as typeof fetch, { timeoutMs: 20, tentativas: 2 });
    const r = await requisitar(url(), o);
    expect(!r.ok && r.falha.tipo).toBe("timeout");
    expect(lenta).toHaveBeenCalledTimes(2);
    expect(relatos[0]).toMatchObject({ tipo: "api_falha", detalhe: "timeout", metodo: "GET" });
  });

  it("falha de rede em leitura tenta de novo e pode se recuperar", async () => {
    const f = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce(json({ ok: 1 }));
    const { o, esperas } = base(f as unknown as typeof fetch);
    const r = await requisitar(url(), o);
    expect(r.ok).toBe(true);
    expect(f).toHaveBeenCalledTimes(2);
    expect(esperas).toHaveLength(1);
  });

  it("envio (POST) nunca é repetido sozinho", async () => {
    const f = vi.fn(async () => json({}, 503));
    const { o } = base(f as unknown as typeof fetch, { metodo: "POST", corpo: { a: 1 } });
    const r = await requisitar(url(), o);
    expect(!r.ok && r.falha).toMatchObject({ tipo: "http", status: 503, tentarDeNovo: true });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("401 e 403 viram 'autenticacao', sem nova tentativa, e geram relato próprio", async () => {
    for (const status of [401, 403]) {
      const f = vi.fn(async () => json({ erro: "x" }, status));
      const { o, relatos } = base(f as unknown as typeof fetch);
      const r = await requisitar(url("/api/conta"), o);
      expect(!r.ok && r.falha).toMatchObject({ tipo: "autenticacao", status, tentarDeNovo: false });
      expect(f).toHaveBeenCalledTimes(1);
      expect(relatos[0]).toMatchObject({ tipo: "autenticacao_falha", alvo: "/api/conta", status });
    }
  });

  it("429 respeita Retry-After", async () => {
    const f = vi.fn().mockResolvedValueOnce(json({}, 429, { "retry-after": "2" })).mockResolvedValueOnce(json({ ok: 1 }));
    const { o, esperas } = base(f as unknown as typeof fetch);
    const r = await requisitar(url(), o);
    expect(r.ok).toBe(true);
    expect(esperas).toEqual([2000]);
  });

  it("não espera mais de 10 s: Retry-After longo encerra com 'limite'", async () => {
    const f = vi.fn(async () => json({}, 429, { "retry-after": "120" }));
    const { o } = base(f as unknown as typeof fetch);
    const r = await requisitar(url(), o);
    expect(!r.ok && r.falha.tipo).toBe("limite");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("4xx comum não é repetido", async () => {
    const f = vi.fn(async () => json({}, 404));
    const { o } = base(f as unknown as typeof fetch);
    const r = await requisitar(url(), o);
    expect(!r.ok && r.falha).toMatchObject({ tipo: "http", status: 404, tentarDeNovo: false });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("HTML no lugar de JSON, JSON quebrado ou formato errado = 'resposta_invalida' (nunca sucesso)", async () => {
    const respostas = [
      () => new Response("<html>erro</html>", { status: 200, headers: { "content-type": "text/html" } }),
      () => new Response("{quebrado", { status: 200, headers: { "content-type": "application/json" } }),
      () => json({ lista: "não é lista" }),
    ];
    const validar = (d: unknown): d is { lista: unknown[] } => !!d && typeof d === "object" && Array.isArray((d as { lista?: unknown }).lista);
    for (const fazer of respostas) {
      const { o } = base(vi.fn(async () => fazer()) as unknown as typeof fetch, { validar, tentativas: 1 });
      const r = await requisitar(url(), o);
      expect(r.ok).toBe(false);
      expect(!r.ok && r.falha.tipo).toBe("resposta_invalida");
    }
  });

  it("204 só é sucesso quando a chamada esperava resposta sem corpo", async () => {
    const vazio = () => new Response(null, { status: 204 });
    const a = base(vi.fn(async () => vazio()) as unknown as typeof fetch, { metodo: "POST", semCorpo: true });
    expect((await requisitar(url(), a.o)).ok).toBe(true);
    const b = base(vi.fn(async () => vazio()) as unknown as typeof fetch, { validar: (d): d is object => !!d, tentativas: 1 });
    const r = await requisitar(url(), b.o);
    expect(!r.ok && r.falha.tipo).toBe("resposta_invalida");
  });

  it("leituras iguais ao mesmo tempo viram uma só", async () => {
    let soltar: (r: Response) => void = () => {};
    const f = vi.fn(() => new Promise<Response>((r) => (soltar = r)));
    const { o } = base(f as unknown as typeof fetch);
    const u = url();
    const p1 = requisitar(u, o);
    const p2 = requisitar(u, o);
    soltar(json({ x: 1 }));
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(f).toHaveBeenCalledTimes(1);
    expect(r1).toEqual(r2);
  });

  it("envios com a mesma chave ao mesmo tempo viram um só", async () => {
    let soltar: (r: Response) => void = () => {};
    const f = vi.fn(() => new Promise<Response>((r) => (soltar = r)));
    const { o } = base(f as unknown as typeof fetch, { metodo: "POST", chave: "pedido-1" });
    const p1 = requisitar(url(), o);
    const p2 = requisitar(url(), o);
    soltar(json({ id: 1 }, 201));
    await Promise.all([p1, p2]);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("cancelamento pela página não vira relato de falha", async () => {
    const ctrl = new AbortController();
    const f = vi.fn(
      (_: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_, rej) => init?.signal?.addEventListener("abort", () => rej(new DOMException("abortado", "AbortError")))),
    );
    const { o, relatos } = base(f as unknown as typeof fetch, { sinal: ctrl.signal });
    const p = requisitar(url(), o);
    ctrl.abort();
    const r = await p;
    expect(!r.ok && r.falha.tipo).toBe("cancelada");
    expect(relatos).toEqual([]);
  });

  it("resposta lenta (> 3 s) gera relato de lentidão, sem consulta no caminho", async () => {
    let t = 0;
    const f = vi.fn(async () => {
      t += 4000;
      return json({});
    });
    const { o, relatos } = base(f as unknown as typeof fetch, { agora: () => t });
    await requisitar("/api/busca?q=cliente@exemplo.com", o);
    expect(relatos).toEqual([{ tipo: "lentidao", detalhe: "api", alvo: "/api/busca", metodo: "GET", duracaoMs: 4000 }]);
  });
});

describe("lerRetryAfter", () => {
  it("entende segundos e data, com teto de 60 s", () => {
    expect(lerRetryAfter("3")).toBe(3000);
    expect(lerRetryAfter("9999")).toBe(60_000);
    expect(lerRetryAfter(new Date(10_000).toUTCString(), 5_000)).toBe(5_000);
    expect(lerRetryAfter(null)).toBeUndefined();
    expect(lerRetryAfter("amanhã")).toBeUndefined();
  });
});

describe("mensagemDaFalha", () => {
  it("tem texto em português para cada tipo, sem detalhes técnicos", () => {
    const tipos = ["offline", "timeout", "rede", "http", "autenticacao", "limite", "resposta_invalida", "cancelada"] as const;
    for (const tipo of tipos) {
      const m = mensagemDaFalha({ tipo, tentarDeNovo: true, status: 500 });
      expect(m.length).toBeGreaterThan(5);
      expect(m).not.toMatch(/500|undefined|error/i);
    }
  });
});

describe("criarControleDeEnvio", () => {
  it("ignora envio repetido enquanto o primeiro está em andamento", async () => {
    let soltar: () => void = () => {};
    const acao = vi.fn(() => new Promise<{ ok: true; dados: number; status: number }>((r) => (soltar = () => r({ ok: true, dados: 1, status: 200 }))));
    const c = criarControleDeEnvio(acao);
    const p1 = c.enviar();
    const p2 = c.enviar();
    expect(c.estado().fase).toBe("enviando");
    soltar();
    expect(await p2).toBeNull();
    expect((await p1)?.ok).toBe(true);
    expect(acao).toHaveBeenCalledTimes(1);
    expect(c.estado()).toEqual({ fase: "sucesso", dados: 1 });
  });

  it("falha vira estado de erro, e ação que lança também (nunca sucesso)", async () => {
    const c = criarControleDeEnvio(async () => ({ ok: false as const, falha: { tipo: "rede" as const, tentarDeNovo: true } }));
    await c.enviar();
    expect(c.estado().fase).toBe("erro");
    const d = criarControleDeEnvio(async () => {
      throw new Error("x");
    });
    const r = await d.enviar();
    expect(r?.ok).toBe(false);
    expect(d.estado().fase).toBe("erro");
  });

  it("avisa quem assina a cada mudança", async () => {
    const c = criarControleDeEnvio(async () => ({ ok: true as const, dados: null, status: 200 }));
    const fases: string[] = [];
    c.assinar(() => fases.push(c.estado().fase));
    await c.enviar();
    c.reiniciar();
    expect(fases).toEqual(["enviando", "sucesso", "ocioso"]);
  });
});
