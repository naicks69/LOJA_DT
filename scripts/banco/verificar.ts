/**
 * Verificação de integridade de um backup, sem tocar em nenhum banco. Uso:
 *   npm run banco:verificar                 (o mais recente)
 *   npm run banco:verificar -- --id <id>
 *
 * Confere: o arquivo existe; o sha256 do arquivo criptografado bate com o manifesto; ele
 * descriptografa com a chave privada (BACKUP_AGE_IDENTITY); o conteúdo bate com o sha256
 * original; e o pg_restore lê o catálogo e acha os dados de cada tabela.
 */
import { alertar, registrar } from "./lib/alerta.ts";
import { lerArgs, lerConfig } from "./lib/config.ts";
import { criarDestino } from "./lib/destino.ts";
import { ErroBanco, verificar } from "./lib/operacoes.ts";

const { opcoes } = lerArgs(process.argv.slice(2));
const cfg = lerConfig();
const destino = criarDestino(cfg.destino);
const id = typeof opcoes.id === "string" ? opcoes.id : null;

try {
  const m = await verificar(cfg, destino, id);
  console.log(`Backup ${m.id}: íntegro. Criado em ${m.criadoEm}; ${m.estatisticas.tabelas.length} tabelas; ${m.arquivo.entradasCatalogo} itens no catálogo.`);
  await registrar(cfg, destino, { operacao: "verificacao", resultado: "sucesso", detalhes: { id: m.id } });
} catch (e) {
  const tipo = e instanceof ErroBanco && e.tipo !== "recusa" ? e.tipo : "falha-verificacao";
  await alertar(cfg, tipo, (e as Error).message);
  await registrar(cfg, destino, { operacao: "verificacao", resultado: "falha", detalhes: { id, erro: (e as Error).message } });
  process.exitCode = 1;
}
