import { describe, expect, it } from "vitest";
import { lerRascunho, montarRascunho, temConteudo, VALIDADE_RASCUNHO_MS } from "./rascunho.ts";

const contato = { nome: "Maria Teste", email: "maria@exemplo.com", telefone: "(11) 91234-5678", cpf: "123.456.789-09" };
const endereco = { cep: "01001-000", rua: "Praça da Sé", numero: "1", complemento: "", bairro: "Sé", cidade: "São Paulo", uf: "SP" };

describe("rascunho do checkout", () => {
  it("nunca guarda o CPF", () => {
    const r = montarRascunho(contato, endereco, 1000);
    expect(JSON.stringify(r)).not.toContain("123.456.789-09");
    expect(r.contato).toEqual({ nome: "Maria Teste", email: "maria@exemplo.com", telefone: "(11) 91234-5678" });
  });

  it("lê de volta o que foi guardado", () => {
    const r = montarRascunho(contato, endereco, 1000);
    expect(lerRascunho(JSON.stringify(r), 2000)).toEqual(r);
  });

  it("vence em 2 horas", () => {
    const r = montarRascunho(contato, endereco, 0);
    expect(lerRascunho(JSON.stringify(r), VALIDADE_RASCUNHO_MS - 1)).not.toBeNull();
    expect(lerRascunho(JSON.stringify(r), VALIDADE_RASCUNHO_MS + 1)).toBeNull();
  });

  it("descarta formato estranho sem quebrar", () => {
    for (const t of [null, "", "{quebrado", "5", '"texto"', '{"v":2}', '{"v":1,"em":"ontem"}']) expect(lerRascunho(t, 0)).toBeNull();
  });

  it("ignora CPF e campos extras que alguém tenha posto no armazenamento", () => {
    const t = JSON.stringify({ v: 1, em: 0, contato: { nome: "Ana", cpf: "111.111.111-11", senha: "x" }, endereco: { rua: 5, uf: "SPX" }, cartao: "4111" });
    const r = lerRascunho(t, 0);
    expect(r?.contato).toEqual({ nome: "Ana", email: "", telefone: "" });
    expect(r?.endereco.rua).toBe("");
    expect(r?.endereco.uf).toBe("SP");
    expect(JSON.stringify(r)).not.toMatch(/111\.111|senha|4111/);
  });

  it("corta textos maiores que o limite do campo", () => {
    const r = montarRascunho({ ...contato, nome: "a".repeat(500) }, endereco, 0);
    expect(r.contato.nome).toHaveLength(120);
  });

  it("formulário vazio não vira rascunho", () => {
    const vazio = montarRascunho({ nome: " ", email: "", telefone: "", cpf: "123" }, { cep: "", rua: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" }, 0);
    expect(temConteudo(vazio)).toBe(false);
    expect(lerRascunho(JSON.stringify(vazio), 0)).toBeNull();
  });
});
