import { describe, expect, it } from "vitest";
import { normalizarCaminho, politicaPara } from "./politicas";

describe("políticas de limite por rota", () => {
  it("cada tipo de rota sensível tem sua política", () => {
    expect(politicaPara("/api/conta/entrar").nome).toBe("login");
    expect(politicaPara("/api/conta/cadastro").nome).toBe("cadastro");
    expect(politicaPara("/api/conta/recuperar-senha").nome).toBe("recuperacao");
    expect(politicaPara("/api/formularios/contato").nome).toBe("formulario");
    expect(politicaPara("/api/busca").nome).toBe("busca");
    expect(politicaPara("/api/checkout/pedido").nome).toBe("checkout");
    expect(politicaPara("/api/frete").nome).toBe("checkout");
    expect(politicaPara("/api/seguranca/csp").nome).toBe("csp");
    expect(politicaPara("/api/monitoramento").nome).toBe("monitoramento");
    expect(politicaPara("/api/monitoramento").semChecagemDeOrigem).toBeFalsy();
    expect(politicaPara("/api/qualquer-outra").nome).toBe("api");
  });

  it("área administrativa sempre bloqueada", () => {
    for (const c of ["/admin", "/admin/", "/admin/produtos", "/api/admin", "/api/admin/usuarios"]) {
      expect(politicaPara(c).bloquear, c).toBe(true);
    }
  });

  it("painel técnico é a única exceção da área administrativa, e só esse endereço exato", () => {
    for (const c of ["/admin/saude", "/admin/saude/", "/ADMIN/Saude", "/%61dmin/saude"]) {
      expect(politicaPara(c).nome, c).toBe("painel");
      expect(politicaPara(c).painel, c).toBe(true);
      expect(politicaPara(c).bloquear, c).toBeFalsy();
    }
    for (const c of ["/admin/saude/x", "/admin/saudeX", "/api/admin/saude", "/admin/saude/../produtos"]) {
      expect(politicaPara(c).bloquear, c).toBe(true);
    }
  });

  it("rotas de saúde: limite próprio e sem checagem de origem (a rotina externa não manda Origin)", () => {
    for (const c of ["/api/saude", "/api/saude/detalhes", "/api/saude/verificacao", "/api/saude/simular"]) {
      expect(politicaPara(c).nome, c).toBe("saude");
      expect(politicaPara(c).semChecagemDeOrigem, c).toBe(true);
    }
    expect(politicaPara("/api/saudeX").nome).toBe("api");
  });

  it("variações de escrita não escapam da regra", () => {
    expect(politicaPara("/API/Conta/Entrar").nome).toBe("login");
    expect(politicaPara("/api//conta///entrar/").nome).toBe("login");
    expect(politicaPara("/api/conta/%65ntrar").nome).toBe("login");
    expect(politicaPara("/%61dmin").bloquear).toBe(true);
    expect(politicaPara("/%2561dmin").bloquear).toBe(true); // codificado duas vezes
    expect(normalizarCaminho("/api\\admin")).toBe("/api/admin");
  });

  it("limites proporcionais ao risco: login, cadastro e recuperação mais apertados que busca", () => {
    const porMinuto = (c: string) => {
      const p = politicaPara(c).porIp;
      return p.limite / (p.janelaMs / 60_000);
    };
    expect(porMinuto("/api/conta/recuperar-senha")).toBeLessThan(porMinuto("/api/conta/entrar"));
    expect(porMinuto("/api/conta/entrar")).toBeLessThan(porMinuto("/api/busca"));
    expect(porMinuto("/api/conta/cadastro")).toBeLessThan(porMinuto("/api/formularios/contato"));
  });
});
