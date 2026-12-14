/**
 * Procura comandos que apagam dados ou quebram compatibilidade num arquivo de migração SQL.
 *   npm run banco:analisar -- migracoes/0007.sql
 * Saída 0 = nada de risco; 1 = há comando que apaga dados; 2 = só avisos de compatibilidade.
 */
import { readFile } from "node:fs/promises";
import { analisarSql } from "./lib/analise.ts";

const arquivos = process.argv.slice(2);
if (!arquivos.length) {
  console.error("Uso: npm run banco:analisar -- arquivo.sql [outro.sql…]");
  process.exit(2);
}
let pior = 0;
for (const arq of arquivos) {
  const achados = analisarSql(await readFile(arq, "utf8"));
  if (!achados.length) console.log(`${arq}: nenhum comando de risco.`);
  for (const a of achados) {
    console.log(`${arq}:${a.linha}  ${a.gravidade.toUpperCase()}  ${a.comando}  (${a.explicacao})`);
    pior = Math.max(pior, a.gravidade === "perda-de-dados" ? 2 : 1);
  }
}
process.exitCode = pior === 2 ? 1 : pior === 1 ? 2 : 0;
