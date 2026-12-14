/**
 * Trava para operações de risco: faz o backup ANTES e só então roda o comando. Uso:
 *
 *   npm run banco:proteger -- --motivo pre-migracao -- npx prisma migrate deploy
 *   npm run banco:proteger -- --motivo pre-migracao --analisar migracoes/0007.sql \
 *        --ensaio postgresql://…/ensaio_vazio -- psql -v ON_ERROR_STOP=1 -f migracoes/0007.sql
 *   CONFIRMAR_BANCO=nome_do_banco npm run banco:proteger -- --motivo pre-operacao-destrutiva -- <comando>
 *
 * Passo a passo:
 *   1. --analisar: lê o SQL; comando que apaga dados só passa com motivo pre-operacao-destrutiva.
 *   2. pre-operacao-destrutiva exige CONFIRMAR_BANCO com o nome exato do banco.
 *   3. Faz o backup (criptografado, conferido). Se o backup falhar, o comando NÃO roda.
 *   4. --ensaio: restaura esse backup num banco vazio separado, valida e roda o comando lá
 *      primeiro (com DATABASE_URL apontando para o ensaio). Se falhar no ensaio, a produção
 *      não é tocada.
 *   5. Roda o comando de verdade. O comando recebe o ambiente atual (DATABASE_URL de produção).
 *   6. Tudo vai para o registro de operações; falha dispara o alerta "falha-migracao" com o id
 *      do backup para voltar atrás.
 */
import { readFile } from "node:fs/promises";
import { alertar, registrar } from "./lib/alerta.ts";
import { analisarSql } from "./lib/analise.ts";
import { lerArgs, lerConfig, lerMotivo } from "./lib/config.ts";
import { criarDestino } from "./lib/destino.ts";
import { executar } from "./lib/executar.ts";
import { ErroBanco, fazerBackup, restaurar } from "./lib/operacoes.ts";
import { descrever, lerUrl, mascarar } from "./lib/url.ts";

const { opcoes, resto: comando } = lerArgs(process.argv.slice(2));
const cfg = lerConfig();
const destino = criarDestino(cfg.destino);
const motivo = lerMotivo(typeof opcoes.motivo === "string" ? opcoes.motivo : "pre-migracao");
const ensaio = typeof opcoes.ensaio === "string" ? opcoes.ensaio : null;
const arquivoSql = typeof opcoes.analisar === "string" ? opcoes.analisar : null;
const prod = process.env.DATABASE_URL ?? cfg.origemUrl;
const textoComando = mascarar(comando.join(" "));

async function recusar(msg: string): Promise<never> {
  console.error(`RECUSADO: ${msg}`);
  await registrar(cfg, destino, { operacao: "recusa", motivo, resultado: "recusado", detalhes: { comando: textoComando, erro: msg } });
  process.exit(3);
}

if (!comando.length) await recusar("Informe o comando depois de --, por exemplo: -- npx prisma migrate deploy");
if (motivo === "diario" || motivo === "manual") await recusar("Use --motivo pre-migracao, pre-atualizacao ou pre-operacao-destrutiva.");
if (!prod) await recusar("Defina DATABASE_URL (banco onde o comando vai rodar).");

if (arquivoSql) {
  const achados = analisarSql(await readFile(arquivoSql, "utf8"));
  for (const a of achados) console.log(`  ${a.gravidade.toUpperCase()}  linha ${a.linha}: ${a.comando} (${a.explicacao})`);
  const perigosos = achados.filter((a) => a.gravidade === "perda-de-dados");
  if (perigosos.length && motivo !== "pre-operacao-destrutiva") {
    await recusar(`${arquivoSql} tem ${perigosos.length} comando(s) que apagam dados. Revise; se for intencional, use --motivo pre-operacao-destrutiva com CONFIRMAR_BANCO.`);
  }
  if (!achados.length) console.log(`Análise de ${arquivoSql}: nenhum comando de risco encontrado.`);
}

if (motivo === "pre-operacao-destrutiva") {
  const banco = lerUrl(prod!).banco;
  if (process.env.CONFIRMAR_BANCO !== banco) {
    await recusar(`Operação destrutiva: confirme com CONFIRMAR_BANCO=${banco} (o nome exato do banco).`);
  }
}

let backupId: string;
try {
  const m = await fazerBackup(cfg, destino, motivo);
  backupId = m.id;
  console.log(`Backup de segurança ${m.id} gravado e conferido.`);
  await registrar(cfg, destino, { operacao: "backup", motivo, banco: descrever(cfg.origemUrl!), resultado: "sucesso", detalhes: { id: m.id } });
} catch (e) {
  const tipo = e instanceof ErroBanco && e.tipo !== "recusa" ? e.tipo : "falha-backup";
  await alertar(cfg, tipo, `${(e as Error).message} O comando NÃO foi executado: ${textoComando}`);
  await registrar(cfg, destino, { operacao: "backup", motivo, resultado: "falha", detalhes: { erro: (e as Error).message, comando: textoComando } });
  process.exit(1);
}

if (ensaio) {
  console.log(`Ensaio: restaurando ${backupId} em ${descrever(ensaio)}…`);
  try {
    const r = await restaurar(cfg, destino, backupId, ensaio);
    if (r.diferencas.length) throw new ErroBanco("falha-restauracao", `A cópia de ensaio ficou diferente do backup (${r.diferencas.length} diferença(s)).`);
  } catch (e) {
    await alertar(cfg, "falha-migracao", `Não consegui preparar o ensaio: ${(e as Error).message} Produção não foi tocada.`);
    await registrar(cfg, destino, { operacao: "comando-protegido", motivo, resultado: "falha", detalhes: { etapa: "ensaio", backup: backupId, erro: (e as Error).message } });
    process.exit(1);
  }
  const r = await executar(comando[0], comando.slice(1), { herdar: true, env: { ...process.env, DATABASE_URL: ensaio } });
  await registrar(cfg, destino, {
    operacao: "comando-protegido",
    motivo,
    banco: descrever(ensaio),
    resultado: r.codigo === 0 ? "sucesso" : "falha",
    detalhes: { etapa: "ensaio", backup: backupId, comando: textoComando, codigo: r.codigo },
  });
  if (r.codigo !== 0) {
    await alertar(cfg, "falha-migracao", `O comando falhou no ensaio (código ${r.codigo}): ${textoComando}. Produção não foi tocada.`);
    process.exit(r.codigo);
  }
  console.log("Ensaio concluído sem erro. Rodando em produção…");
}

const r = await executar(comando[0], comando.slice(1), { herdar: true });
await registrar(cfg, destino, {
  operacao: "comando-protegido",
  motivo,
  banco: descrever(prod!),
  resultado: r.codigo === 0 ? "sucesso" : "falha",
  detalhes: { etapa: "producao", backup: backupId, comando: textoComando, codigo: r.codigo },
});
if (r.codigo !== 0) {
  await alertar(
    cfg,
    "falha-migracao",
    `O comando falhou em ${descrever(prod!)} (código ${r.codigo}): ${textoComando}. Para voltar ao estado de antes: restaure o backup ${backupId} num banco novo (npm run banco:restaurar -- --id ${backupId} --para <banco novo>) e aponte o site para ele.`,
  );
  process.exit(r.codigo);
}
console.log(`Concluído. Backup de antes da operação: ${backupId}.`);
