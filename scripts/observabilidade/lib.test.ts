import { describe, expect, it } from "vitest";
import {
  alertaExterno,
  avaliarApi,
  avaliarBackup,
  avaliarBanco,
  avaliarDisponibilidade,
  avaliarMidias,
  avaliarPaginas,
  bancoVistoPeloSite,
  corpoDaIssue,
  juntar,
  planejarIssues,
  resumoMarkdown,
  textoDoAvisoExterno,
  type ExecucaoWorkflow,
} from "./lib.ts";

const T0 = Date.UTC(2026, 11, 15, 15, 0, 0);
const H = 3_600_000;
const ok = (caminho: string, ms = 200, tipo?: string) => ({ caminho, status: 200, ms, ...(tipo ? { tipo } : {}) });

describe("disponibilidade", () => {
  it("no ar quando o sinal de vida responde 200 em alguma tentativa", () => {
    expect(avaliarDisponibilidade([{ api: { caminho: "/api/saude", status: 0, ms: 90000, erro: "tempo esgotado" } }, { api: ok("/api/saude") }])).toEqual({ disponivel: true, alerta: null });
  });

  it("páginas abrindo com a API falhando é falha de API, não site fora do ar", () => {
    const r = avaliarDisponibilidade([{ api: { caminho: "/api/saude", status: 404, ms: 100 }, pagina: ok("/") }]);
    expect(r.disponivel).toBe(true);
    expect(r.alerta?.id).toBe("falha-de-api");
  });

  it("nada respondeu em nenhuma tentativa: site indisponível", () => {
    const falha = { api: { caminho: "/api/saude", status: 0, ms: 30000, erro: "sem conexão" }, pagina: { caminho: "/", status: 502, ms: 100 } };
    const r = avaliarDisponibilidade([falha, falha, falha]);
    expect(r.disponivel).toBe(false);
    expect(r.alerta).toMatchObject({ id: "site-indisponivel", severidade: "critico" });
    expect(r.alerta?.detalhe).toContain("3 tentativa(s)");
    expect(r.alerta?.detalhe).toContain("página inicial status 502");
  });
});

describe("páginas, mídias e API", () => {
  it("página com erro ou sem resposta vira erros no servidor", () => {
    expect(avaliarPaginas([ok("/"), { caminho: "/armacoes", status: 500, ms: 50 }]).map((a) => a.id)).toEqual(["erros-no-servidor"]);
    expect(avaliarPaginas([ok("/"), { caminho: "/sacola", status: 404, ms: 50 }])[0].detalhe).toContain("/sacola (404)");
  });

  it("lentidão só com 2 ou mais páginas acima do limite", () => {
    expect(avaliarPaginas([ok("/", 5000), ok("/a", 300)])).toEqual([]);
    const l = avaliarPaginas([ok("/", 5000), ok("/a", 4500)]);
    expect(l.map((a) => a.id)).toEqual(["lentidao-anormal"]);
    expect(avaliarPaginas([ok("/", 1200), ok("/a", 1300)], { paginaLentaMs: 1000, paginasLentas: 2, backupHoras: 30, bancoFracao: 0.8 })).toHaveLength(1);
  });

  it("mídia: precisa de 200/206 e tipo imagem ou vídeo", () => {
    expect(avaliarMidias([ok("/a.webp", 10, "image/webp"), { ...ok("/b.mp4", 10, "video/mp4"), status: 206 }])).toBeNull();
    const a = avaliarMidias([ok("/a.webp", 10, "image/webp"), { caminho: "/sumiu.jpg", status: 404, ms: 5, tipo: "text/html" }, ok("/html-no-lugar.jpg", 5, "text/html")]);
    expect(a?.id).toBe("midia-falhando");
    expect(a?.detalhe).toContain("2 de 3");
  });

  it("API: 200 sem o JSON esperado é falha", () => {
    expect(avaliarApi({ status: "ok" }, 200)).toBeNull();
    expect(avaliarApi("<html>", 200)?.id).toBe("falha-de-api");
    expect(avaliarApi(null, 503)).toBeNull();
  });
});

describe("backup", () => {
  const exec = (horasAtras: number, conclusion: string, event = "schedule"): ExecucaoWorkflow => ({
    status: "completed",
    conclusion,
    event,
    created_at: new Date(T0 - horasAtras * H).toISOString(),
    updated_at: new Date(T0 - horasAtras * H + 60_000).toISOString(),
  });

  it("sucesso recente: tudo bem", () => {
    expect(avaliarBackup("active", [exec(5, "success"), exec(29, "success")], T0).alerta).toBeNull();
  });

  it("última execução falhou: falha de backup (crítico)", () => {
    const s = avaliarBackup("active", [exec(2, "failure"), exec(26, "success")], T0);
    expect(s.alerta).toMatchObject({ id: "falha-de-backup", severidade: "critico" });
  });

  it("cancelada não conta como falha nem como sucesso", () => {
    expect(avaliarBackup("active", [exec(1, "cancelled"), exec(10, "success")], T0).alerta).toBeNull();
  });

  it("sem sucesso há mais de 30 h, sem nenhuma execução, ou rotina desligada: backup atrasado", () => {
    expect(avaliarBackup("active", [exec(31, "success")], T0).alerta?.id).toBe("backup-atrasado");
    expect(avaliarBackup("active", [], T0).alerta?.id).toBe("backup-atrasado");
    expect(avaliarBackup("disabled_inactivity", [exec(1, "success")], T0).alerta?.detalhe).toContain("desligada");
  });
});

describe("banco de dados", () => {
  it("não configurado: sem alerta", () => {
    expect(avaliarBanco(null, 1024)).toBeNull();
  });

  it("sem resposta: indisponível; perto do limite de conexões ou de espaço: no limite", () => {
    expect(avaliarBanco({ ok: false, ms: 10000, erro: "timeout" }, 1024)?.id).toBe("banco-indisponivel");
    expect(avaliarBanco({ ok: true, ms: 20, conexoes: 10, maxConexoes: 100, tamanhoMb: 100 }, 1024)).toBeNull();
    expect(avaliarBanco({ ok: true, ms: 20, conexoes: 80, maxConexoes: 100, tamanhoMb: 100 }, 1024)?.id).toBe("banco-no-limite");
    expect(avaliarBanco({ ok: true, ms: 20, conexoes: 1, maxConexoes: 100, tamanhoMb: 900 }, 1024)?.detalhe).toContain("900 MB de 1024 MB");
  });
});

describe("Issues", () => {
  const a = alertaExterno("site-indisponivel", "x");
  const b = alertaExterno("falha-de-backup", "y");
  const issue = (n: number, id: string, horasAtras = 0, extra: string[] = []) => ({ number: n, updated_at: new Date(T0 - horasAtras * H).toISOString(), labels: [{ name: "alerta-monitoramento" }, { name: `alerta:${id}` }, ...extra.map((name) => ({ name }))] });

  it("abre o que é novo, lembra só depois de 3 h e fecha o resolvido", () => {
    const p = planejarIssues([a, b], [issue(7, "falha-de-backup", 1), issue(8, "lentidao-anormal", 5)], T0);
    expect(p.abrir.map((x) => x.id)).toEqual(["site-indisponivel"]);
    expect(p.comentar).toEqual([]);
    expect(p.fechar).toEqual([{ issue: 8, id: "lentidao-anormal" }]);
    expect(planejarIssues([b], [issue(7, "falha-de-backup", 4)], T0).comentar.map((c) => c.issue)).toEqual([7]);
  });

  it("não fecha o que não pôde ser conferido nesta rodada", () => {
    const p = planejarIssues([], [issue(9, "erros-no-servidor", 1, ["origem:servidor"])], T0, 3, (_id, et) => et.includes("origem:servidor"));
    expect(p.fechar).toEqual([]);
  });

  it("corpo da Issue (repositório público): só texto técnico e o caminho do procedimento", () => {
    const c = corpoDaIssue(alertaExterno("falha-de-api", "5 falhas de API em 15 min."), T0, "https://github.com/o/r/actions/runs/1");
    expect(c).toContain("**Falha de API** (crítico)");
    expect(c).toContain("`falha-de-api`");
    expect(c).toContain("fecha sozinha");
  });

  it("aviso no canal e resumo", () => {
    expect(textoDoAvisoExterno(a, "ativo")).toMatch(/^\[DT Log · rotina\] ALERTA CRÍTICO — Site indisponível: x/);
    expect(textoDoAvisoExterno({ titulo: "Falha no backup" }, "resolvido")).toBe("[DT Log · rotina] Resolvido — Falha no backup.");
    const md = resumoMarkdown({ quando: T0, site: "https://x", primeira: { caminho: "/api/saude", status: 200, ms: 45000 }, paginas: [ok("/")], midias: [], alertas: [a], backup: "ok", banco: "não configurado", painel: "lidos" });
    expect(md).toContain("**1 alerta(s) ativo(s)**");
    expect(md).toContain("o site estava dormindo");
    expect(md).toContain("| / | 200 | 200 ms |");
  });

  it("juntar não repete o mesmo alerta", () => {
    expect(juntar([a, null], [alertaExterno("site-indisponivel", "outro", "servidor"), b]).map((x) => [x.id, x.detalhe])).toEqual([
      ["site-indisponivel", "x"],
      ["falha-de-backup", "y"],
    ]);
  });
});

describe("alvos da rotina", () => {
  it("toda mídia conferida existe no site (troca de nome de arquivo precisa atualizar alvos.json)", async () => {
    const { readFileSync, existsSync } = await import("node:fs");
    const { join } = await import("node:path");
    const raiz = join(import.meta.dirname, "..", "..");
    const alvos = JSON.parse(readFileSync(join(import.meta.dirname, "alvos.json"), "utf8")) as { midias: string[] };
    const faltando = alvos.midias.filter((m) => !existsSync(join(raiz, "public", m)) && !existsSync(join(raiz, "src", "app", m)));
    expect(faltando).toEqual([]);
  });
});

describe("bancoVistoPeloSite", () => {
  const corpo = (banco: unknown) => JSON.stringify({ status: "ok", banco });

  it("resume o banco conferido pelo site, com provedor, região e tabelas", () => {
    expect(bancoVistoPeloSite(corpo({ estado: "ok", provedor: "neon", regiao: "sa-east-1", ms: 179.4, tabelas: "prontas" }))).toBe(
      "o site conferiu o banco em 179 ms (neon, sa-east-1); tabelas da conta: prontas",
    );
  });

  it("conta a falha só com o motivo em uma palavra", () => {
    expect(bancoVistoPeloSite(corpo({ estado: "falha", motivo: "tempo_esgotado", provedor: "neon" }))).toBe(
      "o site NÃO conseguiu falar com o banco (tempo_esgotado) (neon)",
    );
  });

  it("distingue banco não configurado e conferência em andamento", () => {
    expect(bancoVistoPeloSite(corpo({ estado: "nao_configurado" }))).toMatch(/não configurado/);
    expect(bancoVistoPeloSite(corpo({ estado: "verificando" }))).toMatch(/conferindo/);
  });

  it("não repassa textos estranhos vindos da resposta", () => {
    const r = bancoVistoPeloSite(corpo({ estado: "falha", motivo: "postgres://u:senha@host/db", provedor: "<b>x</b>" }));
    expect(r).toBe("o site NÃO conseguiu falar com o banco (motivo desconhecido)");
  });

  it("devolve null sem corpo, com JSON inválido ou sem o campo banco", () => {
    expect(bancoVistoPeloSite(undefined)).toBeNull();
    expect(bancoVistoPeloSite("<html>")).toBeNull();
    expect(bancoVistoPeloSite(JSON.stringify({ status: "ok" }))).toBeNull();
    expect(bancoVistoPeloSite(corpo({ estado: "outro" }))).toBeNull();
  });
});
