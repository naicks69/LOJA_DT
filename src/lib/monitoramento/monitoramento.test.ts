import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aparelhoPelaLargura, conferirEvento, conferirLote, limparCaminho } from "./eventos.ts";
import { criarMonitor, descreverErro, ehFalhaDeCarregamento, localDoErro, MAX_POR_PAGINA } from "./cliente.ts";
import { definirSaidaMonitoramento, limparRepeticoes, registrarFalha } from "./registro.ts";
import { POST } from "../../app/api/monitoramento/route.ts";
import { definirSaida } from "../seguranca/registro.ts";

describe("limparCaminho", () => {
  it("fica só com o caminho, sem consulta nem fragmento", () => {
    expect(limparCaminho("/armacoes?q=maria@exemplo.com#topo")).toBe("/armacoes");
    expect(limparCaminho("/produto/x?cpf=123.456.789-09")).toBe("/produto/x");
  });

  it("endereço de outro site vira 'externo'", () => {
    expect(limparCaminho("https://outro.site/x")).toBe("externo");
    expect(limparCaminho("https://outro.site/x", "https://loja.com.br")).toBe("externo");
    expect(limparCaminho("https://loja.com.br/x?a=1", "https://loja.com.br")).toBe("/x");
  });

  it("tira dado pessoal até do próprio caminho", () => {
    expect(limparCaminho("/busca/maria@exemplo.com")).toBe("/busca/[e-mail]");
  });
});

describe("conferirEvento", () => {
  it("monta um objeto novo só com campos conhecidos", () => {
    const e = conferirEvento({
      tipo: "erro_frontend",
      rota: "/sacola?cupom=X",
      mensagem: "Falhou para maria@exemplo.com, CPF 123.456.789-09",
      senha: "123456",
      cookie: "sessao=abc",
      corpo: { nome: "Maria" },
      status: 500,
    });
    expect(e).toEqual({ tipo: "erro_frontend", rota: "/sacola", mensagem: "Falhou para [e-mail] CPF [cpf]", status: 500 });
  });

  it("recusa tipo desconhecido e valores fora do formato", () => {
    expect(conferirEvento({ tipo: "qualquer", rota: "/" })).toBeNull();
    expect(conferirEvento("texto")).toBeNull();
    const e = conferirEvento({ tipo: "lentidao", rota: "/", status: "500", duracaoMs: -1, valor: Number.NaN, metodo: "TRACE", digest: "<script>", aparelho: "geladeira" });
    expect(e).toEqual({ tipo: "lentidao", rota: "/" });
  });

  it("corta textos longos", () => {
    const e = conferirEvento({ tipo: "erro_frontend", rota: "/", mensagem: "x".repeat(5000) });
    expect(e?.mensagem?.length).toBeLessThanOrEqual(200);
  });
});

describe("conferirLote", () => {
  it("aceita de 1 a 10 eventos e ignora os inválidos", () => {
    expect(conferirLote({ eventos: [{ tipo: "navegacao", rota: "/x" }, { tipo: "??" }] })).toHaveLength(1);
    expect(conferirLote({ eventos: [] })).toBeNull();
    expect(conferirLote({ eventos: Array.from({ length: 11 }, () => ({ tipo: "navegacao", rota: "/" })) })).toBeNull();
    expect(conferirLote([{ tipo: "navegacao" }])).toBeNull();
  });

  it("o navegador não pode inventar 'erro_servidor'", () => {
    expect(conferirLote({ eventos: [{ tipo: "erro_servidor", rota: "/" }] })).toBeNull();
  });
});

describe("aparelhoPelaLargura", () => {
  it("classifica pela largura da tela", () => {
    expect(aparelhoPelaLargura(390)).toBe("celular");
    expect(aparelhoPelaLargura(820)).toBe("tablet");
    expect(aparelhoPelaLargura(1440)).toBe("computador");
  });
});

describe("criarMonitor", () => {
  const preparar = (online = true) => {
    const enviados: unknown[] = [];
    const agendados: (() => void)[] = [];
    let conexao = online;
    const m = criarMonitor({
      enviar: (corpo) => enviados.push(JSON.parse(corpo)),
      agendar: (fn) => agendados.push(fn),
      contexto: () => ({ rota: "/armacoes", conexao: conexao ? "online" : "offline", largura: 390 }),
      versao: "abc1234",
      podeEnviar: () => conexao,
    });
    return { m, enviados, agendados, ficarOnline: () => (conexao = true) };
  };

  it("junta os relatos e envia depois de um instante, com contexto mínimo", () => {
    const { m, enviados, agendados } = preparar();
    m.relatar({ tipo: "erro_frontend", nome: "TypeError", mensagem: "x is undefined" });
    m.relatar({ tipo: "recurso_falhou", detalhe: "imagem", alvo: "/media/a.webp?v=1" });
    expect(enviados).toHaveLength(0);
    agendados.forEach((fn) => fn());
    expect(enviados).toEqual([
      {
        eventos: [
          { tipo: "erro_frontend", rota: "/armacoes", nome: "TypeError", mensagem: "x is undefined", conexao: "online", aparelho: "celular", versao: "abc1234" },
          { tipo: "recurso_falhou", rota: "/armacoes", detalhe: "imagem", alvo: "/media/a.webp", conexao: "online", aparelho: "celular", versao: "abc1234" },
        ],
      },
    ]);
  });

  it("não repete o mesmo relato e para em 20 por página", () => {
    const { m } = preparar();
    expect(m.relatar({ tipo: "erro_frontend", mensagem: "igual" })).toBe(true);
    expect(m.relatar({ tipo: "erro_frontend", mensagem: "igual" })).toBe(false);
    for (let i = 0; i < 50; i++) m.relatar({ tipo: "erro_frontend", mensagem: `erro ${i}` });
    expect(m.total()).toBe(MAX_POR_PAGINA);
  });

  it("sem internet, guarda e envia quando a conexão volta", () => {
    const { m, enviados, agendados, ficarOnline } = preparar(false);
    m.relatar({ tipo: "navegacao", detalhe: "offline" });
    agendados.forEach((fn) => fn());
    expect(enviados).toHaveLength(0);
    ficarOnline();
    m.descarregar();
    expect(enviados).toHaveLength(1);
  });

  it("falha ao enviar não lança erro", () => {
    const m = criarMonitor({
      enviar: () => {
        throw new Error("sem rede");
      },
      agendar: (fn) => fn(),
    });
    expect(() => m.relatar({ tipo: "erro_frontend", mensagem: "x" })).not.toThrow();
  });
});

describe("ajudantes do cliente", () => {
  it("lugar do erro só com caminho do próprio site", () => {
    expect(localDoErro("https://loja.com.br/_next/static/chunks/a.js?v=2", 1, 2, "https://loja.com.br")).toBe("/_next/static/chunks/a.js:1:2");
    expect(localDoErro("https://extensao.exemplo/inject.js", 1, 2, "https://loja.com.br")).toBe("externo");
    expect(localDoErro(undefined)).toBeUndefined();
  });

  it("descreve qualquer valor lançado, limpando dados pessoais", () => {
    expect(descreverErro(new TypeError("falhou para maria@exemplo.com"))).toEqual({ nome: "TypeError", mensagem: "falhou para [e-mail]" });
    expect(descreverErro("texto")).toEqual({ nome: "string", mensagem: "texto" });
    expect(descreverErro(null)).toEqual({ nome: "null" });
  });

  it("reconhece falha ao carregar parte do site (publicação nova)", () => {
    const e = new Error("Loading chunk 123 failed.");
    expect(ehFalhaDeCarregamento(e)).toBe(true);
    const c = new Error("x");
    c.name = "ChunkLoadError";
    expect(ehFalhaDeCarregamento(c)).toBe(true);
    expect(ehFalhaDeCarregamento(new TypeError("Failed to fetch dynamically imported module: /a.js"))).toBe(true);
    expect(ehFalhaDeCarregamento(new TypeError("x is undefined"))).toBe(false);
  });
});

describe("registrarFalha", () => {
  let linhas: string[] = [];
  let restaurar: () => void = () => {};
  beforeEach(() => {
    linhas = [];
    limparRepeticoes();
    restaurar = definirSaidaMonitoramento((l) => linhas.push(l));
  });
  afterEach(() => restaurar());

  it("grava uma linha JSON com evento 'monitoramento'", () => {
    registrarFalha({ tipo: "erro_frontend", rota: "/", mensagem: "x" }, 0);
    expect(JSON.parse(linhas[0])).toMatchObject({ evento: "monitoramento", tipo: "erro_frontend", rota: "/", mensagem: "x" });
  });

  it("o mesmo relato repetido vira uma linha por minuto, com a contagem", () => {
    const e = { tipo: "erro_frontend" as const, rota: "/", mensagem: "igual" };
    for (let i = 0; i < 5; i++) registrarFalha(e, 1000 + i);
    expect(linhas).toHaveLength(1);
    registrarFalha(e, 70_000);
    expect(linhas).toHaveLength(2);
    expect(JSON.parse(linhas[1]).repetidosNoMinutoAnterior).toBe(4);
  });
});

describe("POST /api/monitoramento", () => {
  let linhas: string[] = [];
  let restaurar: (() => void)[] = [];
  beforeEach(() => {
    linhas = [];
    limparRepeticoes();
    restaurar = [definirSaidaMonitoramento((l) => linhas.push(l)), definirSaida((l) => linhas.push(l))];
  });
  afterEach(() => restaurar.forEach((r) => r()));

  const pedir = (corpo: string, tipo = "application/json") =>
    POST(new Request("http://localhost/api/monitoramento", { method: "POST", body: corpo, headers: { "content-type": tipo } }));

  it("aceita um lote válido e responde 204", async () => {
    const r = await pedir(JSON.stringify({ eventos: [{ tipo: "navegacao", detalhe: "404", rota: "/nao-existe?email=a@b.com" }] }));
    expect(r.status).toBe(204);
    expect(JSON.parse(linhas[0])).toMatchObject({ evento: "monitoramento", tipo: "navegacao", rota: "/nao-existe" });
    expect(linhas[0]).not.toContain("a@b.com");
  });

  it("recusa tipo de conteúdo, JSON quebrado, lote vazio e corpo grande", async () => {
    expect((await pedir("{}", "text/html")).status).toBe(415);
    expect((await pedir("{quebrado")).status).toBe(400);
    expect((await pedir(JSON.stringify({ eventos: [] }))).status).toBe(400);
    expect((await pedir("x".repeat(17 * 1024))).status).toBe(413);
    // As recusas viram evento de segurança (entrada inválida), sem o conteúdo enviado.
    expect(linhas.every((l) => !l.includes("quebrado"))).toBe(true);
  });
});
