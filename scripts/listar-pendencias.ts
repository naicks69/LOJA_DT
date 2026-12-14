/**
 * Lista as informações que a DT Log ainda precisa fornecer (campos `valor: null` em src/data/empresa.ts),
 * agrupadas e com o motivo de cada uma. Uso: `npm run pendencias` (ou `npm run pendencias -- --md`).
 */
import { GRUPOS, pendencias, type Grupo } from "../src/data/empresa.ts";

const md = process.argv.includes("--md");
const lista = pendencias();
const porGrupo = new Map<Grupo, typeof lista>();
for (const p of lista) porGrupo.set(p.campo.grupo, [...(porGrupo.get(p.campo.grupo) ?? []), p]);

const out: string[] = [];
out.push(md ? `**${lista.length} informações pendentes**\n` : `${lista.length} informações pendentes\n`);
for (const [grupo, itens] of porGrupo) {
  out.push(md ? `### ${GRUPOS[grupo]}\n` : `■ ${GRUPOS[grupo]}`);
  for (const { id, campo } of itens) {
    out.push(md ? `- [ ] **${campo.rotulo}** — ${campo.motivo} (\`${id}\`)` : `  - ${campo.rotulo}\n      ${campo.motivo} [${id}]`);
  }
  out.push("");
}
console.log(out.join("\n"));
