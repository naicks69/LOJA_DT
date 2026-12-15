import { describe, expect, it } from "vitest";
import { LIMITES, limparTexto, validarConta, validarContato, validarEndereco } from "./formularios";

const contato = { nome: "Ana Souza", email: "ana@exemplo.com", telefone: "(11) 98765-4321", cpf: "529.982.247-25" };
const endereco = { cep: "01310-100", rua: "Avenida Paulista", numero: "1000", complemento: "", bairro: "Bela Vista", cidade: "São Paulo", uf: "SP" };

describe("regras dos formulários (as mesmas no navegador e no servidor)", () => {
  it("aceita dados corretos", () => {
    expect(validarContato(contato)).toEqual({});
    expect(validarEndereco(endereco)).toEqual({});
    expect(validarConta({ email: "ana@exemplo.com", senha: "12345678" }, "entrar")).toEqual({});
    expect(validarConta({ nome: "Ana Souza", email: "ana@exemplo.com", senha: "12345678" }, "criar")).toEqual({});
  });

  it("mensagens claras para cada erro", () => {
    expect(validarConta({ email: "ana", senha: "123" }, "entrar")).toEqual({
      email: "Informe um e-mail válido.",
      senha: "A senha precisa ter pelo menos 8 caracteres.",
    });
    expect(validarConta({ nome: "Ana", email: "ana@exemplo.com", senha: "12345678" }, "criar").nome).toBe("Informe nome e sobrenome.");
    expect(validarContato({ ...contato, cpf: "111.111.111-11" }).cpf).toBe("CPF inválido.");
  });

  it("recusa textos longos demais (envio abusivo pela interface ou direto no servidor)", () => {
    expect(validarConta({ email: `${"a".repeat(250)}@exemplo.com`, senha: "12345678" }, "entrar").email).toBe(`Use no máximo ${LIMITES.email} caracteres.`);
    expect(validarConta({ email: "ana@exemplo.com", senha: "x".repeat(LIMITES.senhaMax + 1) }, "entrar").senha).toMatch(/no máximo/);
    expect(validarContato({ ...contato, nome: "Ana ".repeat(100) }).nome).toMatch(/no máximo/);
    expect(validarEndereco({ ...endereco, complemento: "x".repeat(100) }).complemento).toMatch(/no máximo/);
    expect(validarContato({ ...contato, telefone: "1".repeat(40) }).telefone).toBeDefined();
  });

  it("recusa estado fora da lista (parâmetro manipulado)", () => {
    expect(validarEndereco({ ...endereco, uf: "XX" }).uf).toBe("Estado inválido.");
  });

  it("e-mail enorme não trava a validação", () => {
    const inicio = performance.now();
    validarConta({ email: "a@" + ".".repeat(100_000) + "!", senha: "12345678" }, "entrar");
    expect(performance.now() - inicio).toBeLessThan(50);
  });

  it("limpa caracteres de controle", () => {
    expect(limparTexto("  Ana\u0000 Souza\n ")).toBe("Ana Souza");
  });
});
