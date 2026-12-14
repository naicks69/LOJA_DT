/**
 * Restauração num banco SEPARADO e vazio, com validação no fim. Uso:
 *   npm run banco:restaurar -- --para postgresql://…/banco_novo            (o mais recente)
 *   npm run banco:restaurar -- --id <id> --para postgresql://…/banco_novo
 *
 * Nunca restaura por cima do banco de origem (DATABASE_URL / BACKUP_DATABASE_URL): recusa.
 * Também recusa banco que não esteja vazio. A restauração é uma transação só: se falhar,
 * o banco novo fica como estava (vazio).
 *
 * Validação: cada tabela com o mesmo número de linhas e o mesmo checksum de conteúdo do
 * manifesto, as sequências no mesmo valor e a mesma quantidade de índices, restrições,
 * visões, funções, gatilhos e tipos. Saída 0 = idêntico ao momento do backup.
 */
import { alertar, registrar } from "./lib/alerta.ts";
import { lerArgs, lerConfig } from "./lib/config.ts";
import { criarDestino } from "./lib/destino.ts";
import { ErroBanco, restaurar } from "./lib/operacoes.ts";
import { descrever } from "./lib/url.ts";

const { opcoes } = lerArgs(process.argv.slice(2));
const cfg = lerConfig();
const destino = criarDestino(cfg.destino);
const id = typeof opcoes.id === "string" ? opcoes.id : null;
const para = typeof opcoes.para === "string" ? opcoes.para : null;

if (!para) {
  console.error("Informe o banco novo e vazio: --para postgresql://usuario:senha@host:porta/banco_novo");
  process.exit(2);
}

try {
  const r = await restaurar(cfg, destino, id, para);
  const t = r.manifesto.estatisticas.tabelas;
  console.log(`Backup ${r.manifesto.id} restaurado em ${descrever(para)} em ${r.segundos} s.`);
  if (r.diferencas.length) {
    for (const d of r.diferencas) console.error(`  DIFERENTE  ${d.item}: esperado ${d.esperado}, encontrado ${d.encontrado}`);
    throw new ErroBanco("falha-restauracao", `A validação encontrou ${r.diferencas.length} diferença(s) em ${descrever(para)}.`);
  }
  for (const x of t) console.log(`  OK  ${x.tabela}: ${x.linhas} linhas, conteúdo idêntico`);
  console.log(`  OK  ${r.manifesto.estatisticas.sequencias.length} sequências; objetos: ${JSON.stringify(r.manifesto.estatisticas.objetos)}`);
  console.log("Validação: banco restaurado idêntico ao momento do backup.");
  await registrar(cfg, destino, {
    operacao: "restauracao",
    banco: descrever(para),
    resultado: "sucesso",
    detalhes: { id: r.manifesto.id, segundos: r.segundos, tabelas: t.length },
  });
} catch (e) {
  const recusa = e instanceof ErroBanco && e.tipo === "recusa";
  if (recusa) console.error(`RECUSADO: ${(e as Error).message}`);
  else await alertar(cfg, e instanceof ErroBanco ? (e.tipo as Exclude<typeof e.tipo, "recusa">) : "falha-restauracao", (e as Error).message);
  await registrar(cfg, destino, {
    operacao: recusa ? "recusa" : "restauracao",
    banco: descrever(para),
    resultado: recusa ? "recusado" : "falha",
    detalhes: { id, erro: (e as Error).message },
  });
  process.exitCode = recusa ? 3 : 1;
}
