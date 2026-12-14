import { TrayAuth } from "./auth.ts";
import type { TrayConfig } from "./config.ts";
import type { TrayPaging } from "./types.ts";

/**
 * Cliente de leitura da API da Tray (só GET).
 *
 * - Limite da Tray: 180 consultas por minuto por aplicativo e 10 mil por dia por loja.
 *   As consultas saem uma de cada vez, com pelo menos 350 ms entre elas (≈ 170 por minuto).
 * - 401 (chave vencida): renova a chave e tenta de novo uma vez.
 * - 429 (limite estourado), 5xx ou falha de rede: espera e tenta de novo (até 3 vezes).
 * - A chave vai no endereço (?access_token=…, como a Tray pede); por isso endereços
 *   nunca aparecem em mensagens de erro, só o caminho (/products etc.).
 */

export class TrayApiError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "TrayApiError";
    this.status = status;
  }
}

type Params = Record<string, string | number | undefined>;

export interface TrayClientOptions {
  fetchFn?: typeof fetch;
  auth?: TrayAuth;
  /** Intervalo mínimo entre consultas (ms). */
  minIntervalMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Máximo de itens por página aceito pela Tray. */
export const TRAY_PAGE_LIMIT = 50;

export class TrayClient {
  readonly auth: TrayAuth;
  private readonly cfg: TrayConfig;
  private readonly fetchFn: typeof fetch;
  private readonly minIntervalMs: number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  private queue: Promise<unknown> = Promise.resolve();
  private lastAt = 0;
  /** Quantas consultas este cliente já fez (para acompanhar o limite diário). */
  requests = 0;

  constructor(cfg: TrayConfig, opts: TrayClientOptions = {}) {
    this.cfg = cfg;
    this.fetchFn = opts.fetchFn ?? fetch;
    this.now = opts.now ?? Date.now;
    this.auth = opts.auth ?? new TrayAuth(cfg, this.fetchFn, this.now);
    this.minIntervalMs = opts.minIntervalMs ?? 350;
    this.sleep = opts.sleep ?? wait;
  }

  /** GET {api}{path}?access_token=…&params. Devolve o JSON da resposta. */
  get<T>(path: string, params: Params = {}): Promise<T> {
    const run = this.queue.then(() => this.send<T>(path, params));
    // A fila segue mesmo se esta consulta falhar.
    this.queue = run.catch(() => undefined);
    return run;
  }

  /**
   * Lê todas as páginas de uma listagem. `listKey` é a lista na resposta ("Products",
   * "Brands"…) e `itemKey` o objeto dentro de cada item ("Product", "Brand"…).
   */
  async getAll<T>(path: string, listKey: string, itemKey: string, params: Params = {}, maxPages = 1000): Promise<T[]> {
    const out: T[] = [];
    for (let page = 1; page <= maxPages; page++) {
      const body = await this.get<Record<string, unknown>>(path, { ...params, limit: TRAY_PAGE_LIMIT, page });
      const list = Array.isArray(body[listKey]) ? (body[listKey] as Array<Record<string, T>>) : [];
      for (const entry of list) if (entry && entry[itemKey]) out.push(entry[itemKey]);
      const paging = body.paging as Partial<TrayPaging> | undefined;
      const total = Number(paging?.total ?? 0);
      if (!list.length || out.length >= total) break;
    }
    return out;
  }

  private async send<T>(path: string, params: Params, attempt = 0, renewed = false): Promise<T> {
    const gap = this.lastAt + this.minIntervalMs - this.now();
    if (gap > 0) await this.sleep(gap);

    const token = await this.auth.accessToken();
    const qs = new URLSearchParams({ access_token: token });
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, String(v));

    this.lastAt = this.now();
    this.requests++;
    let res: Response;
    try {
      res = await this.fetchFn(`${this.cfg.apiAddress}${path}?${qs}`, { signal: AbortSignal.timeout(30_000) });
    } catch {
      if (attempt < 3) {
        await this.sleep(2_000 * (attempt + 1));
        return this.send<T>(path, params, attempt + 1, renewed);
      }
      throw new TrayApiError(`Sem resposta da Tray em ${path}.`);
    }

    if (res.status === 401 && !renewed) {
      this.auth.invalidate();
      return this.send<T>(path, params, attempt, true);
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      // 429: o limite por minuto estourou; espera o minuto virar.
      await this.sleep(res.status === 429 ? 30_000 : 3_000 * (attempt + 1));
      return this.send<T>(path, params, attempt + 1, renewed);
    }
    if (!res.ok) throw new TrayApiError(`A Tray respondeu HTTP ${res.status} em ${path}.`, res.status);
    try {
      return (await res.json()) as T;
    } catch {
      throw new TrayApiError(`A Tray devolveu uma resposta ilegível em ${path}.`, res.status);
    }
  }
}
