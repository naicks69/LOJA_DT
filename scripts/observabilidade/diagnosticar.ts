/**
 * Relatório de diagnóstico a partir dos logs do site.
 *
 *   npm run saude:diagnosticar -- logs.txt [--desde 2026-12-15T10:00] [--saida relatorio.md]
 *   (sem arquivo, lê da entrada padrão: cole os logs e termine com Ctrl+D)
 *
 * De onde tirar os logs: Render → serviço → Logs → filtre por "evento" e copie (ou baixe) o período.
 * As linhas podem vir com data e hora na frente: o roteiro acha o JSON dentro de cada uma.
 * Só lê; não manda nada para lugar nenhum. Procedimento completo: docs/OBSERVABILIDADE.md, "Diagnóstico".
 */
import { readFileSync, writeFileSync } from "node:fs";
import { lerLinha, relatorio, type Linha } from "./diagnostico.ts";

const args = process.argv.slice(2);
const opcao = (nome: string) => {
  const i = args.indexOf(nome);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const desde = opcao("--desde");
const saida = opcao("--saida");
const site = opcao("--site") ?? process.env.SITE_URL ?? "https://dt-log-f99u.onrender.com";

const texto = args.length ? args.map((a) => readFileSync(a, "utf8")).join("\n") : readFileSync(0, "utf8");
const linhas: Linha[] = [];
for (const t of texto.split(/\r?\n/)) {
  const l = lerLinha(t);
  if (l && (!desde || (l.em ?? "") >= desde)) linhas.push(l);
}

const md = relatorio(linhas, { site });
if (saida) {
  writeFileSync(saida, md);
  console.log(`Relatório gravado em ${saida} (${linhas.length} linhas de log lidas).`);
} else process.stdout.write(md);
