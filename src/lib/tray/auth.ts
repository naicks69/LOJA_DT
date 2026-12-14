import type { TrayConfig } from "./config.ts";

/**
 * Chave de acesso da API da Tray (documentação: developers.tray.com.br → Autorização).
 *
 * - Primeira vez: POST {api}/auth com consumer_key, consumer_secret e code.
 * - A chave de acesso vale 3 horas; a de renovação, 30 dias (plugin oficial da Tray,
 *   tray-api-claude-code.tray.com.br, skill "autorizacao", lido em 2026-12-14).
 * - Quando a chave de acesso vence: GET {api}/auth?refresh_token=… devolve chaves novas.
 * - Se a renovação falhar (ou a chave de renovação também tiver vencido), pede de novo com o code.
 *
 * O plugin da Tray diz que o code é de uso único. Por isso as chaves renovadas podem ser
 * guardadas num TrayTokenStore: depois de reiniciar, o servidor continua de onde parou sem
 * precisar do code. Sem store, as chaves ficam só na memória. Nada aqui é registrado em log.
 */

export interface TrayTokens {
  accessToken: string;
  refreshToken: string;
  /** Vencimento em milissegundos (Date.now()). */
  accessExpiresAt: number;
  refreshExpiresAt: number;
  storeId?: string;
}

/** Onde guardar as chaves entre reinícios (arquivo, banco…). Falhas ao ler/gravar não param o site. */
export interface TrayTokenStore {
  load(): Promise<TrayTokens | null>;
  save(tokens: TrayTokens): Promise<void>;
}

/** Folga antes do vencimento: renova 10 minutos antes, para não usar uma chave no limite. */
const MARGIN_MS = 10 * 60 * 1000;

/** Códigos de erro da Tray ao gerar a chave. */
const TRAY_AUTH_ERRORS: Record<string, string> = {
  "1000": "loja ativa com a chave vencida",
  "1001": "loja bloqueada",
  "1002": "loja inativa",
  "1003": "loja cancelada",
  "1099": "motivo desconhecido",
};

export class TrayAuthError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "TrayAuthError";
    this.status = status;
  }
}

/**
 * Datas da Tray vêm como "2021-03-02 14:58:21". A documentação não diz o fuso; usamos o de
 * Brasília (UTC−3, sem horário de verão desde 2019). A folga de 10 minutos e a nova tentativa
 * do cliente quando a Tray responde 401 cobrem um eventual erro de fuso.
 */
export function parseTrayDate(s: string | undefined | null): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec((s ?? "").trim());
  if (!m) return Number.NaN;
  return Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}-03:00`);
}

interface AuthResponse {
  code?: number | string;
  message?: string;
  causes?: unknown;
  error_code?: number | string;
  access_token?: string;
  refresh_token?: string;
  date_expiration_access_token?: string;
  date_expiration_refresh_token?: string;
  store_id?: number | string;
}

export class TrayAuth {
  private tokens: TrayTokens | null = null;
  private pending: Promise<TrayTokens> | null = null;
  private loading: Promise<void> | null = null;
  private readonly cfg: TrayConfig;
  private readonly fetchFn: typeof fetch;
  private readonly now: () => number;
  private readonly tokenStore?: TrayTokenStore;

  constructor(cfg: TrayConfig, fetchFn: typeof fetch = fetch, now: () => number = Date.now, tokenStore?: TrayTokenStore) {
    this.cfg = cfg;
    this.fetchFn = fetchFn;
    this.now = now;
    this.tokenStore = tokenStore;
  }

  /** Chave de acesso válida (renova sozinha quando precisa). */
  async accessToken(): Promise<string> {
    this.loading ??= this.loadStored();
    await this.loading;
    const t = this.tokens;
    if (t && t.accessExpiresAt - MARGIN_MS > this.now()) return t.accessToken;
    return (await this.renew()).accessToken;
  }

  /** Marca a chave atual como vencida (a Tray respondeu 401): a próxima chamada renova. */
  invalidate(): void {
    if (this.tokens) this.tokens = { ...this.tokens, accessExpiresAt: 0 };
  }

  /** Código da loja na Tray, depois do primeiro login. */
  get storeId(): string | undefined {
    return this.tokens?.storeId;
  }

  /** Chaves guardadas antes de um reinício, se houver e forem legíveis. */
  private async loadStored(): Promise<void> {
    if (!this.tokenStore || this.tokens) return;
    const t = await this.tokenStore.load().catch(() => null);
    if (t && typeof t.accessToken === "string" && typeof t.refreshToken === "string" && Number.isFinite(t.accessExpiresAt)) {
      this.tokens = t;
    }
  }

  private renew(): Promise<TrayTokens> {
    // Várias chamadas ao mesmo tempo esperam a mesma renovação, em vez de pedir uma chave cada.
    this.pending ??= this.doRenew().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  private async doRenew(): Promise<TrayTokens> {
    const t = this.tokens;
    if (t && t.refreshExpiresAt - MARGIN_MS > this.now()) {
      try {
        const url = `${this.cfg.apiAddress}/auth?${new URLSearchParams({ refresh_token: t.refreshToken })}`;
        return await this.keep(await this.call(url, { method: "GET" }, "renovar"));
      } catch {
        // Cai para o pedido com o code, logo abaixo.
      }
    }
    const body = new URLSearchParams({
      consumer_key: this.cfg.consumerKey,
      consumer_secret: this.cfg.consumerSecret,
      code: this.cfg.code,
    });
    return this.keep(
      await this.call(
        `${this.cfg.apiAddress}/auth`,
        { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" } },
        "gerar",
      ),
    );
  }

  private async call(url: string, init: RequestInit, acao: "gerar" | "renovar"): Promise<AuthResponse> {
    let res: Response;
    try {
      res = await this.fetchFn(url, { ...init, signal: AbortSignal.timeout(30_000) });
    } catch {
      throw new TrayAuthError(`Não foi possível falar com a Tray para ${acao} a chave de acesso.`);
    }
    const data = (await res.json().catch(() => ({}))) as AuthResponse;
    if (!res.ok || !data.access_token) {
      const code = String(data.error_code ?? data.code ?? "");
      const motivo = TRAY_AUTH_ERRORS[code] ?? (typeof data.message === "string" ? data.message : "sem detalhe");
      const dica =
        acao === "gerar"
          ? " Se o code já foi usado, gere outro no painel da Tray (Meus aplicativos → Acessar) e atualize TRAY_CODE."
          : "";
      throw new TrayAuthError(`A Tray recusou ${acao} a chave de acesso (HTTP ${res.status}: ${motivo}).${dica}`, res.status);
    }
    return data;
  }

  private async keep(d: AuthResponse): Promise<TrayTokens> {
    const now = this.now();
    const access = parseTrayDate(d.date_expiration_access_token);
    const refresh = parseTrayDate(d.date_expiration_refresh_token);
    this.tokens = {
      accessToken: d.access_token!,
      refreshToken: d.refresh_token ?? "",
      // Sem data legível, usa os prazos da Tray: 3 horas e 30 dias (a Tray avisa com 401 se vencer antes).
      accessExpiresAt: Number.isFinite(access) ? access : now + 3 * 60 * 60 * 1000,
      refreshExpiresAt: d.refresh_token ? (Number.isFinite(refresh) ? refresh : now + 30 * 24 * 60 * 60 * 1000) : 0,
      storeId: d.store_id != null ? String(d.store_id) : undefined,
    };
    await this.tokenStore?.save(this.tokens).catch(() => undefined);
    return this.tokens;
  }
}
