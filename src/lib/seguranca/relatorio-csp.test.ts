import { describe, expect, it } from "vitest";
import { extrairRelatos, semConsulta } from "./relatorio-csp";

describe("relatórios de violação da CSP", () => {
  it("lê o formato report-uri e tira o texto depois de ?", () => {
    const r = extrairRelatos({
      "csp-report": {
        "document-uri": "https://dt-log-f99u.onrender.com/checkout?email=ana@exemplo.com",
        "violated-directive": "script-src-elem",
        "effective-directive": "script-src-elem",
        "blocked-uri": "https://malicioso.example/x.js?t=1",
        "line-number": 10,
        disposition: "enforce",
      },
    });
    expect(r).toEqual([
      { diretiva: "script-src-elem", bloqueado: "https://malicioso.example/x.js", pagina: "https://dt-log-f99u.onrender.com/checkout", arquivo: "", linha: 10, disposicao: "enforce" },
    ]);
  });

  it("lê o formato da Reporting API, com no máximo 10 relatos", () => {
    const um = { type: "csp-violation", body: { documentURL: "https://a.example/", effectiveDirective: "img-src", blockedURL: "data", disposition: "report" } };
    expect(extrairRelatos(Array(50).fill(um))).toHaveLength(10);
    expect(extrairRelatos([um])[0]).toMatchObject({ diretiva: "img-src", disposicao: "report" });
  });

  it("ignora o que não é relatório", () => {
    expect(extrairRelatos({ qualquer: 1 })).toEqual([]);
    expect(extrairRelatos([{ type: "deprecation", body: {} }])).toEqual([]);
    expect(extrairRelatos("texto")).toEqual([]);
    expect(extrairRelatos({ "csp-report": { "blocked-uri": "x" } })).toEqual([]); // sem diretiva
  });

  it("endereços: só origem e caminho; esquemas especiais só pelo nome", () => {
    expect(semConsulta("https://x.example/a/b?c=d#e")).toBe("https://x.example/a/b");
    expect(semConsulta("data:image/png;base64,AAAA")).toBe("data:");
    expect(semConsulta("inline")).toBe("inline");
    expect(semConsulta("<script>alert(1)</script>")).toBe("scriptalert1/script");
  });
});
