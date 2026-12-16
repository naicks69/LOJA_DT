import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { amostras, chaveDe, contar, guardarAmostra, guardarVerificacao, problemas, reiniciarIndicadores, somar, totais, verificacoes } from "./indicadores.ts";
import { alerta, avaliarIndicadores, CATALOGO, LIMITES, transicoes, type Alerta } from "./alertas.ts";
import { acessoBasic, acessoBearer, conferirToken, senhaBasic, tokenBearer } from "./acesso.ts";
import { conferirVerificacao } from "./verificacao.ts";
import { htmlDoPainel } from "./painel.ts";
import { definirSaidaLog, escreverLog, nivelDoRelato } from "./log.ts";
import { acompanharAlertas, alertasAtuais, esquecerAlertas, resumoDeSaude } from "./saude.ts";
import { avisarAlertas, esquecerNotificacoes, textoDoAviso } from "./notificacao.ts";
import { registrarFalha } from "../monitoramento/registro.ts";
import { registrarEvento } from "../seguranca/registro.ts";

// Hora de referência dos testes: o minuto atual. Uma data fixa (antes, 15/12/2026 12:00 UTC) fazia um teste
// falhar sozinho 24 h depois — os eventos registrados com a hora real descartam o que ficou para trás.
const T0 = Math.floor(Date.now() / 60_000) * 60_000;
const MIN = 60_000;
const TOKEN = "t".repeat(20) + "-segredo-do-painel-0123456789";

let linhas: string[] = [];
let restaurar: () => void = () => {};

beforeEach(() => {
  reiniciarIndicadores(T0);
  esquecerAlertas();
  esquecerNotificacoes();
  linhas = [];
  restaurar = definirSaidaLog((l) => linhas.push(l));
  vi.spyOn(console, "log").mockImplementation((l: string) => void linhas.push(String(l)));
  vi.spyOn(console, "warn").mockImplementation((l: string) => void linhas.push(String(l)));
  vi.spyOn(console, "error").mockImplementation((l: string) => void linhas.push(String(l)));
});

afterEach(() => {
  restaurar();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const objetos = () => linhas.map((l) => JSON.parse(l) as Record<string, unknown>);

describe("indicadores", () => {
  it("conta por minuto e soma só a janela pedida", () => {
    contar({ categoria: "monitoramento", tipo: "erro_frontend", rota: "/" }, T0 - 20 * MIN);
    contar({ categoria: "monitoramento", tipo: "erro_frontend", rota: "/" }, T0 - 5 * MIN);
    contar({ categoria: "monitoramento", tipo: "erro_frontend", rota: "/" }, T0);
    expect(totais(15, T0)[chaveDe("monitoramento", "erro_frontend")]).toBe(2);
    expect(totais(60, T0)[chaveDe("monitoramento", "erro_frontend")]).toBe(3);
    expect(somar(totais(60, T0), "monitoramento:erro_")).toBe(3);
  });

  it("descarta o que passou de 24 h", () => {
    contar({ categoria: "seguranca", tipo: "limite_excedido" }, T0 - 25 * 60 * MIN);
    contar({ categoria: "seguranca", tipo: "limite_excedido" }, T0);
    expect(somar(totais(48 * 60, T0), "seguranca:")).toBe(1);
  });

  it("agrupa problemas iguais e guarda versões e aparelhos", () => {
    for (let i = 0; i < 3; i++) contar({ categoria: "monitoramento", tipo: "erro_frontend", rota: "/sacola", onde: "app.js:10:2", versao: "abc1234", aparelho: "celular" }, T0 + i);
    contar({ categoria: "monitoramento", tipo: "recurso_falhou", detalhe: "imagem", rota: "/", onde: "/media/x.jpg" }, T0);
    const [p] = problemas(5);
    expect(p).toMatchObject({ tipo: "erro_frontend", rota: "/sacola", total: 3, versoes: ["abc1234"], aparelhos: { celular: 3 } });
    expect(problemas(5)).toHaveLength(2);
  });

  it("guarda no máximo 96 verificações e 60 amostras", () => {
    for (let i = 0; i < 120; i++) guardarVerificacao({ em: T0 + i, ok: true, paginas: [], midias: [], alertas: [] });
    for (let i = 0; i < 80; i++) guardarAmostra({ em: T0 + i, atrasoP99Ms: 1, atrasoMaxMs: 1, memoriaMb: 100 });
    expect(verificacoes()).toHaveLength(96);
    expect(amostras()).toHaveLength(60);
  });

  it("contar nunca lança erro", () => {
    expect(() => contar(null as never)).not.toThrow();
  });
});

describe("regras de alerta", () => {
  const ids = (l: Alerta[]) => l.map((a) => a.id).sort();
  const t = (pares: Record<string, number>) => pares;
  const amostra = (p99: number, mem = 200) => ({ em: T0, atrasoP99Ms: p99, atrasoMaxMs: p99, memoriaMb: mem });

  it("sem nada, sem alerta", () => {
    expect(avaliarIndicadores({}, {}, [])).toEqual([]);
  });

  it("aumento de erros: mínimo de 5 quando o normal é zero", () => {
    expect(ids(avaliarIndicadores(t({ "monitoramento:erro_frontend:-": 4 }), t({ "monitoramento:erro_frontend:-": 4 }), []))).toEqual([]);
    expect(ids(avaliarIndicadores(t({ "monitoramento:erro_frontend:-": 3, "monitoramento:erro_renderizacao:-": 2 }), {}, []))).toEqual(["aumento-de-erros"]);
  });

  it("aumento de erros: com erros de fundo, exige 3× o normal", () => {
    // 24 h com 380 erros fora destes 15 min → normal de 4 a cada 15 min → gatilho 12.
    const t24 = { "monitoramento:erro_frontend:-": 380 + 11 };
    expect(ids(avaliarIndicadores({ "monitoramento:erro_frontend:-": 11 }, t24, []))).toEqual([]);
    expect(ids(avaliarIndicadores({ "monitoramento:erro_frontend:-": 12 }, { "monitoramento:erro_frontend:-": 392 }, []))).toEqual(["aumento-de-erros"]);
  });

  it("erros no servidor e falha de API", () => {
    expect(ids(avaliarIndicadores({ "monitoramento:erro_servidor:render": 3 }, {}, []))).toEqual(["erros-no-servidor"]);
    expect(ids(avaliarIndicadores({ "monitoramento:erro_servidor:route": 5 }, {}, []))).toEqual(["erros-no-servidor", "falha-de-api"]);
    expect(ids(avaliarIndicadores({ "monitoramento:api_falha:timeout": 5 }, {}, []))).toEqual(["falha-de-api"]);
  });

  it("falhas de autenticação somam o navegador e as senhas erradas do painel", () => {
    expect(ids(avaliarIndicadores({ "monitoramento:autenticacao_falha:-": 4, "seguranca:painel_acesso_negado:-": 6 }, {}, []))).toEqual(["falhas-de-autenticacao"]);
  });

  it("lentidão: navegação, API, métricas ruins ou servidor engasgando em 3 de 5 minutos", () => {
    expect(ids(avaliarIndicadores({ "monitoramento:lentidao:navegacao": 5 }, {}, []))).toEqual(["lentidao-anormal"]);
    expect(ids(avaliarIndicadores({ "monitoramento:lentidao:LCP:ruim": 10 }, {}, []))).toEqual(["lentidao-anormal"]);
    expect(ids(avaliarIndicadores({}, {}, [amostra(400), amostra(10), amostra(400), amostra(10), amostra(10)]))).toEqual([]);
    const l = avaliarIndicadores({}, {}, [amostra(400), amostra(10), amostra(400), amostra(500), amostra(10)]);
    expect(ids(l)).toEqual(["lentidao-anormal"]);
    expect(l[0].detalhe).toContain("3 dos últimos 5 minutos");
  });

  it("memória, mídia e abuso", () => {
    expect(ids(avaliarIndicadores({}, {}, [amostra(1, LIMITES.memoriaMb)]))).toEqual(["memoria-alta"]);
    expect(ids(avaliarIndicadores({ "monitoramento:recurso_falhou:imagem": 50, "monitoramento:recurso_falhou:video": 10 }, {}, []))).toEqual(["midia-falhando"]);
    expect(ids(avaliarIndicadores({ "monitoramento:recurso_falhou:script": 100 }, {}, []))).toEqual([]);
    expect(ids(avaliarIndicadores({ "seguranca:limite_excedido:-": 10 }, {}, []))).toEqual(["possivel-abuso"]);
  });

  it("alertas do servidor vêm marcados com a origem", () => {
    expect(avaliarIndicadores({ "monitoramento:erro_servidor:render": 3 }, {}, [])[0].origem).toBe("servidor");
  });

  it("transições: novo, mantido e resolvido", () => {
    const a = alerta("site-indisponivel", "x");
    const b = alerta("falha-de-backup", "y");
    expect(transicoes([], [a])).toEqual({ novos: [a], resolvidos: [] });
    expect(transicoes(["site-indisponivel"], [a, b])).toEqual({ novos: [b], resolvidos: [] });
    expect(transicoes(["site-indisponivel", "falha-de-backup"], [])).toEqual({ novos: [], resolvidos: ["site-indisponivel", "falha-de-backup"] });
  });

  it("todo alerta do catálogo tem título e severidade", () => {
    for (const [id, c] of Object.entries(CATALOGO)) {
      expect(id).toMatch(/^[a-z-]+$/);
      expect(c.titulo.length).toBeGreaterThan(5);
      expect(["critico", "atencao"]).toContain(c.severidade);
    }
  });
});

describe("acesso ao painel", () => {
  const basic = (senha: string, usuario = "qualquer") => `Basic ${Buffer.from(`${usuario}:${senha}`).toString("base64")}`;

  it("sem token configurado (ou curto demais) o painel fica desligado", () => {
    vi.stubEnv("PAINEL_TECNICO_TOKEN", "");
    expect(acessoBasic(basic(TOKEN))).toBe("desligado");
    vi.stubEnv("PAINEL_TECNICO_TOKEN", "curto-demais");
    expect(acessoBearer(`Bearer curto-demais`)).toBe("desligado");
    expect(conferirToken("curto-demais")).toBe(false);
  });

  it("Basic: qualquer usuário, senha igual ao token", () => {
    vi.stubEnv("PAINEL_TECNICO_TOKEN", TOKEN);
    expect(acessoBasic(null)).toBe("sem-credencial");
    expect(acessoBasic("Basic !!!")).toBe("sem-credencial");
    expect(acessoBasic(basic("errada"))).toBe("negado");
    expect(acessoBasic(basic(TOKEN.slice(0, -1)))).toBe("negado");
    expect(acessoBasic(basic(TOKEN))).toBe("liberado");
    expect(acessoBasic(basic(TOKEN, "dt"))).toBe("liberado");
    expect(senhaBasic(basic("a:b:c"))).toBe("a:b:c");
  });

  it("Bearer: só o token exato", () => {
    vi.stubEnv("PAINEL_TECNICO_TOKEN", TOKEN);
    expect(acessoBearer(null)).toBe("sem-credencial");
    expect(acessoBearer(basic(TOKEN))).toBe("sem-credencial");
    expect(acessoBearer(`Bearer ${TOKEN}x`)).toBe("negado");
    expect(acessoBearer(`Bearer ${TOKEN}`)).toBe("liberado");
    expect(tokenBearer("Bearer   abc")).toBe("abc");
  });
});

describe("verificação externa recebida", () => {
  const ok = { ok: true, paginas: [{ caminho: "/armacoes", status: 200, ms: 320 }], midias: [{ caminho: "/media/x.jpg", status: 200 }], alertas: ["lentidao-anormal"], primeiraRespostaMs: 41000 };

  it("aceita o formato certo", () => {
    expect(conferirVerificacao(ok, T0)).toEqual({ em: T0, ...ok });
  });

  it("recusa campo extra, alerta fora do catálogo, endereço de outro site e números fora da faixa", () => {
    expect(conferirVerificacao({ ...ok, email: "a@b.c" })).toBeNull();
    expect(conferirVerificacao({ ...ok, alertas: ["inventado"] })).toBeNull();
    expect(conferirVerificacao({ ...ok, paginas: [{ caminho: "https://outro.site/", status: 200, ms: 1 }] })).toBeNull();
    expect(conferirVerificacao({ ...ok, paginas: [{ caminho: "/a?email=x@y.z", status: 200, ms: 1 }] })).toBeNull();
    expect(conferirVerificacao({ ...ok, paginas: [{ caminho: "/", status: 9999, ms: 1 }] })).toBeNull();
    expect(conferirVerificacao({ ...ok, primeiraRespostaMs: -1 })).toBeNull();
    expect(conferirVerificacao({ ...ok, ok: "sim" })).toBeNull();
    expect(conferirVerificacao([ok])).toBeNull();
  });
});

describe("logs sem dados sensíveis", () => {
  it("campos e textos sensíveis nunca chegam à linha", () => {
    escreverLog("teste", "aviso", {
      senha: "minha-senha-123",
      token: "abc.def.ghi",
      authorization: "Bearer xyz987654321",
      cartao: "4111 1111 1111 1111",
      numeroCartao: "4111111111111111",
      cvv: "123",
      mensagem: "falhou para cliente@exemplo.com cpf 123.456.789-09 com Bearer eyJhbGciOi.abc.def cartão 4111111111111111 senha=Segredo123 password: Outra456 /x?token=tk789&y=1 {\"api_key\":\"ak000\"}",
      rota: "/checkout",
    }, T0);
    const linha = linhas.join("\n");
    for (const proibido of ["minha-senha-123", "abc.def.ghi", "xyz987654321", "4111", "cliente@exemplo.com", "123.456.789-09", "eyJhbGciOi", "Segredo123", "Outra456", "tk789", "ak000"]) expect(linha).not.toContain(proibido);
    expect(linha).toContain("senha=[omitido]");
    const [o] = objetos();
    expect(o).toMatchObject({ evento: "teste", nivel: "aviso", servico: "site", rota: "/checkout" });
    expect(o.em).toBe(new Date(T0).toISOString());
  });

  it("relato do navegador e evento de segurança saem no formato comum e são contados", () => {
    registrarFalha({ tipo: "erro_frontend", rota: "/sacola", mensagem: "x de cliente@exemplo.com", aparelho: "celular" }, T0);
    registrarEvento("painel_acesso_negado", { caminho: "/admin/saude?senha=123", ip: "203.0.113.9", via: "basic", authorization: "Basic abc" });
    const [rel, seg] = objetos();
    expect(rel).toMatchObject({ evento: "monitoramento", nivel: "erro", tipo: "erro_frontend", rota: "/sacola" });
    expect(seg).toMatchObject({ evento: "seguranca", nivel: "aviso", tipo: "painel_acesso_negado", caminho: "/admin/saude" });
    const tudo = linhas.join("\n");
    expect(tudo).not.toContain("cliente@exemplo.com");
    expect(tudo).not.toContain("203.0.113.9");
    expect(tudo).not.toContain("senha=123");
    expect(tudo).not.toContain("Basic abc");
    expect(somar(totais(15, Date.now()), "seguranca:painel_acesso_negado:")).toBe(1);
    expect(somar(totais(15, T0), "monitoramento:erro_frontend:")).toBe(1);
  });

  it("gravidade por tipo", () => {
    expect(nivelDoRelato("erro_servidor")).toBe("erro");
    expect(nivelDoRelato("navegacao", "404")).toBe("info");
    expect(nivelDoRelato("navegacao", "chunk")).toBe("aviso");
    expect(nivelDoRelato("lentidao")).toBe("aviso");
  });
});

describe("alertas no log e aviso pelo webhook", () => {
  it("registra começo e fim uma vez só", () => {
    for (let i = 0; i < 3; i++) contar({ categoria: "monitoramento", tipo: "erro_servidor", detalhe: "render", rota: "/" }, T0);
    acompanharAlertas(alertasAtuais(T0), T0);
    acompanharAlertas(alertasAtuais(T0 + MIN), T0 + MIN);
    acompanharAlertas(alertasAtuais(T0 + 20 * MIN), T0 + 20 * MIN);
    const alertas = objetos().filter((o) => o.evento === "alerta");
    expect(alertas).toEqual([
      expect.objectContaining({ tipo: "erros-no-servidor", situacao: "ativo", nivel: "critico", valor: 3, limite: 3, origem: "servidor" }),
      expect.objectContaining({ tipo: "erros-no-servidor", situacao: "resolvido", nivel: "info", duracaoMin: 20 }),
    ]);
  });

  it("alerta trazido pela rotina externa vai para o log, mas não é avisado de novo pelo servidor", async () => {
    vi.stubEnv("ALERTA_WEBHOOK_URL", "https://hooks.exemplo.invalid/x");
    const espiao = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 204 }));
    guardarVerificacao({ em: T0, ok: false, paginas: [], midias: [], alertas: ["midia-falhando"] });
    acompanharAlertas(alertasAtuais(T0), T0);
    acompanharAlertas(alertasAtuais(T0 + 41 * MIN), T0 + 41 * MIN);
    await Promise.resolve();
    expect(objetos().filter((o) => o.evento === "alerta").map((o) => o.situacao)).toEqual(["ativo", "resolvido"]);
    expect(espiao).not.toHaveBeenCalled();
  });

  it("sem ALERTA_WEBHOOK_URL nada sai", async () => {
    vi.stubEnv("ALERTA_WEBHOOK_URL", "");
    const enviar = vi.fn();
    expect(await avisarAlertas([alerta("erros-no-servidor", "x")], [], T0, enviar as never)).toBe(0);
    expect(enviar).not.toHaveBeenCalled();
  });

  it("envia texto técnico, segura repetição e nunca registra o endereço do webhook", async () => {
    const url = "https://hooks.exemplo.invalid/servicos/SEGREDO123";
    vi.stubEnv("ALERTA_WEBHOOK_URL", url);
    const corpos: Record<string, unknown>[] = [];
    const enviar = vi.fn(async (_u: string, init: RequestInit) => {
      corpos.push(JSON.parse(String(init.body)));
      return new Response(null, { status: 204 });
    });
    const a = alerta("aumento-de-erros", "7 erros de tela em 15 min (cliente@exemplo.com).", 7, 5);
    expect(await avisarAlertas([a], [], T0, enviar as never)).toBe(1);
    expect(await avisarAlertas([a], [], T0 + 10 * MIN, enviar as never)).toBe(0); // repetido em menos de 30 min
    expect(await avisarAlertas([], [{ id: "aumento-de-erros", titulo: a.titulo, duracaoMin: 12 }], T0 + 12 * MIN, enviar as never)).toBe(1);
    expect(corpos[0]).toMatchObject({ tipo: "monitoramento", alerta: "aumento-de-erros", situacao: "ativo", severidade: "atencao" });
    expect(String(corpos[0].text)).toContain("ALERTA de atenção");
    expect(String(corpos[0].text)).not.toContain("cliente@exemplo.com");
    expect(String(corpos[1].text)).toContain("Resolvido");

    const falha = vi.fn(async () => new Response(null, { status: 500 }));
    await avisarAlertas([alerta("site-indisponivel", "x")], [], T0, falha as never);
    expect(linhas.join("\n")).toContain('"situacao":"falhou"');
    expect(linhas.join("\n")).not.toContain("SEGREDO123");
  });

  it("no máximo 12 mensagens por hora", async () => {
    vi.stubEnv("ALERTA_WEBHOOK_URL", "https://hooks.exemplo.invalid/x");
    const enviar = vi.fn(async () => new Response(null, { status: 200 }));
    const todos = (Object.keys(CATALOGO) as (keyof typeof CATALOGO)[]).map((id) => alerta(id, "x"));
    expect(await avisarAlertas(todos, [], T0, enviar as never)).toBe(12);
    expect(enviar).toHaveBeenCalledTimes(12);
  });

  it("texto do aviso crítico", () => {
    expect(textoDoAviso(alerta("site-indisponivel", "Sem resposta em 3 tentativas."), "ativo")).toMatch(/^\[DT Log · site\] ALERTA CRÍTICO — Site indisponível: Sem resposta/);
  });
});

describe("painel", () => {
  it("escapa tudo o que vem dos contadores e não leva o token", () => {
    vi.stubEnv("PAINEL_TECNICO_TOKEN", TOKEN);
    contar({ categoria: "monitoramento", tipo: "erro_frontend", rota: "/<script>alert(1)</script>", onde: `"><img src=x onerror=alert(1)>` }, T0);
    guardarVerificacao({ em: T0, ok: true, paginas: [{ caminho: "/<b>", status: 200, ms: 10 }], midias: [], alertas: [], primeiraRespostaMs: 42_000 });
    const html = htmlDoPainel(resumoDeSaude(T0));
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain(TOKEN);
    expect(html).toContain('name="robots" content="noindex');
    expect(html).toContain("o site estava dormindo");
    expect(html).not.toMatch(/<script\b/);
  });

  it("alerta apontado pela rotina externa aparece por até 40 min", () => {
    guardarVerificacao({ em: T0, ok: false, paginas: [], midias: [], alertas: ["falha-de-backup"] });
    expect(alertasAtuais(T0 + 39 * MIN).map((a) => [a.id, a.origem])).toEqual([["falha-de-backup", "rotina"]]);
    expect(alertasAtuais(T0 + 41 * MIN)).toEqual([]);
  });
});
