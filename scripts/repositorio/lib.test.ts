import { describe, expect, it } from "vitest";
import { ambienteGit, compararReferencias, origemSemCredencial, subdestino, textoReferencias } from "./lib.ts";

describe("cópia do repositório", () => {
  it("guarda as cópias na subpasta repositorio/ do destino", () => {
    expect(subdestino({ tipo: "local", pasta: "/copias" })).toEqual({ tipo: "local", pasta: "/copias/repositorio" });
    const s3 = { tipo: "s3", endpoint: "https://s3", bucket: "b", regiao: "r", chave: "k", segredo: "s", estilo: "caminho", prefixo: "" } as const;
    expect(subdestino(s3)).toMatchObject({ prefixo: "repositorio" });
    expect(subdestino({ ...s3, prefixo: "dt" })).toMatchObject({ prefixo: "dt/repositorio" });
  });

  it("passa o token por variável de configuração, nunca na URL ou nos argumentos", () => {
    const env = ambienteGit({ GIT_TOKEN: "tk-segredo", PATH: "/bin" });
    expect(env.GIT_TOKEN).toBeUndefined();
    expect(env.GIT_CONFIG_COUNT).toBe("1");
    expect(env.GIT_CONFIG_KEY_0).toBe("http.https://github.com/.extraheader");
    expect(env.GIT_CONFIG_VALUE_0).toBe(`AUTHORIZATION: basic ${Buffer.from("x-access-token:tk-segredo").toString("base64")}`);
    expect(env.GIT_TERMINAL_PROMPT).toBe("0");
    expect(ambienteGit({ PATH: "/bin" }).GIT_CONFIG_COUNT).toBeUndefined();
  });

  it("tira usuário e senha da origem", () => {
    expect(origemSemCredencial("https://x-access-token:abc@github.com/o/r.git")).toBe("https://github.com/o/r.git");
    expect(origemSemCredencial("/caminho/local")).toBe("/caminho/local");
  });

  it("compara referências e aponta faltas, sobras e commits diferentes", () => {
    const a = [
      { nome: "refs/heads/main", commit: "a".repeat(40) },
      { nome: "refs/tags/v1", commit: "b".repeat(40) },
    ];
    expect(compararReferencias(a, [...a])).toEqual([]);
    const dif = compararReferencias(a, [
      { nome: "refs/heads/main", commit: "c".repeat(40) },
      { nome: "refs/heads/outro", commit: "d".repeat(40) },
    ]);
    expect(dif).toHaveLength(3);
    expect(dif.join(" ")).toMatch(/não veio na cópia/);
    expect(dif.join(" ")).toMatch(/sobrando na cópia/);
    expect(textoReferencias(a)).toBe(`${"a".repeat(40)} refs/heads/main\n${"b".repeat(40)} refs/tags/v1\n`);
  });
});
