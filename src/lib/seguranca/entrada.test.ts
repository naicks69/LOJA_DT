import { describe, expect, it } from "vitest";
import { analisarJson, camposPermitidos, ErroEntrada, lerCorpoLimitado, tipoAceito } from "./entrada";

const pedido = (corpo: BodyInit | null, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/teste", { method: "POST", body: corpo, headers, duplex: "half" } as RequestInit);

const status = async (p: Promise<unknown> | (() => unknown)) => {
  try {
    await (typeof p === "function" ? p() : p);
    return "ok";
  } catch (e) {
    return e instanceof ErroEntrada ? e.status : "outro";
  }
};

describe("leitura segura da entrada", () => {
  it("confere o tipo de conteúdo", () => {
    expect(tipoAceito("application/json; charset=utf-8", ["application/json"])).toBe(true);
    expect(tipoAceito("APPLICATION/JSON", ["application/json"])).toBe(true);
    expect(tipoAceito("text/plain", ["application/json"])).toBe(false);
    expect(tipoAceito(null, ["application/json"])).toBe(false);
  });

  it("recusa conteúdo maior que o limite, pelo cabeçalho e durante a leitura", async () => {
    expect(await status(lerCorpoLimitado(pedido("x".repeat(100)), 50))).toBe(413);
    // sem Content-Length (envio em partes): conta enquanto lê
    const fluxo = new ReadableStream({
      start(c) {
        for (let i = 0; i < 10; i++) c.enqueue(new TextEncoder().encode("y".repeat(20)));
        c.close();
      },
    });
    expect(await status(lerCorpoLimitado(pedido(fluxo), 50))).toBe(413);
    expect(await lerCorpoLimitado(pedido('{"a":1}'), 50)).toBe('{"a":1}');
  });

  it("recusa Content-Length que não é número", async () => {
    const r = new Request("http://localhost/x", { method: "POST", body: "a", headers: { "content-length": "-1" } });
    expect(await status(lerCorpoLimitado(r, 50))).toBe(413);
  });

  it("recusa texto que não é UTF-8 e JSON mal formado", async () => {
    expect(await status(lerCorpoLimitado(pedido(new Uint8Array([0xff, 0xfe, 0xfd])), 50))).toBe(400);
    expect(await status(() => analisarJson("{nao é json"))).toBe(400);
    expect(await status(() => analisarJson("   "))).toBe(400);
    expect(analisarJson('{"ok":true}')).toEqual({ ok: true });
  });

  it("aceita só os campos previstos (bloqueia campos extras como preço ou admin)", async () => {
    const esquema = { email: { max: 254, obrigatorio: true }, nome: { max: 120 } };
    expect(camposPermitidos({ email: " a@b.com\u0000 ", nome: "Ana" }, esquema)).toEqual({ email: "a@b.com", nome: "Ana" });
    expect(await status(() => camposPermitidos({ email: "a@b.com", admin: true }, esquema))).toBe(400);
    expect(await status(() => camposPermitidos({ email: "a@b.com", preco: 0 }, esquema))).toBe(400);
    expect(await status(() => camposPermitidos({ email: { $gt: "" } }, esquema))).toBe(400); // objeto no lugar de texto
    expect(await status(() => camposPermitidos({ email: "x".repeat(300) }, esquema))).toBe(400);
    expect(await status(() => camposPermitidos({ nome: "Ana" }, esquema))).toBe(400); // obrigatório ausente
    expect(await status(() => camposPermitidos([1, 2], esquema))).toBe(400);
    expect(await status(() => camposPermitidos(JSON.parse('{"__proto__":{"admin":true},"email":"a@b.com"}'), esquema))).toBe(400);
  });
});
