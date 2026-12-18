/**
 * Importa o catálogo da Tray para o site. SÓ LEITURA na Tray: usa a consulta pública (GET, sem chave).
 *
 *   npm run tray:importar                  → lê a Tray e grava src/data/catalog/products.json
 *   npm run tray:importar -- --conferir    → lê e mostra o resumo, sem gravar nada
 *
 * O que faz:
 * 1. GET /products?available=1 (50 por página): as peças ativas da loja.
 * 2. GET /products/:id de cada peça: a descrição, onde está a ficha técnica (material, formato, medidas, cor).
 * 3. Converte cada peça (src/lib/tray/publico.ts): categoria do site, fotos, ficha, disponibilidade.
 *    SEM PREÇO: a DT Log mostra preço só para a loja com login (decisão de 2026-12-18), e este arquivo é público.
 * 4. Confere tudo com o mesmo validador do site e grava, em ordem de marca e nome, com a data da importação.
 *
 * Calma com a Tray: no máximo ~3 consultas por segundo (o limite dela é 180 por minuto), com novas
 * tentativas em caso de falha de rede. Se a listagem falhar, nada é gravado.
 */
import { writeFile } from "node:fs/promises";
import { enderecosUnicos, pecaPublicaParaProduto, type TrayProdutoPublico } from "../src/lib/tray/publico.ts";
import { validateProducts } from "../src/lib/validate.ts";
import { categories } from "../src/data/categories.ts";
import type { Product } from "../src/types/catalog.ts";

const LOJA = (process.env.TRAY_API_ADDRESS?.trim() || "ecommerce.visaodetodos.com.br").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
const BASE = `https://${LOJA}/web_api`;
const SO_CONFERIR = process.argv.includes("--conferir");
const ESPERA_MS = 350;
const AGENTE = "DT-Log-importacao/1.0";

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get<T>(caminho: string): Promise<T> {
  let ultimo: unknown;
  for (let tentativa = 1; tentativa <= 5; tentativa++) {
    try {
      const r = await fetch(`${BASE}${caminho}`, { headers: { accept: "application/json", "user-agent": AGENTE }, signal: AbortSignal.timeout(60_000) });
      if (r.status === 429 || r.status >= 500) throw new Error(`HTTP ${r.status}`);
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status} em ${caminho}`), { definitivo: true });
      return (await r.json()) as T;
    } catch (e) {
      if ((e as { definitivo?: boolean }).definitivo) throw e;
      ultimo = e;
      await esperar(2_000 * tentativa);
    }
  }
  throw new Error(`A Tray não respondeu a ${caminho}: ${(ultimo as Error)?.message ?? ultimo}`);
}

interface Listagem {
  paging: { total: number | string };
  Products?: Array<{ Product: TrayProdutoPublico }>;
}

console.log(`Lendo a Tray em ${LOJA} (consulta pública, só leitura)...`);
const pecas: TrayProdutoPublico[] = [];
for (let pagina = 1; ; pagina++) {
  const l = await get<Listagem>(`/products?available=1&limit=50&page=${pagina}`);
  const itens = (l.Products ?? []).map((x) => x.Product);
  pecas.push(...itens);
  const total = Number(l.paging.total);
  process.stdout.write(`\r  peças lidas: ${pecas.length} de ${total}`);
  if (!itens.length || pecas.length >= total) break;
  await esperar(ESPERA_MS);
}
console.log();

const produtos: Product[] = [];
const foraDoSite = new Map<string, string[]>();
let semDetalhe = 0;
for (const [i, p] of pecas.entries()) {
  let detalhe: { description?: string } | undefined;
  try {
    detalhe = (await get<{ Product: { description?: string } }>(`/products/${encodeURIComponent(p.id)}`)).Product;
  } catch {
    semDetalhe++;
  }
  const r = pecaPublicaParaProduto(p, detalhe);
  if (r.ok) produtos.push(r.produto);
  else foraDoSite.set(r.motivo, [...(foraDoSite.get(r.motivo) ?? []), p.name ?? p.id]);
  process.stdout.write(`\r  fichas lidas: ${i + 1} de ${pecas.length}`);
  await esperar(ESPERA_MS);
}
console.log();

const ordem = new Map(categories.map((c, i) => [c.slug, i]));
const finais = enderecosUnicos(produtos).sort(
  (a, b) => (ordem.get(a.category) ?? 99) - (ordem.get(b.category) ?? 99) || a.name.localeCompare(b.name, "pt-BR", { numeric: true }),
);
const { products: validos, issues } = validateProducts(finais);

const porCategoria = new Map<string, number>();
for (const p of validos) porCategoria.set(p.category, (porCategoria.get(p.category) ?? 0) + 1);
console.log(`\nPeças no site: ${validos.length} (disponíveis: ${validos.filter((p) => p.availability === "disponivel").length})`);
for (const c of categories) if (porCategoria.get(c.slug)) console.log(`  ${c.name.padEnd(22)} ${porCategoria.get(c.slug)}`);
console.log(`Com ficha técnica: ${validos.filter((p) => p.specs?.length).length} · sem foto: ${validos.filter((p) => !p.images.length).length} · ficha não lida: ${semDetalhe}`);
for (const [motivo, nomes] of foraDoSite) console.log(`Fora do site (${nomes.length}) — ${motivo}: ${nomes.slice(0, 6).join(", ")}${nomes.length > 6 ? "…" : ""}`);
if (issues.length) {
  console.error(`\n${issues.length} peça(s) com problema de cadastro:`);
  for (const x of issues.slice(0, 20)) console.error(`  ${x.id ?? x.index}: ${x.problem}`);
}
if (validos.some((p) => p.price != null || p.variants.some((v) => v.price != null))) {
  console.error("ERRO: alguma peça saiu com preço. Nada foi gravado.");
  process.exit(1);
}

if (SO_CONFERIR) {
  console.log("\n--conferir: nada foi gravado.");
} else if (!validos.length) {
  console.error("\nNenhuma peça válida: o catálogo atual foi mantido.");
  process.exit(1);
} else {
  await writeFile("src/data/catalog/products.json", `${JSON.stringify(validos, null, 1)}\n`);
  await writeFile(
    "src/data/catalog/importacao.json",
    `${JSON.stringify({ fonte: "Tray (consulta pública)", loja: LOJA, em: new Date().toISOString().slice(0, 10), pecas: validos.length }, null, 2)}\n`,
  );
  console.log("\nGravado: src/data/catalog/products.json e src/data/catalog/importacao.json. Rode npm test antes de publicar.");
}
