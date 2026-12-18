import { afterEach, describe, expect, it } from "vitest";
import { definirSaidaLog } from "../observabilidade/log.ts";
import {
  aguardarConferencia,
  conferirBanco,
  descreverEndereco,
  esquecerResultado,
  estadoDoBanco,
  motivoDoErro,
  opcoesDeConexao,
  resumoPublico,
  VALIDADE_FALHA_MS,
  VALIDADE_OK_MS,
} from "./verificar.ts";

const SENHA = "npg_SenhaSecreta123";
const NEON = `postgresql://neondb_owner:${SENHA}@ep-cool-name-a1b2c3d4-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require`;

afterEach(() => esquecerResultado());

describe("endereço do banco", () => {
  it("reconhece Neon e Render sem guardar endereço, usuário ou senha", () => {
    expect(descreverEndereco(NEON)).toEqual({ provedor: "neon", regiao: "sa-east-1" });
    expect(descreverEndereco("postgresql://u:p@ep-x-123.us-east-2.aws.neon.tech/db")).toEqual({ provedor: "neon", regiao: "us-east-2" });
    // Endereços mais novos do Neon trazem um trecho "c-<n>." antes da região
    expect(descreverEndereco("postgresql://u:p@ep-x-123-pooler.c-2.sa-east-1.aws.neon.tech/db")).toEqual({ provedor: "neon", regiao: "sa-east-1" });
    expect(descreverEndereco("postgresql://u:p@dpg-abc123-a.oregon-postgres.render.com/db")).toEqual({ provedor: "render", regiao: "oregon" });
    expect(descreverEndereco("postgresql://u:p@dpg-abc123-a/db")).toEqual({ provedor: "render" });
    expect(descreverEndereco("postgres://u:p@localhost:5432/db")).toEqual({ provedor: "outro" });
    expect(descreverEndereco("https://exemplo.com")).toBeNull();
    expect(descreverEndereco("não é endereço")).toBeNull();
  });

  it("sslmode=require vira verify-full (mesmo comportamento, sem aviso) e liga a proteção do login", () => {
    const o = opcoesDeConexao(NEON);
    expect(o.enableChannelBinding).toBe(true);
    const u = new URL(o.connectionString);
    expect(u.searchParams.get("sslmode")).toBe("verify-full");
    expect(u.searchParams.has("channel_binding")).toBe(false);
    expect(opcoesDeConexao("postgresql://u:p@dpg-abc123-a/db").enableChannelBinding).toBe(false);
  });

  it("motivo da falha em uma palavra, nunca a mensagem original", () => {
    expect(motivoDoErro({ code: "28P01", message: `password authentication failed for user "neondb_owner"` })).toBe("senha_ou_usuario");
    expect(motivoDoErro({ code: "3D000" })).toBe("banco_inexistente");
    expect(motivoDoErro({ code: "ENOTFOUND", message: "getaddrinfo ENOTFOUND ep-x.neon.tech" })).toBe("endereco_nao_encontrado");
    expect(motivoDoErro({ code: "ECONNREFUSED" })).toBe("conexao_recusada");
    expect(motivoDoErro(new Error("Connection terminated due to connection timeout"))).toBe("tempo_esgotado");
    expect(motivoDoErro({ code: "SELF_SIGNED_CERT_IN_CHAIN" })).toBe("ssl");
    expect(motivoDoErro(new Error("algo estranho"))).toBe("outro");
    expect(motivoDoErro(undefined)).toBe("outro");
  });
});

describe("conferência", () => {
  it("sem DATABASE_URL: não configurado, sem tentar conectar", async () => {
    let chamou = false;
    const r = await conferirBanco(undefined, async () => ((chamou = true), 1));
    expect(r.estado).toBe("nao_configurado");
    expect(chamou).toBe(false);
  });

  it("endereço inválido não tenta conectar", async () => {
    let chamou = false;
    const r = await conferirBanco("mysql://u:p@h/db", async () => ((chamou = true), 1));
    expect(r).toMatchObject({ estado: "falha", motivo: "endereco_invalido" });
    expect(chamou).toBe(false);
  });

  it("ok e falha nunca levam senha, usuário ou endereço para o resultado nem para o log", async () => {
    const linhas: string[] = [];
    const restaurar = definirSaidaLog((l) => linhas.push(l));
    try {
      const ok = await conferirBanco(NEON, async () => 42, () => 1000);
      expect(ok).toEqual({ estado: "ok", provedor: "neon", regiao: "sa-east-1", ms: 42, em: 1000 });
      const falha = await conferirBanco(NEON, async () => {
        throw Object.assign(new Error(`password authentication failed for user "neondb_owner" at ${NEON}`), { code: "28P01" });
      });
      expect(falha).toMatchObject({ estado: "falha", motivo: "senha_ou_usuario", provedor: "neon" });
      estadoDoBanco({ url: NEON, conferir: async () => 7 });
      await aguardarConferencia();
      const tudo = JSON.stringify([ok, falha, estadoDoBanco({ url: NEON }), linhas]);
      for (const segredo of [SENHA, "neondb_owner", "ep-cool-name", "neon.tech", "password"]) expect(tudo).not.toContain(segredo);
      expect(linhas.some((l) => l.includes('"tipo":"banco_conferido"') && l.includes('"estado":"ok"'))).toBe(true);
    } finally {
      restaurar();
    }
  });
});

describe("estado guardado (não manter o banco acordado)", () => {
  it("responde na hora, confere em segundo plano e reaproveita o resultado bom por 6 horas", async () => {
    let t = 0;
    let conferencias = 0;
    const conferir = async () => (conferencias++, 5);
    const opcoes = { url: NEON, conferir, agora: () => t };
    expect(estadoDoBanco(opcoes).estado).toBe("verificando");
    expect(estadoDoBanco(opcoes).estado).toBe("verificando"); // uma conferência por vez
    await aguardarConferencia();
    expect(conferencias).toBe(1);
    t = VALIDADE_OK_MS - 1;
    expect(estadoDoBanco(opcoes).estado).toBe("ok");
    await aguardarConferencia();
    expect(conferencias).toBe(1);
    t = VALIDADE_OK_MS;
    expect(estadoDoBanco(opcoes).estado).toBe("ok"); // devolve o antigo enquanto confere de novo
    await aguardarConferencia();
    expect(conferencias).toBe(2);
  });

  it("depois de uma falha, tenta de novo em 10 minutos", async () => {
    let t = 0;
    let conferencias = 0;
    const conferir = async () => {
      conferencias++;
      throw Object.assign(new Error("x"), { code: "ECONNREFUSED" });
    };
    const opcoes = { url: NEON, conferir, agora: () => t };
    estadoDoBanco(opcoes);
    await aguardarConferencia();
    expect(estadoDoBanco(opcoes)).toMatchObject({ estado: "falha", motivo: "conexao_recusada" });
    t = VALIDADE_FALHA_MS;
    estadoDoBanco(opcoes);
    await aguardarConferencia();
    expect(conferencias).toBe(2);
  });

  it("o resumo público troca o horário pela idade do resultado", () => {
    expect(resumoPublico({ estado: "ok", provedor: "neon", regiao: "sa-east-1", ms: 3, em: 1000 }, 61_000)).toEqual({
      estado: "ok",
      provedor: "neon",
      regiao: "sa-east-1",
      ms: 3,
      conferidoHaSegundos: 60,
    });
    expect(resumoPublico({ estado: "nao_configurado", em: 5 })).toEqual({ estado: "nao_configurado" });
  });
});
