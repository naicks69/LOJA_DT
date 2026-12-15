import { afterEach, describe, expect, it } from "vitest";
import { definirSaida, registrarEvento, resumoIp, sanitizar } from "./registro";

let restaurar: (() => void) | null = null;
afterEach(() => restaurar?.());

const capturar = () => {
  const linhas: string[] = [];
  restaurar = definirSaida((l) => linhas.push(l));
  return linhas;
};

describe("registro de eventos de segurança", () => {
  it("grava uma linha JSON identificável, só com o caminho (sem o texto depois de ?)", () => {
    const linhas = capturar();
    registrarEvento("limite_excedido", { caminho: "/api/conta/entrar?email=ana@exemplo.com&token=abc", metodo: "POST", ip: "1.2.3.4", fonteIp: "cf-connecting-ip" });
    expect(linhas).toHaveLength(1);
    const ev = JSON.parse(linhas[0]);
    expect(ev).toMatchObject({ evento: "seguranca", tipo: "limite_excedido", caminho: "/api/conta/entrar", metodo: "POST", fonteIp: "cf-connecting-ip" });
    expect(linhas[0]).not.toContain("ana@exemplo.com");
    expect(linhas[0]).not.toContain("abc");
  });

  it("nunca grava IP em claro: só um resumo que não dá para reverter", () => {
    const linhas = capturar();
    registrarEvento("origem_recusada", { ip: "203.0.113.9" });
    expect(linhas[0]).not.toContain("203.0.113.9");
    expect(JSON.parse(linhas[0]).cliente).toMatch(/^[0-9a-f]{16}$/);
    expect(resumoIp("203.0.113.9")).toBe(resumoIp("203.0.113.9"));
    expect(resumoIp("203.0.113.9")).not.toBe(resumoIp("203.0.113.10"));
  });

  it("omite senhas, tokens, cookies, CPF, cartão e e-mail — pelo nome do campo e pelo conteúdo", () => {
    const linhas = capturar();
    registrarEvento("entrada_invalida", {
      senha: "Segredo123!",
      password: "x",
      token: "tok_123",
      authorization: "Bearer abc.def",
      cookie: "sessao=1",
      email: "ana@exemplo.com",
      detalhe: "cliente ana@exemplo.com, cpf 529.982.247-25, cartão 4111 1111 1111 1111, Bearer xyz.123",
    });
    const l = linhas[0];
    for (const proibido of ["Segredo123!", "tok_123", "abc.def", "sessao=1", "ana@exemplo.com", "529.982.247-25", "4111 1111 1111 1111", "xyz.123"]) {
      expect(l, proibido).not.toContain(proibido);
    }
    const ev = JSON.parse(l);
    expect(ev.senha).toBe("[omitido]");
    expect(ev.detalhe).toContain("[e-mail]");
    expect(ev.detalhe).toContain("[cpf]");
    expect(ev.detalhe).toContain("[numero]");
  });

  it("limita tamanho e profundidade e tira caracteres de controle (sem quebrar a linha do log)", () => {
    expect((sanitizar("a".repeat(1000)) as string).length).toBeLessThanOrEqual(201);
    expect(sanitizar("linha1\nlinha2\r\u0000")).toBe("linha1 linha2  ");
    expect(sanitizar({ a: { b: { c: { d: { e: 1 } } } } })).toEqual({ a: { b: { c: { d: "[...]" } } } });
  });
});
