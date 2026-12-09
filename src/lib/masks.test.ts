import { describe, expect, it } from "vitest";
import { isValidCPF, isValidEmail, maskCEP, maskCPF, maskPhone } from "./masks";

describe("máscaras e validações", () => {
  it("formata CEP, telefone e CPF", () => {
    expect(maskCEP("01310100")).toBe("01310-100");
    expect(maskPhone("11987654321")).toBe("(11) 98765-4321");
    expect(maskPhone("1132345678")).toBe("(11) 3234-5678");
    expect(maskCPF("52998224725")).toBe("529.982.247-25");
  });
  it("valida CPF pelo dígito verificador", () => {
    expect(isValidCPF("529.982.247-25")).toBe(true);
    expect(isValidCPF("529.982.247-24")).toBe(false);
    expect(isValidCPF("111.111.111-11")).toBe(false);
  });
  it("valida e-mail", () => {
    expect(isValidEmail("cliente@exemplo.com")).toBe(true);
    expect(isValidEmail("cliente@exemplo")).toBe(false);
  });
});
