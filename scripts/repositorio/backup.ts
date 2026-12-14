/**
 * Cópia de segurança do repositório de código: todo o histórico, todos os ramos e etiquetas
 * (inclusive assets-originais), num único arquivo "git bundle", conferido antes de guardar.
 * Uso:
 *   npm run repositorio:backup                              (diário; é o que o GitHub Actions roda)
 *   npm run repositorio:backup -- --motivo pre-atualizacao  (antes de uma mudança grande)
 *   npm run repositorio:backup -- --se-mudou                (cópia diária só se algo mudou)
 *   npm run repositorio:backup -- --origem /caminho/do/clone
 *
 * Destino: o mesmo dos backups do banco (BACKUP_DESTINO ou BACKUP_S3_*), na subpasta
 * "repositorio/". Com BACKUP_AGE_RECIPIENTS, o arquivo é guardado criptografado.
 * Conferência antes de guardar: "git bundle verify", clone de teste a partir da cópia,
 * "git fsck --full" e todas as referências iguais às da origem.
 * Saída 0 = cópia gravada e conferida (ou nada mudou, com --se-mudou). 1 = falhou (alerta enviado).
 */
import { randomBytes } from "node:crypto";
import { appendFile, mkdtemp, rm, stat, statfs, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { alertar, registrar } from "../banco/lib/alerta.ts";
import { lerArgs, lerConfig, lerMotivo } from "../banco/lib/config.ts";
import { chaveBackup, chaveUltimo, criarDestino, sha256Arquivo, sha256Texto } from "../banco/lib/destino.ts";
import { executar } from "../banco/lib/executar.ts";
import { aplicarRetencao } from "../banco/lib/operacoes.ts";
import { carimbo, classeDo } from "../banco/lib/retencao.ts";
import {
  ID_VALIDO,
  NOME,
  ORIGEM_PADRAO,
  compararReferencias,
  configRepositorio,
  git,
  origemSemCredencial,
  referencias,
  subdestino,
  textoReferencias,
  type ManifestoRepositorio,
} from "./lib.ts";

const DIA = 86_400_000;

const { opcoes } = lerArgs(process.argv.slice(2));
const cfg = configRepositorio(lerConfig());
const destino = criarDestino(subdestino(cfg.destino));
const motivo = lerMotivo(typeof opcoes.motivo === "string" ? opcoes.motivo : undefined);
const origem =
  typeof opcoes.origem === "string"
    ? opcoes.origem
    : process.env.GITHUB_REPOSITORY
      ? `${process.env.GITHUB_SERVER_URL ?? "https://github.com"}/${process.env.GITHUB_REPOSITORY}.git`
      : ORIGEM_PADRAO;
const origemLimpa = origemSemCredencial(origem);
const manifestoEm = typeof opcoes["manifesto-em"] === "string" ? opcoes["manifesto-em"] : null;

class SemEspaco extends Error {}

/** Resumo para a página da execução no GitHub Actions (quando roda lá). */
async function resumo(linhas: string[]) {
  const arq = process.env.GITHUB_STEP_SUMMARY;
  if (arq) await appendFile(arq, `${linhas.join("\n")}\n`);
}

async function livreMb(pasta: string) {
  const s = await statfs(pasta);
  return (s.bavail * s.bsize) / 1048576;
}

const inicio = Date.now();
const agora = new Date();
const tmp = await mkdtemp(join(cfg.pastaTemp, "dt-repositorio-"));
try {
  trabalho: {
    const rGit = await executar("git", ["--version"]);
    if (rGit.codigo !== 0) throw new Error(`Ferramenta "git" não encontrada. Instale antes de rodar o backup.`);
    const versaoGit = rGit.saida.trim();
    let versaoAge: string | null = null;
    if (cfg.destinatarios.length) {
      const rAge = await executar("age", ["--version"]);
      if (rAge.codigo !== 0)
        throw new Error(`Ferramenta "age" não encontrada (BACKUP_AGE_RECIPIENTS pede criptografia). Instale antes de rodar o backup.`);
      versaoAge = rAge.saida.trim();
    }

    if ((await livreMb(tmp)) < cfg.minLivreMb) {
      throw new SemEspaco(`Menos de ${cfg.minLivreMb} MB livres em ${cfg.pastaTemp}. Nada foi gravado.`);
    }

    // 1. Cópia espelho da origem (todas as referências).
    const espelho = join(tmp, "espelho.git");
    await git(["clone", "--mirror", "--quiet", origem, espelho], `Não consegui baixar o repositório de ${origemLimpa}`);
    const refs = await referencias(espelho);
    if (!refs.length) throw new Error(`O repositório em ${origemLimpa} veio vazio (nenhum ramo). Nada foi gravado.`);
    const estado = sha256Texto(textoReferencias(refs));
    const classe = classeDo(motivo, agora);

    // 2. Nada mudou? Só a cópia diária comum pode ser pulada, e só se a última ainda existe e
    //    tem menos de 7 dias (as semanais, mensais e as de antes de operações sempre são feitas).
    if (opcoes["se-mudou"] && motivo === "diario" && classe === "diario") {
      const anteriorTxt = await destino.lerTexto(chaveUltimo(NOME));
      const anterior = anteriorTxt ? (JSON.parse(anteriorTxt) as ManifestoRepositorio) : null;
      const aindaExiste = anterior && (await destino.lerTexto(chaveBackup(anterior.classe, anterior.id, ".manifesto.json")));
      if (anterior && aindaExiste && anterior.estado === estado && agora.getTime() - Date.parse(anterior.criadoEm) < 7 * DIA) {
        console.log(`Nada mudou desde a cópia ${anterior.id} (${anterior.criadoEm}). Nenhuma cópia nova foi necessária.`);
        await resumo([
          `### Backup do repositório`,
          ``,
          `Nada mudou desde a cópia \`${anterior.id}\`; ela continua guardada em ${destino.descricao}.`,
        ]);
        if (manifestoEm) await writeFile(manifestoEm, anteriorTxt!);
        break trabalho;
      }
    }

    // 3. Espaço para o arquivo e o clone de teste (cerca de 3x o tamanho do repositório).
    const objetos = await git(["-C", espelho, "count-objects", "-v"], "Não consegui medir o repositório");
    const tamanhoMb = (Number(/size-pack: (\d+)/.exec(objetos)?.[1] ?? 0) + Number(/size: (\d+)/.exec(objetos)?.[1] ?? 0)) / 1024;
    const precisa = Math.max(cfg.minLivreMb, 3 * tamanhoMb);
    if ((await livreMb(tmp)) < precisa) {
      throw new SemEspaco(
        `Espaço insuficiente em ${cfg.pastaTemp}: o repositório tem ${tamanhoMb.toFixed(0)} MB e a cópia precisa de uns ${precisa.toFixed(0)} MB livres. Nada foi gravado.`,
      );
    }
    const livreDestino = await destino.livreMb();
    if (livreDestino !== null && livreDestino < precisa) {
      throw new SemEspaco(
        `Espaço insuficiente no destino ${destino.descricao}: ${livreDestino.toFixed(0)} MB livres, precisa de uns ${precisa.toFixed(0)} MB. Nada foi gravado.`,
      );
    }

    // 4. Arquivo único com tudo, conferido de três jeitos antes de guardar.
    const bundle = join(tmp, "copia.bundle");
    await git(["-C", espelho, "bundle", "create", "--quiet", bundle, "--all"], "Não consegui criar o arquivo da cópia");
    await git(["-C", espelho, "bundle", "verify", "--quiet", bundle], "A cópia não passou no 'git bundle verify'");
    const teste = join(tmp, "teste.git");
    await git(["clone", "--mirror", "--quiet", bundle, teste], "Não consegui restaurar a cópia num clone de teste");
    await git(["-C", teste, "fsck", "--full", "--no-progress", "--no-dangling"], "O clone de teste não passou no 'git fsck'");
    const dif = compararReferencias(refs, await referencias(teste));
    if (dif.length) throw new Error(`O clone de teste não bate com a origem: ${dif.slice(0, 5).join("; ")}`);
    const commits = Number((await git(["-C", teste, "rev-list", "--all", "--count"], "Não consegui contar os commits")).trim());
    const ramoPrincipal = (await executar("git", ["-C", espelho, "symbolic-ref", "--quiet", "HEAD"])).saida.trim() || null;
    const sha256Bundle = await sha256Arquivo(bundle);
    const bytesBundle = (await stat(bundle)).size;

    // 5. Criptografia (se houver chave pública configurada).
    let arquivo = bundle;
    if (cfg.destinatarios.length) {
      arquivo = `${bundle}.age`;
      const r = await executar("age", [...cfg.destinatarios.flatMap((d) => ["-r", d]), "-o", arquivo, bundle]);
      if (r.codigo !== 0) throw new Error(`Falha ao criptografar: ${r.erro.trim()}`);
      await rm(bundle, { force: true });
    }
    const sha256 = await sha256Arquivo(arquivo);
    const bytes = (await stat(arquivo)).size;

    // 6. Envio: arquivo, manifesto e o ponteiro para a última cópia. Nada é sobrescrito.
    const id = `${NOME}-${carimbo(agora)}-${motivo}-${randomBytes(2).toString("hex")}`;
    if (!ID_VALIDO.test(id)) throw new Error(`Id gerado inválido: ${id}`);
    const chave = chaveBackup(classe, id, cfg.destinatarios.length ? ".bundle.age" : ".bundle");
    if (await destino.lerTexto(chaveBackup(classe, id, ".manifesto.json"))) {
      throw new Error(`Já existe uma cópia com o id ${id}. Nada foi sobrescrito.`);
    }
    const manifesto: ManifestoRepositorio = {
      formato: 1,
      tipo: "repositorio",
      id,
      nome: NOME,
      motivo,
      classe,
      criadoEm: agora.toISOString(),
      duracaoSegundos: Math.round((Date.now() - inicio) / 1000),
      origem: origemLimpa,
      estado,
      referencias: refs,
      ramoPrincipal,
      commits,
      arquivo: { chave, criptografado: cfg.destinatarios.length > 0, bytes, sha256, bytesBundle, sha256Bundle },
      destinatarios: cfg.destinatarios,
      ferramentas: { git: versaoGit, age: versaoAge },
    };
    const json = `${JSON.stringify(manifesto, null, 2)}\n`;
    await destino.enviar(chave, arquivo, sha256);
    await destino.enviarTexto(chaveBackup(classe, id, ".manifesto.json"), json);
    await destino.enviarTexto(chaveUltimo(NOME), json);
    if (manifestoEm) await writeFile(manifestoEm, json);
    const apagados = await aplicarRetencao(destino);

    const mb = (bytes / 1048576).toFixed(1);
    console.log(`Cópia ${id} gravada em ${destino.descricao} (${classe}).`);
    console.log(
      `  ${refs.length} referências, ${commits} commits; arquivo de ${mb} MB${manifesto.arquivo.criptografado ? " criptografado" : ""}; ${manifesto.duracaoSegundos} s.`,
    );
    console.log(`  Conferida: git bundle verify, clone de teste, git fsck e referências iguais às da origem.`);
    if (apagados.length) console.log(`  Retenção: ${apagados.length} cópia(s) vencida(s) apagada(s).`);
    await resumo([
      `### Backup do repositório`,
      ``,
      `| Campo | Valor |`,
      `| --- | --- |`,
      `| Cópia | \`${id}\` |`,
      `| Destino | ${destino.descricao} |`,
      `| Classe / motivo | ${classe} / ${motivo} |`,
      `| Referências / commits | ${refs.length} / ${commits} |`,
      `| Tamanho | ${mb} MB${manifesto.arquivo.criptografado ? " (criptografado)" : ""} |`,
      `| sha256 | \`${sha256}\` |`,
      `| Conferência | bundle verify, clone de teste, fsck, referências iguais |`,
    ]);
    await registrar(cfg, destino, {
      operacao: "backup",
      motivo,
      banco: origemLimpa,
      resultado: "sucesso",
      detalhes: { id, classe, bytes, referencias: refs.length, commits, apagadosPelaRetencao: apagados },
    });
  }
} catch (e) {
  const tipo = e instanceof SemEspaco ? "espaco-insuficiente" : "falha-backup";
  await alertar(cfg, tipo, (e as Error).message);
  await resumo([`### Backup do repositório`, ``, `**Falhou:** ${(e as Error).message}`]);
  await registrar(cfg, destino, {
    operacao: "backup",
    motivo,
    banco: origemLimpa,
    resultado: "falha",
    detalhes: { tipo, erro: (e as Error).message },
  });
  process.exitCode = 1;
} finally {
  await rm(tmp, { recursive: true, force: true });
}
