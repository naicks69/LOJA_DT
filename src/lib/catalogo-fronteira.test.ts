import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";

/**
 * Fronteira do catálogo: nenhum código que roda no navegador pode chegar (direta ou indiretamente) aos
 * dados dos produtos (src/lib/catalog.ts, products.json) nem à integração com a Tray (chaves, só servidor).
 * Sem esta regra, o catálogo real iria inteiro no JavaScript de todas as páginas (o cabeçalho tem a busca).
 */

const RAIZ = join(__dirname, "..");
const PROIBIDOS = [join(RAIZ, "lib/catalog.ts"), join(RAIZ, "data/catalog/products.json")];
const PASTA_PROIBIDA = join(RAIZ, "lib/tray") + "/";

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((n) => {
    const c = join(pasta, n);
    return statSync(c).isDirectory() ? arquivos(c) : /\.(ts|tsx)$/.test(n) && !/\.test\.ts$/.test(n) ? [c] : [];
  });
}

function resolver(de: string, alvo: string): string | null {
  let base: string;
  if (alvo.startsWith("@/")) base = join(RAIZ, alvo.slice(2));
  else if (alvo.startsWith(".")) base = join(dirname(de), alvo);
  else return null; // pacote (next, react, motion...)
  for (const c of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

/** Importações que viram código no navegador (as "import type" somem na compilação). */
function importacoes(arquivo: string): string[] {
  const fonte = readFileSync(arquivo, "utf8");
  const lista: string[] = [];
  for (const m of fonte.matchAll(/^\s*(import|export)\s+(type\s+)?[^;]*?from\s+["']([^"']+)["']/gms)) if (!m[2]) lista.push(m[3]);
  for (const m of fonte.matchAll(/^\s*import\s+["']([^"']+)["']/gm)) lista.push(m[1]);
  for (const m of fonte.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)) lista.push(m[1]);
  return lista;
}

function caminhoAteProibido(inicio: string): string[] | null {
  const vistos = new Set<string>();
  const fila: Array<{ arq: string; trilha: string[] }> = [{ arq: inicio, trilha: [inicio] }];
  while (fila.length) {
    const { arq, trilha } = fila.shift()!;
    if (PROIBIDOS.includes(arq) || arq.startsWith(PASTA_PROIBIDA)) return trilha;
    if (vistos.has(arq) || arq.endsWith(".json")) continue;
    vistos.add(arq);
    for (const imp of importacoes(arq)) {
      const r = resolver(arq, imp);
      if (r) fila.push({ arq: r, trilha: [...trilha, r] });
    }
  }
  return null;
}

const doNavegador = arquivos(RAIZ).filter((a) => /^\s*["']use client["']/.test(readFileSync(a, "utf8")));

describe("fronteira do catálogo", () => {
  it("existem componentes do navegador para conferir", () => {
    expect(doNavegador.length).toBeGreaterThan(20);
  });

  it("nenhum componente do navegador chega aos dados do catálogo nem à Tray", () => {
    const violacoes = doNavegador
      .map((a) => caminhoAteProibido(a))
      .filter((t): t is string[] => !!t)
      .map((t) => t.map((x) => relative(RAIZ, x)).join(" → "));
    expect(violacoes).toEqual([]);
  });

  it("products.json só é lido por src/lib/catalog.ts", () => {
    const leitores = arquivos(RAIZ).filter((a) => /from\s+["'][^"']*catalog\/products\.json["']/.test(readFileSync(a, "utf8")));
    expect(leitores.map((a) => relative(RAIZ, a))).toEqual(["lib/catalog.ts"]);
  });
});
