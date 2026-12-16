/**
 * Lista as informações que a DT Log ainda precisa fornecer: dados da empresa e condições comerciais
 * (campos `valor: null` em src/data/empresa.ts) e textos oficiais de conteúdo (src/data/conteudo.ts),
 * agrupados e com o motivo de cada um. Uso: `npm run pendencias` (ou `npm run pendencias -- --md`).
 */
import { GRUPOS, pendencias, type Grupo } from "../src/data/empresa.ts";
import { GRUPOS_CONTEUDO, pendenciasDeConteudo, type GrupoConteudo } from "../src/data/conteudo.ts";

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
// Textos oficiais de conteúdo (página Sobre, Materiais, marcas, perguntas frequentes, editorial)
const conteudo = pendenciasDeConteudo();
const porGrupoConteudo = new Map<GrupoConteudo, typeof conteudo>();
for (const p of conteudo) porGrupoConteudo.set(p.bloco.grupo, [...(porGrupoConteudo.get(p.bloco.grupo) ?? []), p]);
out.push(md ? `**${conteudo.length} textos oficiais de conteúdo pendentes**\n` : `${conteudo.length} textos oficiais de conteúdo pendentes\n`);
for (const [grupo, itens] of porGrupoConteudo) {
  out.push(md ? `### ${GRUPOS_CONTEUDO[grupo]}\n` : `■ ${GRUPOS_CONTEUDO[grupo]}`);
  for (const { id, bloco } of itens) {
    out.push(md ? `- [ ] **${bloco.rotulo}** — ${bloco.motivo} Entra em \`${bloco.pagina}\`. (\`${id}\`)` : `  - ${bloco.rotulo}\n      ${bloco.motivo} Entra em ${bloco.pagina}. [${id}]`);
  }
  out.push("");
}
console.log(out.join("\n"));
