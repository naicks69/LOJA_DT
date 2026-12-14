/**
 * Onde as cópias ficam: uma pasta local ou um armazenamento externo compatível com S3
 * (Amazon S3, Cloudflare R2, Backblaze B2…). O envio ao S3 usa o curl com assinatura AWS
 * (--aws-sigv4), sem biblioteca extra; a chave secreta vai pela entrada padrão do curl, e não
 * pela linha de comando. Cada envio leva o sha256 do arquivo, que o S3 confere ao receber.
 */
import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { chmod, copyFile, mkdir, readdir, readFile, rename, rm, statfs, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import type { ConfigDestino } from "./config.ts";
import { executar } from "./executar.ts";
import { CLASSES, type Classe } from "./retencao.ts";

export interface Destino {
  descricao: string;
  enviar(chave: string, arquivo: string, sha256: string): Promise<void>;
  enviarTexto(chave: string, texto: string): Promise<void>;
  /** false se o objeto não existe. */
  baixar(chave: string, arquivo: string): Promise<boolean>;
  lerTexto(chave: string): Promise<string | null>;
  /** Só pasta local: espaço livre em MB. */
  livreMb(): Promise<number | null>;
  /** Só pasta local: ids de backup por classe (para a retenção). */
  listar(): Promise<{ id: string; classe: Classe }[] | null>;
  apagarBackup(classe: Classe, id: string): Promise<void>;
  /** Registro de operações críticas: uma linha JSON por operação. */
  registrar(linha: Record<string, unknown>): Promise<void>;
}

export function sha256Arquivo(arquivo: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const h = createHash("sha256");
    createReadStream(arquivo)
      .on("data", (d) => h.update(d))
      .on("error", reject)
      .on("end", () => resolve(h.digest("hex")));
  });
}

export const sha256Texto = (t: string) => createHash("sha256").update(t).digest("hex");

/** Extensões dos arquivos de um backup: dump do banco, cópia do repositório e o manifesto. */
export const EXTENSOES = [".dump.age", ".bundle", ".bundle.age", ".manifesto.json"] as const;

export function chaveBackup(classe: Classe, id: string, ext: (typeof EXTENSOES)[number]): string {
  return `${classe}/${id}${ext}`;
}

export const chaveUltimo = (nome: string) => `${nome}-ultimo-manifesto.json`;

function destinoLocal(pasta: string): Destino {
  const caminho = (chave: string) => {
    const p = join(pasta, chave);
    if (!p.startsWith(join(pasta, "/"))) throw new Error("Chave inválida.");
    return p;
  };
  const gravarAtomico = async (destino: string, escrever: (tmp: string) => Promise<void>) => {
    await mkdir(dirname(destino), { recursive: true, mode: 0o700 });
    const tmp = `${destino}.parcial-${randomUUID()}`;
    await escrever(tmp);
    await chmod(tmp, 0o600);
    await rename(tmp, destino);
  };
  return {
    descricao: `pasta ${pasta}`,
    async enviar(chave, arquivo, sha256) {
      const destino = caminho(chave);
      await gravarAtomico(destino, (tmp) => copyFile(arquivo, tmp));
      if ((await sha256Arquivo(destino)) !== sha256) throw new Error(`A cópia gravada em ${chave} não confere (sha256).`);
    },
    async enviarTexto(chave, texto) {
      await gravarAtomico(caminho(chave), (tmp) => writeFile(tmp, texto));
    },
    async baixar(chave, arquivo) {
      try {
        await copyFile(caminho(chave), arquivo);
        return true;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
        throw e;
      }
    },
    async lerTexto(chave) {
      try {
        return await readFile(caminho(chave), "utf8");
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e;
      }
    },
    async livreMb() {
      await mkdir(pasta, { recursive: true, mode: 0o700 });
      const s = await statfs(pasta);
      return (s.bavail * s.bsize) / 1048576;
    },
    async listar() {
      const out: { id: string; classe: Classe }[] = [];
      for (const classe of CLASSES) {
        let nomes: string[] = [];
        try {
          nomes = await readdir(join(pasta, classe));
        } catch {
          continue;
        }
        for (const n of nomes) if (n.endsWith(".manifesto.json")) out.push({ id: n.slice(0, -".manifesto.json".length), classe });
      }
      return out;
    },
    async apagarBackup(classe, id) {
      for (const ext of EXTENSOES) await rm(caminho(chaveBackup(classe, id, ext)), { force: true });
    },
    async registrar(linha) {
      const arq = caminho("registro/operacoes.jsonl");
      await mkdir(dirname(arq), { recursive: true, mode: 0o700 });
      await writeFile(arq, `${JSON.stringify(linha)}\n`, { flag: "a", mode: 0o600 });
    },
  };
}

const SHA_VAZIO = sha256Texto("");

function destinoS3(c: Extract<ConfigDestino, { tipo: "s3" }>): Destino {
  const url = (chave: string) => {
    const k = (c.prefixo ? `${c.prefixo}/${chave}` : chave).split("/").map(encodeURIComponent).join("/");
    if (c.estilo === "virtual") {
      const u = new URL(c.endpoint);
      return `${u.protocol}//${c.bucket}.${u.host}/${k}`;
    }
    return `${c.endpoint}/${encodeURIComponent(c.bucket)}/${k}`;
  };
  const aspas = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

  /** Roda o curl e devolve o código HTTP; o corpo da resposta vai para `corpo`. */
  const curl = async (args: string[], sha256: string, corpo: string) => {
    const r = await executar(
      "curl",
      [
        "--config", "-",
        "--silent", "--show-error",
        "--retry", "3", "--retry-delay", "5",
        "--connect-timeout", "20", "--max-time", "7200",
        "--aws-sigv4", `aws:amz:${c.regiao}:s3`,
        "-H", `x-amz-content-sha256: ${sha256}`,
        "-o", corpo,
        "-w", "%{http_code}",
        ...args,
      ],
      { entrada: `user = ${aspas(`${c.chave}:${c.segredo}`)}\n` },
    );
    if (r.codigo !== 0) throw new Error(`Falha de conexão com o armazenamento (curl ${r.codigo}): ${r.erro.trim()}`);
    return Number(r.saida.trim());
  };
  const tmpCorpo = () => join(tmpdir(), `dt-s3-${randomUUID()}`);
  const erroHttp = async (codigo: number, corpo: string, oque: string) => {
    const txt = (await readFile(corpo, "utf8").catch(() => "")).replace(/\s+/g, " ").slice(0, 300);
    return new Error(`Armazenamento respondeu ${codigo} ao ${oque}. ${txt}`);
  };

  const enviar = async (chave: string, arquivo: string, sha256: string) => {
    const corpo = tmpCorpo();
    try {
      const codigo = await curl(["-T", arquivo, "-H", "Content-Type: application/octet-stream", url(chave)], sha256, corpo);
      if (codigo !== 200) throw await erroHttp(codigo, corpo, `enviar ${chave}`);
    } finally {
      await rm(corpo, { force: true });
    }
  };

  return {
    descricao: `bucket ${c.bucket} em ${new URL(c.endpoint).host}`,
    enviar,
    async enviarTexto(chave, texto) {
      const arq = tmpCorpo();
      try {
        await writeFile(arq, texto, { mode: 0o600 });
        await enviar(chave, arq, sha256Texto(texto));
      } finally {
        await rm(arq, { force: true });
      }
    },
    async baixar(chave, arquivo) {
      const codigo = await curl([url(chave)], SHA_VAZIO, arquivo);
      if (codigo === 200) return true;
      const erro = await erroHttp(codigo, arquivo, `baixar ${chave}`);
      await rm(arquivo, { force: true });
      if (codigo === 404) return false;
      throw erro;
    },
    async lerTexto(chave) {
      const arq = tmpCorpo();
      try {
        return (await this.baixar(chave, arq)) ? await readFile(arq, "utf8") : null;
      } finally {
        await rm(arq, { force: true });
      }
    },
    async livreMb() {
      return null;
    },
    async listar() {
      return null;
    },
    async apagarBackup() {
      throw new Error("No armazenamento externo quem apaga é a regra de ciclo de vida do bucket.");
    },
    async registrar(linha) {
      const quando = String(linha.quando ?? new Date().toISOString()).replace(/[-:.]/g, "");
      await this.enviarTexto(`registro/${quando}-${randomUUID().slice(0, 8)}.json`, `${JSON.stringify(linha)}\n`);
    },
  };
}

export function criarDestino(c: ConfigDestino): Destino {
  return c.tipo === "local" ? destinoLocal(c.pasta) : destinoS3(c);
}
