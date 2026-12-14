/**
 * Restaura uma cópia do repositório numa pasta NOVA (nunca por cima de nada). Uso:
 *   npm run repositorio:restaurar -- --para /caminho/pasta-nova            (cópia mais recente)
 *   npm run repositorio:restaurar -- --para /caminho/pasta-nova --id <id>  (uma cópia específica)
 *
 * Baixa, confere o sha256, descriptografa (BACKUP_AGE_IDENTITY, se a cópia for criptografada),
 * roda "git bundle verify", clona, roda "git fsck --full" e compara todas as referências com o
 * manifesto. O resultado é um repositório espelho (bare) completo na pasta indicada.
 * Também serve de teste: restaurar numa pasta temporária e apagar depois.
 *
 * Este comando NÃO envia nada para o GitHub. Republicar é um passo manual, descrito em
 * docs/PROTECAO-DE-DADOS-E-BACKUP.md.
 * Saída 0 = restaurado e conferido. 1 = falhou (alerta enviado). 3 = recusado (nada feito).
 */
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { alertar, registrar } from "../banco/lib/alerta.ts";
import { lerArgs, lerConfig } from "../banco/lib/config.ts";
import { chaveBackup, chaveUltimo, criarDestino, sha256Arquivo } from "../banco/lib/destino.ts";
import { executar } from "../banco/lib/executar.ts";
import { CLASSES } from "../banco/lib/retencao.ts";
import { ID_VALIDO, NOME, compararReferencias, configRepositorio, git, referencias, subdestino, type ManifestoRepositorio } from "./lib.ts";

class Recusa extends Error {}

const { opcoes } = lerArgs(process.argv.slice(2));
const cfg = configRepositorio(lerConfig());
const destino = criarDestino(subdestino(cfg.destino));
const id = typeof opcoes.id === "string" ? opcoes.id : null;
const para = typeof opcoes.para === "string" ? resolve(opcoes.para) : null;

async function manifesto(): Promise<ManifestoRepositorio> {
  if (!id) {
    const t = await destino.lerTexto(chaveUltimo(NOME));
    if (!t) throw new Error(`Nenhuma cópia do repositório encontrada em ${destino.descricao}.`);
    return JSON.parse(t) as ManifestoRepositorio;
  }
  if (!ID_VALIDO.test(id)) throw new Recusa(`Id de cópia inválido: ${id}`);
  for (const classe of CLASSES) {
    const t = await destino.lerTexto(chaveBackup(classe, id, ".manifesto.json"));
    if (t) return JSON.parse(t) as ManifestoRepositorio;
  }
  throw new Error(`Cópia ${id} não encontrada em ${destino.descricao}.`);
}

const tmp = await mkdtemp(join(cfg.pastaTemp, "dt-repositorio-restaurar-"));
let m: ManifestoRepositorio | null = null;
try {
  if (!para) throw new Recusa("Diga onde restaurar com --para <pasta nova>. A pasta não pode existir ou precisa estar vazia.");
  const conteudo = await readdir(para).catch((e: NodeJS.ErrnoException) => (e.code === "ENOENT" ? [] : Promise.reject(e)));
  if (conteudo.length) throw new Recusa(`A pasta ${para} não está vazia. A restauração só grava numa pasta nova; nada foi feito.`);

  m = await manifesto();
  const baixado = join(tmp, "copia");
  if (!(await destino.baixar(m.arquivo.chave, baixado)))
    throw new Error(`O arquivo ${m.arquivo.chave} da cópia ${m.id} não está no destino.`);
  if ((await sha256Arquivo(baixado)) !== m.arquivo.sha256) {
    throw new Error(`O arquivo da cópia ${m.id} não confere com o manifesto (sha256): está corrompido ou foi alterado.`);
  }
  let bundle = baixado;
  if (m.arquivo.criptografado) {
    if (!cfg.identidade) throw new Recusa("Esta cópia é criptografada: defina BACKUP_AGE_IDENTITY com o caminho da chave privada.");
    bundle = join(tmp, "copia.bundle");
    const r = await executar("age", ["-d", "-i", cfg.identidade, "-o", bundle, baixado]);
    if (r.codigo !== 0) throw new Error(`Não consegui descriptografar (chave errada?): ${r.erro.trim()}`);
    if ((await sha256Arquivo(bundle)) !== m.arquivo.sha256Bundle)
      throw new Error("O conteúdo descriptografado não confere com o manifesto (sha256).");
  }

  const vazio = join(tmp, "vazio.git");
  await git(["init", "--bare", "--quiet", vazio], "git init");
  await git(["-C", vazio, "bundle", "verify", "--quiet", bundle], "A cópia não passou no 'git bundle verify'");
  await git(["clone", "--mirror", "--quiet", bundle, para], "Não consegui restaurar a cópia");
  // O clone apontaria para o arquivo temporário. Tira só a configuração (nenhuma referência é
  // apagada), e assim nenhum "git push" desta pasta vai sem querer para o GitHub.
  await git(["-C", para, "config", "--remove-section", "remote.origin"], "git config");
  await git(["-C", para, "fsck", "--full", "--no-progress", "--no-dangling"], "O repositório restaurado não passou no 'git fsck'");
  const dif = compararReferencias(m.referencias, await referencias(para));
  if (dif.length) throw new Error(`O repositório restaurado não bate com o manifesto: ${dif.slice(0, 5).join("; ")}`);

  console.log(`Cópia ${m.id} (de ${m.criadoEm}) restaurada em ${para}.`);
  console.log(`  Conferida: sha256, git bundle verify, git fsck e as ${m.referencias.length} referências iguais às do manifesto.`);
  if (m.ramoPrincipal) console.log(`  Ramo principal: ${m.ramoPrincipal.replace("refs/heads/", "")}`);
  console.log(`  Para trabalhar nos arquivos: git clone ${para} <pasta-de-trabalho>`);
  await registrar(cfg, destino, {
    operacao: "restauracao",
    banco: m.origem,
    resultado: "sucesso",
    detalhes: { id: m.id, para, referencias: m.referencias.length, commits: m.commits },
  });
} catch (e) {
  const recusa = e instanceof Recusa;
  if (!recusa) await alertar(cfg, "falha-restauracao", (e as Error).message);
  else console.error(`RECUSADO: ${(e as Error).message}`);
  await registrar(cfg, destino, {
    operacao: recusa ? "recusa" : "restauracao",
    banco: m?.origem,
    resultado: recusa ? "recusado" : "falha",
    detalhes: { id: m?.id ?? id, para, erro: (e as Error).message },
  });
  process.exitCode = recusa ? 3 : 1;
} finally {
  await rm(tmp, { recursive: true, force: true });
}
