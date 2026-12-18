import { describe, expect, it } from "vitest";
import { cnpjValido, formatarCnpj, mascararCnpj, normalizarCnpj } from "./cnpj.ts";
import { ehAdmin, emailLiberado, emailsDeAdmin } from "./acesso-teste.ts";

describe("CNPJ", () => {
  it("aceita CNPJ numérico com ou sem pontuação", () => {
    expect(cnpjValido("11.222.333/0001-81")).toBe(true);
    expect(cnpjValido("11222333000181")).toBe(true);
  });

  it("aceita o CNPJ alfanumérico (Receita Federal, julho de 2026), também em minúsculas", () => {
    expect(cnpjValido("12.ABC.345/01DE-35")).toBe(true);
    expect(cnpjValido("12abc34501de35")).toBe(true);
    expect(normalizarCnpj("12.abc.345/01de-35")).toBe("12ABC34501DE35");
  });

  it("recusa dígito errado, sequência repetida, tamanho errado e o que não é texto", () => {
    for (const c of ["11.222.333/0001-82", "00.000.000/0000-00", "11111111111111", "1122233300018", "12ABC34501DE3X", "", null, 11222333000181, "x".repeat(40)]) {
      expect(cnpjValido(c)).toBe(false);
    }
  });

  it("formata para mostrar e mascara enquanto digita", () => {
    expect(formatarCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(mascararCnpj("11222333000181999")).toBe("11.222.333/0001-81");
    expect(mascararCnpj("12abc")).toBe("12.ABC");
  });
});

describe("administrador (CONTA_ADMIN_EMAILS)", () => {
  it("só é administrador quem está na lista, sem diferenciar maiúsculas", () => {
    const lista = emailsDeAdmin(" Dono@Loja.com.br ");
    expect(ehAdmin("dono@loja.com.br", lista)).toBe(true);
    expect(ehAdmin("outra@loja.com.br", lista)).toBe(false);
    expect(ehAdmin(undefined, lista)).toBe(false);
    expect(emailsDeAdmin(undefined).size).toBe(0);
  });

  it("o administrador também pode entrar, mesmo fora da lista do teste", () => {
    const antes = { teste: process.env.CONTA_TESTE_EMAILS, admin: process.env.CONTA_ADMIN_EMAILS };
    try {
      process.env.CONTA_TESTE_EMAILS = "loja@exemplo.com.br";
      process.env.CONTA_ADMIN_EMAILS = "dono@exemplo.com.br";
      expect(emailLiberado("dono@exemplo.com.br")).toBe(true);
      expect(emailLiberado("loja@exemplo.com.br")).toBe(true);
      expect(ehAdmin("loja@exemplo.com.br")).toBe(false);
      expect(emailLiberado("intruso@exemplo.com.br")).toBe(false);
    } finally {
      if (antes.teste === undefined) delete process.env.CONTA_TESTE_EMAILS;
      else process.env.CONTA_TESTE_EMAILS = antes.teste;
      if (antes.admin === undefined) delete process.env.CONTA_ADMIN_EMAILS;
      else process.env.CONTA_ADMIN_EMAILS = antes.admin;
    }
  });
});
