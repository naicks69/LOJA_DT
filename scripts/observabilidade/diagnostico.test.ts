import { describe, expect, it } from "vitest";
import { agrupar, lerLinha, relatorio, type Linha } from "./diagnostico.ts";

const linha = (o: Partial<Linha>) => JSON.stringify({ evento: "monitoramento", nivel: "erro", servico: "site", ...o });

describe("diagnóstico pelos logs", () => {
  it("acha o JSON mesmo com data na frente e ignora o resto", () => {
    expect(lerLinha(`2026-12-15T12:00:01.123Z ${linha({ tipo: "erro_frontend" })}`)?.tipo).toBe("erro_frontend");
    expect(lerLinha("==> Build successful")).toBeNull();
    expect(lerLinha('{"sem":"evento"}')).toBeNull();
    expect(lerLinha("{quebrado")).toBeNull();
  });

  it("agrupa iguais, soma as repetições e ordena por gravidade", () => {
    const ls = [
      linha({ tipo: "recurso_falhou", detalhe: "imagem", nivel: "aviso", rota: "/", alvo: "/media/x.webp", em: "2026-12-15T12:00:00Z" }),
      linha({ tipo: "erro_frontend", rota: "/sacola", local: "app.js:1:2", mensagem: "x is undefined", em: "2026-12-15T12:00:00Z", versao: "aaa1111", aparelho: "celular" }),
      linha({ tipo: "erro_frontend", rota: "/sacola", local: "app.js:1:2", mensagem: "x is undefined", em: "2026-12-15T14:05:00Z", versao: "bbb2222", aparelho: "celular", repetidosNoMinutoAnterior: 4 }),
    ].map((t) => lerLinha(t)!);
    const g = agrupar(ls);
    expect(g.map((x) => [x.tipo, x.total])).toEqual([
      ["erro_frontend", 6],
      ["recurso_falhou", 1],
    ]);
    expect(g[0].horas.size).toBe(2);
    expect(g[0].aparelhos.get("celular")).toBe(6);
  });

  it("o relatório responde as seis perguntas para cada problema", () => {
    const ls = [
      linha({ tipo: "erro_servidor", detalhe: "route", rota: "/api/saude/simular", digest: "123456", metodo: "POST", em: "2026-12-15T12:00:00Z" }),
      linha({ tipo: "erro_servidor", detalhe: "route", rota: "/api/saude/simular", digest: "123456", metodo: "POST", em: "2026-12-15T12:01:00Z" }),
      JSON.stringify({ evento: "alerta", nivel: "critico", tipo: "erros-no-servidor", situacao: "ativo", titulo: "Erros no servidor", em: "2026-12-15T12:02:00Z" }),
      JSON.stringify({ evento: "alerta", nivel: "info", tipo: "erros-no-servidor", situacao: "resolvido", titulo: "Erros no servidor", duracaoMin: 15, em: "2026-12-15T12:17:00Z" }),
      JSON.stringify({ evento: "servidor", nivel: "info", tipo: "inicio", versaoServidor: "abc1234", em: "2026-12-15T11:59:00Z" }),
      JSON.stringify({ evento: "seguranca", nivel: "aviso", tipo: "painel_acesso_negado", caminho: "/admin/saude", politica: "painel", em: "2026-12-15T12:03:00Z" }),
    ].map((t) => lerLinha(t)!);
    const md = relatorio(ls, { site: "https://exemplo.invalid" });
    for (const p of ["**Onde ocorreu:**", "**Operação afetada:**", "**É recorrente?**", "**Impacto para o usuário:**", "**Como reproduzir:**", "**Como corrigir:**"]) expect(md).toContain(p);
    expect(md).toContain("Erro no servidor ao responder uma API");
    expect(md).toContain("`123456`");
    expect(md).toContain("COMEÇOU: **Erros no servidor**");
    expect(md).toContain("durou 15 min");
    expect(md).toContain("1 início(s)");
    expect(md).toContain("Senha errada no painel técnico");
  });
});
