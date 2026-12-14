import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { TrayTokenStore, TrayTokens } from "./auth.ts";

/**
 * Guarda as chaves da Tray num arquivo JSON (só servidor/scripts), legível só pelo dono.
 * Usado pelo diagnóstico em .tray-cache/ (fora do git), para não gastar o code a cada execução.
 * No site no ar, o lugar das chaves depende do plano do Render (disco persistente ou banco):
 * decidir quando o catálogo for ligado.
 */
export function fileTokenStore(path: string): TrayTokenStore {
  return {
    async load(): Promise<TrayTokens | null> {
      try {
        return JSON.parse(await readFile(path, "utf8")) as TrayTokens;
      } catch {
        return null;
      }
    },
    async save(tokens: TrayTokens): Promise<void> {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, JSON.stringify(tokens), { mode: 0o600 });
      await chmod(path, 0o600);
    },
  };
}
