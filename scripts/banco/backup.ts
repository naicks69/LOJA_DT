/**
 * Backup do banco. Uso:
 *   npm run banco:backup                          (diário: é o que a rotina agendada roda)
 *   npm run banco:backup -- --motivo pre-migracao (antes de migração, atualização crítica ou
 *                                                  operação destrutiva; prefira banco:proteger)
 *
 * Saída 0 = backup gravado e conferido. Qualquer outra = falhou, e o alerta foi disparado.
 * Variáveis: veja scripts/banco/lib/config.ts e docs/PROTECAO-DE-DADOS-E-BACKUP.md.
 */
import { alertar, registrar } from "./lib/alerta.ts";
import { lerArgs, lerConfig, lerMotivo } from "./lib/config.ts";
import { criarDestino } from "./lib/destino.ts";
import { aplicarRetencao, ErroBanco, fazerBackup } from "./lib/operacoes.ts";
import { descrever } from "./lib/url.ts";

const { opcoes } = lerArgs(process.argv.slice(2));
const cfg = lerConfig();
const destino = criarDestino(cfg.destino);
const motivo = lerMotivo(typeof opcoes.motivo === "string" ? opcoes.motivo : undefined);

try {
  const m = await fazerBackup(cfg, destino, motivo);
  const apagados = await aplicarRetencao(destino);
  const linhas = m.estatisticas.tabelas.reduce((s, t) => s + t.linhas, 0);
  console.log(`Backup ${m.id} gravado em ${destino.descricao} (${m.classe}).`);
  console.log(
    `  ${m.estatisticas.tabelas.length} tabelas, ${linhas} linhas; arquivo de ${(m.arquivo.bytesCriptografado / 1024).toFixed(0)} KB criptografado; ${m.duracaoSegundos} s.`,
  );
  if (apagados.length) console.log(`  Retenção: ${apagados.length} backup(s) vencido(s) apagado(s).`);
  if (m.suspeitas.length) {
    const lista = m.suspeitas.map((s) => `${s.tabela}: ${s.antes} → ${s.agora ?? "tabela sumiu"}`).join("; ");
    await alertar(cfg, "operacao-suspeita", `Queda grande de dados desde o backup anterior (${lista}). O backup ${m.id} foi guardado; o anterior também continua guardado.`);
  }
  await registrar(cfg, destino, {
    operacao: "backup",
    motivo,
    banco: cfg.origemUrl ? descrever(cfg.origemUrl) : undefined,
    resultado: "sucesso",
    detalhes: { id: m.id, classe: m.classe, bytes: m.arquivo.bytesCriptografado, tabelas: m.estatisticas.tabelas.length, linhas, suspeitas: m.suspeitas.length, apagadosPelaRetencao: apagados },
  });
} catch (e) {
  const tipo = e instanceof ErroBanco && e.tipo !== "recusa" ? e.tipo : "falha-backup";
  await alertar(cfg, tipo, (e as Error).message);
  await registrar(cfg, destino, {
    operacao: "backup",
    motivo,
    banco: cfg.origemUrl ? descrever(cfg.origemUrl) : undefined,
    resultado: "falha",
    detalhes: { tipo, erro: (e as Error).message },
  });
  process.exitCode = 1;
}
