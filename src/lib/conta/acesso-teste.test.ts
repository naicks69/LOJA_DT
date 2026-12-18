import { describe, expect, it } from "vitest";
import { POLITICAS } from "../seguranca/politicas.ts";
import { mensagemDeErro } from "../../components/conta/FormularioContaTeste.tsx";
import { chaveDoEmail, emailLiberado, emailsDeTeste, segredoDaSessao } from "./acesso-teste.ts";
import { CAMINHOS_LIBERADOS } from "./auth.ts";

describe("lista de e-mails do teste", () => {
  it("sem lista, ninguém entra", () => {
    expect(emailsDeTeste(undefined).size).toBe(0);
    expect(emailsDeTeste("").size).toBe(0);
    expect(emailLiberado("alguem@exemplo.com", emailsDeTeste(undefined))).toBe(false);
  });

  it("aceita vírgula, ponto e vírgula ou espaço, sem diferenciar maiúsculas, e ignora o que não é e-mail", () => {
    const lista = emailsDeTeste(" Gerente@Loja.com.br, outra@loja.com ; nao-e-email , x@y");
    expect([...lista].sort()).toEqual(["gerente@loja.com.br", "outra@loja.com"]);
    expect(emailLiberado("GERENTE@loja.com.br ", lista)).toBe(true);
    expect(emailLiberado("intruso@loja.com.br", lista)).toBe(false);
    expect(emailLiberado(undefined, lista)).toBe(false);
    expect(emailLiberado(["gerente@loja.com.br"], lista)).toBe(false);
  });

  it("a chave da conta para o limite de tentativas não guarda o e-mail", () => {
    const k = chaveDoEmail("Gerente@Loja.com.br");
    expect(k).toBe(chaveDoEmail("gerente@loja.com.br"));
    expect(k).not.toContain("gerente");
    expect(k).toHaveLength(22);
  });
});

describe("segredo da sessão", () => {
  const banco = "postgresql://u:senha-aleatoria@ep-x.sa-east-1.aws.neon.tech/neondb?sslmode=require";
  it("sem banco nem segredo próprio: sem login", () => {
    expect(segredoDaSessao({})).toBeNull();
  });
  it("deriva do banco, sempre igual para o mesmo banco e sem conter a senha", () => {
    const s = segredoDaSessao({ DATABASE_URL: banco });
    expect(s).toBe(segredoDaSessao({ DATABASE_URL: banco }));
    expect(s).not.toBe(segredoDaSessao({ DATABASE_URL: banco.replace("aleatoria", "outra") }));
    expect(s!.length).toBeGreaterThanOrEqual(40);
    expect(s).not.toContain("senha");
  });
  it("usa BETTER_AUTH_SECRET quando existe e é longo", () => {
    const proprio = "x".repeat(40);
    expect(segredoDaSessao({ DATABASE_URL: banco, BETTER_AUTH_SECRET: proprio })).toBe(proprio);
    expect(segredoDaSessao({ DATABASE_URL: banco, BETTER_AUTH_SECRET: "curto" })).not.toBe("curto");
  });
});

describe("rotas do login", () => {
  it("só os caminhos usados pelo site respondem", () => {
    expect([...CAMINHOS_LIBERADOS].sort()).toEqual(["/get-session", "/sign-in/email", "/sign-out", "/sign-up/email"]);
  });
  it("login e cadastro têm os limites de tentativa próprios; o resto do login, um limite geral", () => {
    const politica = (caminho: string) => POLITICAS.find((p) => p.padrao.test(caminho))?.politica.nome;
    expect(politica("/api/auth/sign-in/email")).toBe("login");
    expect(politica("/api/auth/sign-up/email")).toBe("cadastro");
    expect(politica("/api/auth/get-session")).toBe("conta");
    expect(politica("/api/auth/sign-out")).toBe("conta");
  });
  it("mensagens de erro em português, sem fingir sucesso", () => {
    expect(mensagemDeErro(403, "EMAIL_FORA_DO_TESTE")).toMatch(/não está liberado/);
    expect(mensagemDeErro(401, "INVALID_EMAIL_OR_PASSWORD")).toBe("E-mail ou senha incorretos.");
    expect(mensagemDeErro(429, undefined)).toMatch(/Muitas tentativas/);
    expect(mensagemDeErro(422, "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL")).toMatch(/Já existe/);
    expect(mensagemDeErro(500, undefined)).toMatch(/Não deu certo/);
  });
});
