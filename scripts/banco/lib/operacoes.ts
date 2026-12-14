/**
 * As operações do kit: fazer backup, verificar um backup e restaurar num banco separado.
 *
 * Regras que valem para todas:
 * - O backup sempre sai criptografado (age, chave pública). Quem faz backup não consegue ler
 *   backups antigos: a chave privada fica com os responsáveis, fora do servidor.
 * - O banco de origem só é LIDO. A restauração recusa qualquer banco que seja o de origem ou
 *   que não esteja vazio.
 * - Arquivos sem criptografia só existem numa pasta temporária privada (permissão 700) e são
 *   apagados no fim, com sucesso ou com erro.
 */
import { randomBytes } from "node:crypto";
import { chmod, mkdtemp, rm, stat, statfs } from "node:fs/promises";
import { join } from "node:path";
import { TIPOS_ALERTA, type TipoAlerta } from "./alerta.ts";
import type { ConfigBackup, Motivo } from "./config.ts";
import { chaveBackup, chaveUltimo, sha256Arquivo, type Destino } from "./destino.ts";
import { coletar, comparar, suspeitas, type Diferenca, type Estatisticas, type Suspeita } from "./estatisticas.ts";
import { ambientePg, binario, executar, SessaoPsql, versaoFerramenta } from "./executar.ts";
import { CLASSES, carimbo, classeDo, lerCarimbo, vencidos, type Classe } from "./retencao.ts";
import { descrever, mascarar, mesmoBanco } from "./url.ts";

export interface Manifesto {
  formato: 1;
  id: string;
  nome: string;
  motivo: Motivo;
  classe: Classe;
  criadoEm: string;
  duracaoSegundos: number;
  banco: { descricao: string; versaoServidor: string; tamanhoBytes: number };
  ferramentas: { pgDump: number; age: string };
  arquivo: {
    chave: string;
    bytesDump: number;
    sha256Dump: string;
    bytesCriptografado: number;
    sha256Criptografado: string;
    entradasCatalogo: number;
  };
  destinatarios: string[];
  estatisticas: Estatisticas;
  suspeitas: Suspeita[];
}

/** Erro com o tipo de alerta que ele deve disparar. */
export class ErroBanco extends Error {
  readonly tipo: TipoAlerta | "recusa";
  constructor(tipo: TipoAlerta | "recusa", mensagem: string) {
    super(mascarar(mensagem));
    this.tipo = tipo;
  }
}

const MB = 1048576;

async function pastaPrivada(cfg: ConfigBackup, prefixo: string): Promise<string> {
  const p = await mkdtemp(join(cfg.pastaTemp, prefixo));
  await chmod(p, 0o700);
  return p;
}

async function livreMb(pasta: string): Promise<number> {
  const s = await statfs(pasta);
  return (s.bavail * s.bsize) / MB;
}

async function ferramentas(cfg: ConfigBackup) {
  const pgDump = await versaoFerramenta(binario(cfg.pgBin, "pg_dump"));
  const pgRestore = await versaoFerramenta(binario(cfg.pgBin, "pg_restore"));
  const psql = await versaoFerramenta(binario(cfg.pgBin, "psql"));
  const age = await executar("age", ["--version"]);
  const faltam = [!pgDump && "pg_dump", !pgRestore && "pg_restore", !psql && "psql", age.codigo !== 0 && "age"].filter(Boolean);
  if (faltam.length) throw new ErroBanco("falha-backup", `Ferramentas não encontradas: ${faltam.join(", ")}.`);
  return { pgDump: pgDump!, age: age.saida.trim() };
}

/** Lista o catálogo do arquivo e confere que cada tabela com linhas tem os dados lá dentro. */
async function conferirArquivo(cfg: ConfigBackup, dump: string, est: Estatisticas, tipo: TipoAlerta): Promise<number> {
  const r = await executar(binario(cfg.pgBin, "pg_restore"), ["--list", dump]);
  if (r.codigo !== 0) throw new ErroBanco(tipo, `O arquivo de backup não pôde ser lido pelo pg_restore: ${r.erro.trim()}`);
  const linhas = r.saida.split("\n").filter((l) => l.trim() && !l.startsWith(";"));
  const dados = new Set(
    linhas
      .map((l) => / TABLE DATA (\S+) (\S+) /.exec(l))
      .filter((m): m is RegExpExecArray => !!m)
      .map((m) => `${m[1]}.${m[2]}`),
  );
  const semDados = est.tabelas
    .filter((t) => t.linhas > 0)
    .map((t) => t.tabela.replace(/"/g, ""))
    .filter((t) => !dados.has(t));
  if (semDados.length) throw new ErroBanco(tipo, `O arquivo de backup não tem os dados de: ${semDados.join(", ")}.`);
  return linhas.length;
}

export async function fazerBackup(cfg: ConfigBackup, destino: Destino, motivo: Motivo, agora = new Date()): Promise<Manifesto> {
  if (!cfg.origemUrl) throw new ErroBanco("falha-backup", "Defina BACKUP_DATABASE_URL (ou DATABASE_URL) com o banco de origem.");
  if (!cfg.destinatarios.length)
    throw new ErroBanco("falha-backup", "Defina BACKUP_AGE_RECIPIENTS: o backup nunca é gravado sem criptografia.");
  const inicio = Date.now();
  const ver = await ferramentas(cfg);
  // Sufixo aleatório: dois backups no mesmo segundo nunca têm o mesmo id.
  const id = `${cfg.nome}-${carimbo(agora)}-${motivo}-${randomBytes(2).toString("hex")}`;
  const classe = classeDo(motivo, agora);
  const tmp = await pastaPrivada(cfg, "dt-backup-");
  let sessao: SessaoPsql | null = null;
  try {
    sessao = new SessaoPsql(cfg.pgBin, cfg.origemUrl);
    let info: string[];
    try {
      [info] = await sessao.consulta(
        "SELECT current_setting('server_version_num'), current_setting('server_version'), pg_database_size(current_database())",
      );
    } catch (e) {
      throw new ErroBanco("erro-conexao", `Não consegui conectar em ${descrever(cfg.origemUrl)}: ${(e as Error).message.trim()}`);
    }
    const versaoServidor = Number(info[0]);
    const tamanhoBytes = Number(info[2]);
    if (ver.pgDump < Math.floor(versaoServidor / 10000)) {
      throw new ErroBanco("falha-backup", `pg_dump ${ver.pgDump} é mais antigo que o servidor (${info[1]}). Atualize o cliente do PostgreSQL.`);
    }

    const precisaMb = Math.max(cfg.minLivreMb, (tamanhoBytes * 2) / MB);
    const livreTmp = await livreMb(tmp);
    if (livreTmp < precisaMb) {
      throw new ErroBanco("espaco-insuficiente", `Pasta temporária com ${livreTmp.toFixed(0)} MB livres; o backup precisa de ${precisaMb.toFixed(0)} MB.`);
    }
    const livreDestino = await destino.livreMb();
    if (livreDestino !== null && livreDestino < precisaMb) {
      throw new ErroBanco("espaco-insuficiente", `Destino (${destino.descricao}) com ${livreDestino.toFixed(0)} MB livres; precisa de ${precisaMb.toFixed(0)} MB.`);
    }

    // Uma transação só de leitura "congela" o instante; o pg_dump copia exatamente esse instante.
    await sessao.consulta("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const [[snapshot]] = await sessao.consulta("SELECT pg_export_snapshot()");
    const dump = join(tmp, `${id}.dump`);
    const { url, env } = ambientePg(cfg.origemUrl);
    const r = await executar(
      binario(cfg.pgBin, "pg_dump"),
      ["--format=custom", "--compress=6", `--snapshot=${snapshot}`, "--file", dump, "--dbname", url],
      { env },
    );
    if (r.codigo !== 0) throw new ErroBanco("falha-backup", `pg_dump falhou: ${r.erro.trim()}`);
    const estatisticas = await coletar(sessao);
    await sessao.consulta("COMMIT");
    await sessao.encerrar();
    sessao = null;

    const entradasCatalogo = await conferirArquivo(cfg, dump, estatisticas, "falha-backup");
    const sha256Dump = await sha256Arquivo(dump);
    const bytesDump = (await stat(dump)).size;

    const cripto = `${dump}.age`;
    const a = await executar("age", [...cfg.destinatarios.flatMap((d) => ["-r", d]), "-o", cripto, dump]);
    if (a.codigo !== 0) throw new ErroBanco("falha-backup", `Criptografia falhou: ${a.erro.trim()}`);
    await rm(dump, { force: true });
    const sha256Criptografado = await sha256Arquivo(cripto);
    const bytesCriptografado = (await stat(cripto)).size;

    const anteriorTxt = await destino.lerTexto(chaveUltimo(cfg.nome));
    const anterior = anteriorTxt ? (JSON.parse(anteriorTxt) as Manifesto) : null;
    const listaSuspeitas = anterior ? suspeitas(anterior.estatisticas, estatisticas, cfg.quedaSuspeita) : [];

    const chave = chaveBackup(classe, id, ".dump.age");
    const manifesto: Manifesto = {
      formato: 1,
      id,
      nome: cfg.nome,
      motivo,
      classe,
      criadoEm: agora.toISOString(),
      duracaoSegundos: Math.round((Date.now() - inicio) / 1000),
      banco: { descricao: descrever(cfg.origemUrl), versaoServidor: info[1], tamanhoBytes },
      ferramentas: ver,
      arquivo: { chave, bytesDump, sha256Dump, bytesCriptografado, sha256Criptografado, entradasCatalogo },
      destinatarios: cfg.destinatarios,
      estatisticas,
      suspeitas: listaSuspeitas,
    };
    const json = JSON.stringify(manifesto, null, 2);
    // Backup nunca sobrescreve backup.
    if (await destino.lerTexto(chaveBackup(classe, id, ".manifesto.json"))) {
      throw new ErroBanco("falha-backup", `Já existe um backup com o id ${id}. Nada foi sobrescrito.`);
    }
    await destino.enviar(chave, cripto, sha256Criptografado);
    await destino.enviarTexto(chaveBackup(classe, id, ".manifesto.json"), json);
    await destino.enviarTexto(chaveUltimo(cfg.nome), json);
    return manifesto;
  } finally {
    if (sessao) await sessao.encerrar().catch(() => undefined);
    await rm(tmp, { recursive: true, force: true });
  }
}

/** Retenção numa pasta local. Devolve os ids apagados. */
export async function aplicarRetencao(destino: Destino, agora = new Date()): Promise<string[]> {
  const itens = await destino.listar();
  if (!itens) return [];
  const datados = itens
    .map((i) => ({ ...i, criadoEm: lerCarimbo(/-(\d{8}T\d{6}Z)-/.exec(i.id)?.[1] ?? "") }))
    .filter((i): i is { id: string; classe: Classe; criadoEm: Date } => i.criadoEm !== null);
  const sair = vencidos(datados, agora);
  for (const id of sair) await destino.apagarBackup(datados.find((i) => i.id === id)!.classe, id);
  return sair;
}

/** Acha o manifesto de um backup (por id) ou o mais recente. */
export async function lerManifesto(cfg: ConfigBackup, destino: Destino, id: string | null): Promise<Manifesto> {
  if (!id) {
    const t = await destino.lerTexto(chaveUltimo(cfg.nome));
    if (!t) throw new ErroBanco("falha-verificacao", `Nenhum backup de "${cfg.nome}" encontrado em ${destino.descricao}.`);
    return JSON.parse(t) as Manifesto;
  }
  if (!/^[a-z0-9-]+-\d{8}T\d{6}Z-[a-z0-9-]+$/.test(id)) throw new ErroBanco("recusa", `Id de backup inválido: ${id}`);
  for (const classe of CLASSES) {
    const t = await destino.lerTexto(chaveBackup(classe, id, ".manifesto.json"));
    if (t) return JSON.parse(t) as Manifesto;
  }
  throw new ErroBanco("falha-verificacao", `Backup ${id} não encontrado em ${destino.descricao}.`);
}

/**
 * Baixa, confere e descriptografa um backup. Devolve o caminho do arquivo pronto para o
 * pg_restore, dentro de `tmp` (quem chamou apaga `tmp`).
 */
export async function abrirBackup(cfg: ConfigBackup, destino: Destino, m: Manifesto, tmp: string): Promise<string> {
  if (!cfg.identidade) throw new ErroBanco("falha-verificacao", "Defina BACKUP_AGE_IDENTITY com o arquivo da chave privada.");
  const cripto = join(tmp, `${m.id}.dump.age`);
  if (!(await destino.baixar(m.arquivo.chave, cripto))) throw new ErroBanco("falha-verificacao", `Arquivo ${m.arquivo.chave} não encontrado.`);
  if ((await sha256Arquivo(cripto)) !== m.arquivo.sha256Criptografado) {
    throw new ErroBanco("falha-verificacao", `O arquivo ${m.arquivo.chave} está diferente do que foi gravado (sha256 não confere): corrompido ou alterado.`);
  }
  const dump = join(tmp, `${m.id}.dump`);
  const d = await executar("age", ["-d", "-i", cfg.identidade, "-o", dump, cripto]);
  if (d.codigo !== 0) throw new ErroBanco("falha-verificacao", `Não consegui descriptografar ${m.id}: ${d.erro.trim()}`);
  await rm(cripto, { force: true });
  if ((await sha256Arquivo(dump)) !== m.arquivo.sha256Dump) {
    throw new ErroBanco("falha-verificacao", `O conteúdo descriptografado de ${m.id} não confere com o manifesto.`);
  }
  await conferirArquivo(cfg, dump, m.estatisticas, "falha-verificacao");
  return dump;
}

export async function verificar(cfg: ConfigBackup, destino: Destino, id: string | null): Promise<Manifesto> {
  const m = await lerManifesto(cfg, destino, id);
  const tmp = await pastaPrivada(cfg, "dt-verificar-");
  try {
    await abrirBackup(cfg, destino, m, tmp);
    return m;
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

/** Trava: recusa o banco de origem/produção e qualquer banco que não esteja vazio. */
export async function conferirAlvo(cfg: ConfigBackup, alvoUrl: string): Promise<void> {
  for (const p of cfg.protegidas) {
    if (mesmoBanco(alvoUrl, p)) {
      throw new ErroBanco(
        "recusa",
        `O destino ${descrever(alvoUrl)} é o banco de origem. A restauração só é feita num banco NOVO e vazio; depois de validar, o site passa a apontar para ele.`,
      );
    }
  }
  const s = new SessaoPsql(cfg.pgBin, alvoUrl);
  try {
    const [[n]] = await s
      .consulta(
        `SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE c.relkind IN ('r','p','v','m','S') AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg\\_toast%'`,
      )
      .catch((e: Error) => {
        throw new ErroBanco("erro-conexao", `Não consegui conectar no destino ${descrever(alvoUrl)}: ${e.message.trim()}`);
      });
    if (Number(n) > 0) throw new ErroBanco("recusa", `O banco ${descrever(alvoUrl)} não está vazio (${n} objetos). Crie um banco novo para restaurar.`);
  } finally {
    await s.encerrar();
  }
}

export interface ResultadoRestauracao {
  manifesto: Manifesto;
  diferencas: Diferenca[];
  segundos: number;
}

export async function restaurar(cfg: ConfigBackup, destino: Destino, id: string | null, alvoUrl: string): Promise<ResultadoRestauracao> {
  const inicio = Date.now();
  await conferirAlvo(cfg, alvoUrl);
  const m = await lerManifesto(cfg, destino, id);
  const tmp = await pastaPrivada(cfg, "dt-restaurar-");
  try {
    const dump = await abrirBackup(cfg, destino, m, tmp);
    const { url, env } = ambientePg(alvoUrl);
    const r = await executar(
      binario(cfg.pgBin, "pg_restore"),
      ["--no-owner", "--no-privileges", "--exit-on-error", "--single-transaction", "--dbname", url, dump],
      { env },
    );
    if (r.codigo !== 0) throw new ErroBanco("falha-restauracao", `pg_restore falhou (nada ficou pela metade: é uma transação só): ${r.erro.trim()}`);
    const s = new SessaoPsql(cfg.pgBin, alvoUrl);
    try {
      const encontrado = await coletar(s);
      return { manifesto: m, diferencas: comparar(m.estatisticas, encontrado), segundos: Math.round((Date.now() - inicio) / 1000) };
    } finally {
      await s.encerrar();
    }
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

export function rotuloAlerta(tipo: TipoAlerta | "recusa"): string {
  return tipo === "recusa" ? "Operação recusada" : TIPOS_ALERTA[tipo];
}
