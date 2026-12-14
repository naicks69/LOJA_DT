import { describe, expect, it } from "vitest";
import { corpoAlerta } from "./alerta.ts";
import { analisarSql } from "./analise.ts";
import { lerArgs, lerConfig, lerMotivo } from "./config.ts";
import { comparar, suspeitas, type Estatisticas } from "./estatisticas.ts";
import { carimbo, classeDo, lerCarimbo, vencidos, type ItemBackup } from "./retencao.ts";
import { conexao, descrever, mascarar, mesmoBanco } from "./url.ts";

const CHAVE = "age1ql3z7hjy54pw3hyww5ayyfg7zqgvc7w3j2elw8zmrj2kg5sfn9aqmcac8p";

describe("endereços de banco", () => {
  it("nunca mostra a senha", () => {
    const u = "postgresql://dt_backup:s3gr3d0@db.exemplo.com:5432/loja?sslmode=require";
    expect(descrever(u)).toBe("dt_backup@db.exemplo.com:5432/loja");
    expect(mascarar(`falhou em ${u}`)).not.toContain("s3gr3d0");
    const c = conexao(u);
    expect(c.senha).toBe("s3gr3d0");
    expect(c.url).not.toContain("s3gr3d0");
    expect(c.url).toContain("sslmode=require");
  });

  it("reconhece o mesmo banco escrito de jeitos diferentes", () => {
    expect(mesmoBanco("postgres://a:x@localhost/loja", "postgresql://b:y@127.0.0.1:5432/loja")).toBe(true);
    expect(mesmoBanco("postgres://a@DB.Exemplo.com/loja", "postgres://b@db.exemplo.com:5432/loja")).toBe(true);
    expect(mesmoBanco("postgres://a@db/loja", "postgres://a@db/loja_restaurado")).toBe(false);
    expect(mesmoBanco("postgres://a@db:5432/loja", "postgres://a@db:5433/loja")).toBe(false);
  });
});

describe("configuração", () => {
  it("exige chave pública válida e um destino", () => {
    expect(() => lerConfig({ BACKUP_DESTINO: "/tmp/x", BACKUP_AGE_RECIPIENTS: "nao-e-chave" })).toThrow(/age/);
    expect(() => lerConfig({ BACKUP_AGE_RECIPIENTS: CHAVE })).toThrow(/BACKUP_DESTINO/);
    const c = lerConfig({ BACKUP_DESTINO: "/tmp/x", BACKUP_AGE_RECIPIENTS: `${CHAVE}, ${CHAVE}`, DATABASE_URL: "postgres://a@h/b" });
    expect(c.destinatarios).toHaveLength(2);
    expect(c.origemUrl).toBe("postgres://a@h/b");
    expect(c.protegidas).toEqual(["postgres://a@h/b"]);
  });

  it("recusa armazenamento externo sem https", () => {
    const base = { BACKUP_AGE_RECIPIENTS: CHAVE, BACKUP_S3_BUCKET: "b", BACKUP_S3_ACCESS_KEY_ID: "k", BACKUP_S3_SECRET_ACCESS_KEY: "s" };
    expect(() => lerConfig({ ...base, BACKUP_S3_ENDPOINT: "http://s3.exemplo.com" })).toThrow(/https/);
    expect(lerConfig({ ...base, BACKUP_S3_ENDPOINT: "https://s3.exemplo.com/" }).destino).toMatchObject({ tipo: "s3", endpoint: "https://s3.exemplo.com" });
  });

  it("lê motivos e argumentos", () => {
    expect(lerMotivo(undefined)).toBe("diario");
    expect(() => lerMotivo("qualquer")).toThrow();
    expect(lerArgs(["--motivo", "pre-migracao", "--ensaio=postgres://x/y", "--", "psql", "-f", "a.sql"])).toEqual({
      opcoes: { motivo: "pre-migracao", ensaio: "postgres://x/y" },
      resto: ["psql", "-f", "a.sql"],
    });
  });
});

describe("retenção", () => {
  it("classifica pelo dia em Brasília", () => {
    // 01/12/2026 02:00 em Brasília = 05:00 UTC → mensal
    expect(classeDo("diario", new Date("2026-12-01T05:00:00Z"))).toBe("mensal");
    // 30/11/2026 23:30 em Brasília (já é 01/12 em UTC) → ainda é dia 30 → diário
    expect(classeDo("diario", new Date("2026-12-01T02:30:00Z"))).toBe("diario");
    // 13/12/2026 é domingo
    expect(classeDo("diario", new Date("2026-12-13T12:00:00Z"))).toBe("semanal");
    expect(classeDo("pre-migracao", new Date("2026-12-01T05:00:00Z"))).toBe("pre-operacao");
  });

  it("apaga só o que venceu e nunca o mais recente", () => {
    const agora = new Date("2026-12-14T06:00:00Z");
    const dias = (n: number) => new Date(agora.getTime() - n * 86_400_000);
    const itens: ItemBackup[] = [
      { id: "d1", classe: "diario", criadoEm: dias(1) },
      { id: "d9", classe: "diario", criadoEm: dias(9) },
      { id: "s30", classe: "semanal", criadoEm: dias(30) },
      { id: "s40", classe: "semanal", criadoEm: dias(40) },
      { id: "m300", classe: "mensal", criadoEm: dias(300) },
      { id: "m401", classe: "mensal", criadoEm: dias(401) },
      { id: "p89", classe: "pre-operacao", criadoEm: dias(89) },
      { id: "p91", classe: "pre-operacao", criadoEm: dias(91) },
    ];
    expect(vencidos(itens, agora).sort()).toEqual(["d9", "m401", "p91", "s40"]);
    expect(vencidos([{ id: "velho", classe: "diario", criadoEm: dias(500) }], agora)).toEqual([]);
  });

  it("carimbo de data vai e volta", () => {
    const d = new Date("2026-12-14T06:17:05Z");
    expect(carimbo(d)).toBe("20261214T061705Z");
    expect(lerCarimbo(carimbo(d))?.toISOString()).toBe(d.toISOString());
  });
});

const est = (linhas: Record<string, number>, checksum = "x"): Estatisticas => ({
  tabelas: Object.entries(linhas).map(([tabela, n]) => ({ tabela, linhas: n, checksum })),
  sequencias: [{ sequencia: "public.pedidos_id_seq", valor: "10" }],
  objetos: { tabelas: Object.keys(linhas).length, indices: 3 },
});

describe("validação e operações suspeitas", () => {
  it("restauração idêntica não tem diferenças", () => {
    expect(comparar(est({ "public.a": 5 }), est({ "public.a": 5 }))).toEqual([]);
  });

  it("acusa linha a menos, conteúdo diferente e tabela faltando", () => {
    const d = comparar(est({ "public.a": 5, "public.b": 2 }), est({ "public.a": 4 }, "y"));
    expect(d.map((x) => x.item)).toEqual(["linhas de public.a", "conteúdo de public.a", "tabela public.b", "quantidade de tabelas"]);
  });

  it("alerta queda grande e tabela sumida, ignora tabela pequena", () => {
    const s = suspeitas(est({ "public.pedidos": 1000, "public.logs": 500, "public.tmp": 10 }), est({ "public.pedidos": 700, "public.tmp": 0 }), 0.2);
    expect(s).toEqual([
      { tabela: "public.pedidos", antes: 1000, agora: 700 },
      { tabela: "public.logs", antes: 500, agora: null },
    ]);
    expect(suspeitas(est({ "public.pedidos": 1000 }), est({ "public.pedidos": 850 }), 0.2)).toEqual([]);
  });
});

describe("análise de migração", () => {
  it("acha comandos que apagam dados", () => {
    const sql = `-- comentário com DROP TABLE x
CREATE TABLE nova (id int);
ALTER TABLE clientes DROP COLUMN cpf;
DELETE FROM pedidos;
DELETE FROM pedidos WHERE id = 1;
UPDATE produtos SET preco = 0;
INSERT INTO t VALUES ('DROP TABLE y; TRUNCATE z');
TRUNCATE carrinho;
DROP TABLE antiga;
ALTER TABLE itens ALTER COLUMN qtd TYPE smallint;`;
    const a = analisarSql(sql);
    expect(a.map((x) => [x.linha, x.gravidade])).toEqual([
      [3, "perda-de-dados"],
      [4, "perda-de-dados"],
      [6, "perda-de-dados"],
      [8, "perda-de-dados"],
      [9, "perda-de-dados"],
      [10, "perda-de-dados"],
    ]);
  });

  it("separa avisos de compatibilidade e deixa passar o que é seguro", () => {
    const a = analisarSql(`ALTER TABLE clientes RENAME COLUMN nome TO nome_completo;
ALTER TABLE pedidos ADD COLUMN origem text NOT NULL;
ALTER TABLE pedidos ADD COLUMN canal text NOT NULL DEFAULT 'site';
ALTER TABLE pedidos ALTER COLUMN canal DROP DEFAULT;
ALTER TABLE pedidos ALTER COLUMN canal DROP NOT NULL;
CREATE INDEX CONCURRENTLY pedidos_data ON pedidos (criado_em);`);
    expect(a.map((x) => [x.linha, x.gravidade])).toEqual([
      [1, "compatibilidade"],
      [2, "compatibilidade"],
    ]);
  });
});

describe("alertas", () => {
  it("leva o tipo e esconde senhas", () => {
    const c = corpoAlerta("producao", "erro-conexao", "falhou em postgres://u:segredo@h/b", new Date("2026-12-14T06:00:00Z"));
    expect(c.text).toContain("Erro de conexão com o banco");
    expect(c.text).not.toContain("segredo");
    expect(c.content).toBe(c.text);
    expect(c.tipo).toBe("erro-conexao");
  });
});
