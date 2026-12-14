/**
 * Diagnóstico da conexão com a Tray. SÓ LEITURA: não altera nada na loja.
 *
 * Uso, com as variáveis TRAY_API_ADDRESS, TRAY_CONSUMER_KEY, TRAY_CONSUMER_SECRET e TRAY_CODE:
 *   npm run tray:diagnostico
 *
 * Faz o login, lê todas as peças, as marcas e a árvore de categorias, e mostra um resumo:
 * quantas peças, quantas com foto, com estoque, escondidas, com variações, como são as
 * referências (sequenciais) e quais marcas aparecem. Guarda as respostas em .tray-cache/
 * (fora do git), sem o preço de custo, para conferir o encaixe nas categorias do site
 * antes de ligar o catálogo. São cerca de 1 consulta a cada 50 peças, mais 2.
 *
 * As chaves de acesso ficam em .tray-cache/chaves.json (só o dono lê), para as próximas
 * execuções renovarem a chave em vez de gastar o code de novo (a Tray diz que ele é de uso único).
 */
import { mkdir, writeFile } from "node:fs/promises";
import { missingTrayVars, readTrayConfig } from "../src/lib/tray/config.ts";
import { TrayAuth } from "../src/lib/tray/auth.ts";
import { TrayClient } from "../src/lib/tray/client.ts";
import { fileTokenStore } from "../src/lib/tray/token-file.ts";
import type { TrayBrand, TrayProduct } from "../src/lib/tray/types.ts";

const cfg = readTrayConfig();
if (!cfg) {
  console.error(`Integração com a Tray desligada. Faltam as variáveis: ${missingTrayVars().join(", ")}.`);
  process.exit(1);
}

const auth = new TrayAuth(cfg, fetch, Date.now, fileTokenStore(".tray-cache/chaves.json"));
const client = new TrayClient(cfg, { auth });
console.log(`Loja Tray: ${new URL(cfg.apiAddress).host}`);

const products = await client.getAll<TrayProduct>("/products", "Products", "Product");
const brands = await client.getAll<TrayBrand>("/products/brands", "Brands", "Brand");
const tree = await client.get<unknown>("/categories/tree");

// O preço de custo não sai da Tray nem para o disco.
const clean = products.map(({ cost_price: _c, dollar_cost_price: _d, ...rest }) => rest);
await mkdir(".tray-cache", { recursive: true });
await writeFile(".tray-cache/produtos.json", JSON.stringify(clean, null, 2));
await writeFile(".tray-cache/marcas.json", JSON.stringify(brands, null, 2));
await writeFile(".tray-cache/categorias.json", JSON.stringify(tree, null, 2));

const count = (f: (p: TrayProduct) => unknown) => products.filter(f).length;
const num = (s?: string) => Number(String(s ?? "").replace(",", ".")) || 0;
const refs = products.map((p) => (p.reference ?? "").trim()).filter(Boolean);
const repeated = refs.length - new Set(refs).size;
const lengths = new Map<number, number>();
for (const r of refs) lengths.set(r.length, (lengths.get(r.length) ?? 0) + 1);
const byBrand = new Map<string, number>();
for (const p of products) {
  const b = p.brand?.trim() || "(sem marca)";
  byBrand.set(b, (byBrand.get(b) ?? 0) + 1);
}

console.log(`
Peças na Tray: ${products.length}
  aparecem na loja ........ ${count((p) => p.available_in_store !== "0")}
  com estoque (> 0) ....... ${count((p) => num(p.stock) > 0)}
  marcadas disponíveis .... ${count((p) => p.available !== "0")}
  com foto ................ ${count((p) => p.ProductImage?.length)}
  com variações ........... ${count((p) => p.has_variation === "1")}
  sem preço ............... ${count((p) => num(p.price) <= 0)}
  sem referência .......... ${products.length - refs.length}
  referências repetidas ... ${repeated}
  referências só números .. ${refs.filter((r) => /^\d+$/.test(r)).length}
  tamanho das referências . ${[...lengths].sort((a, b) => b[1] - a[1]).map(([l, n]) => `${l} dígitos: ${n}`).join(", ") || "-"}

Marcas cadastradas na Tray: ${brands.length}
Peças por marca (campo "marca" de cada peça):
${[...byBrand].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([b, n]) => `  ${String(n).padStart(5)}  ${b}`).join("\n")}

Exemplos:
${products.slice(0, 5).map((p) => `  ${p.name} | ref ${p.reference || "-"} | preço ${p.price || "-"} | estoque ${p.stock || "-"} | ${p.ProductImage?.length ?? 0} foto(s)`).join("\n")}

Consultas feitas: ${client.requests} (limite da Tray: 180 por minuto, 10 mil por dia).
Respostas salvas em .tray-cache/ (sem preço de custo).`);
