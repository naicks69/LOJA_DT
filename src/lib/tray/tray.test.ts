import { describe, expect, it } from "vitest";
import { missingTrayVars, normalizeApiAddress, readTrayConfig, type TrayConfig } from "./config.ts";
import { TrayAuth, TrayAuthError, parseTrayDate, type TrayTokenStore, type TrayTokens } from "./auth.ts";
import { TrayClient } from "./client.ts";
import { activePromotion, htmlToText, mapTrayProduct, matchCategory, type CategoryRef } from "./map.ts";
import type { TrayProduct } from "./types.ts";
import { categories } from "@/data/categories";

/*
 * Respostas falsas, no formato da documentação da Tray. Nenhum teste fala com a Tray de verdade.
 * Os valores de preço e estoque abaixo são só para teste: não são da DT Log.
 */

const cfg: TrayConfig = {
  apiAddress: "https://loja.exemplo/web_api",
  consumerKey: "ck",
  consumerSecret: "cs",
  code: "cd",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** fetch falso: registra as chamadas e responde na ordem da lista. */
function fakeFetch(responses: Array<(url: string, init?: RequestInit) => Response>) {
  const calls: Array<{ url: string; method: string; body: string }> = [];
  const fn = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, method: init?.method ?? "GET", body: init?.body ? String(init.body) : "" });
    const next = responses.shift();
    if (!next) throw new Error(`chamada inesperada: ${url}`);
    return next(url, init);
  }) as typeof fetch;
  return { fn, calls };
}

const tokens = (n: number, accessExp = "2026-12-14 15:00:00", refreshExp = "2027-01-13 12:00:00") => ({
  message: "Created tokens",
  code: 200,
  access_token: `access-${n}`,
  refresh_token: `refresh-${n}`,
  date_expiration_access_token: accessExp,
  date_expiration_refresh_token: refreshExp,
  store_id: "123456",
});

// 14/12/2026 12:00 em Brasília
const T0 = Date.parse("2026-12-14T12:00:00-03:00");

describe("configuração da Tray", () => {
  it("normaliza o endereço da API", () => {
    expect(normalizeApiAddress("www.loja.com.br")).toBe("https://www.loja.com.br/web_api");
    expect(normalizeApiAddress("http://www.loja.com.br/web_api/")).toBe("https://www.loja.com.br/web_api");
    expect(normalizeApiAddress(" https://loja.commercesuite.com.br/web_api ")).toBe("https://loja.commercesuite.com.br/web_api");
  });

  it("fica desligada enquanto faltar variável", () => {
    expect(readTrayConfig({})).toBeNull();
    expect(missingTrayVars({ TRAY_API_ADDRESS: "x", TRAY_CODE: " " })).toEqual([
      "TRAY_CONSUMER_KEY",
      "TRAY_CONSUMER_SECRET",
      "TRAY_CODE",
    ]);
    expect(
      readTrayConfig({ TRAY_API_ADDRESS: "loja.com.br", TRAY_CONSUMER_KEY: "a", TRAY_CONSUMER_SECRET: "b", TRAY_CODE: "c" }),
    ).toEqual({ apiAddress: "https://loja.com.br/web_api", consumerKey: "a", consumerSecret: "b", code: "c" });
  });
});

describe("chave de acesso da Tray", () => {
  it("lê as datas da Tray no horário de Brasília", () => {
    expect(parseTrayDate("2026-12-14 12:00:00")).toBe(T0);
    expect(Number.isNaN(parseTrayDate("0000-00-00"))).toBe(true);
  });

  it("gera a chave com o code, reaproveita e renova com o refresh_token", async () => {
    const { fn, calls } = fakeFetch([() => json(200, tokens(1)), () => json(200, tokens(2, "2026-12-14 18:00:00"))]);
    let now = T0;
    const auth = new TrayAuth(cfg, fn, () => now);

    expect(await auth.accessToken()).toBe("access-1");
    expect(calls[0]).toMatchObject({ url: "https://loja.exemplo/web_api/auth", method: "POST" });
    expect(calls[0].body).toContain("consumer_key=ck");
    expect(calls[0].body).toContain("code=cd");
    expect(auth.storeId).toBe("123456");

    expect(await auth.accessToken()).toBe("access-1"); // ainda válida: nenhuma chamada nova
    expect(calls).toHaveLength(1);

    now = Date.parse("2026-12-14T14:55:00-03:00"); // a 5 min do vencimento: renova
    expect(await auth.accessToken()).toBe("access-2");
    expect(calls[1].url).toBe("https://loja.exemplo/web_api/auth?refresh_token=refresh-1");
  });

  it("volta ao code quando a renovação falha", async () => {
    const { fn, calls } = fakeFetch([
      () => json(200, tokens(1)),
      () => json(401, { message: "Invalid refresh token" }),
      () => json(200, tokens(3)),
    ]);
    const auth = new TrayAuth(cfg, fn, () => T0);
    await auth.accessToken();
    auth.invalidate();
    expect(await auth.accessToken()).toBe("access-3");
    expect(calls.map((c) => c.method)).toEqual(["POST", "GET", "POST"]);
  });

  it("chamadas ao mesmo tempo esperam uma única renovação", async () => {
    const { fn, calls } = fakeFetch([() => json(200, tokens(1))]);
    const auth = new TrayAuth(cfg, fn, () => T0);
    const all = await Promise.all([auth.accessToken(), auth.accessToken(), auth.accessToken()]);
    expect(all).toEqual(["access-1", "access-1", "access-1"]);
    expect(calls).toHaveLength(1);
  });

  it("guarda as chaves e, depois de reiniciar, usa as guardadas sem gastar o code", async () => {
    let saved: TrayTokens | null = null;
    const store: TrayTokenStore = { load: async () => saved, save: async (t) => void (saved = t) };
    const first = fakeFetch([() => json(201, tokens(1))]);
    await new TrayAuth(cfg, first.fn, () => T0, store).accessToken();
    expect(saved).toMatchObject({ accessToken: "access-1", refreshToken: "refresh-1" });

    // "Reinício": instância nova, mesma memória guardada. Nenhuma chamada à Tray.
    const second = fakeFetch([]);
    expect(await new TrayAuth(cfg, second.fn, () => T0, store).accessToken()).toBe("access-1");
    expect(second.calls).toHaveLength(0);

    // Guardada mas vencida: renova com o refresh_token, não com o code.
    const later = Date.parse("2026-12-14T16:00:00-03:00");
    const third = fakeFetch([() => json(200, tokens(2, "2026-12-14 19:00:00"))]);
    expect(await new TrayAuth(cfg, third.fn, () => later, store).accessToken()).toBe("access-2");
    expect(third.calls.map((c) => c.method)).toEqual(["GET"]);
    expect(saved).toMatchObject({ accessToken: "access-2" });
  });

  it("se a memória das chaves falhar, segue com o code", async () => {
    const broken: TrayTokenStore = {
      load: async () => {
        throw new Error("disco");
      },
      save: async () => {
        throw new Error("disco");
      },
    };
    const { fn } = fakeFetch([() => json(201, tokens(1))]);
    expect(await new TrayAuth(cfg, fn, () => T0, broken).accessToken()).toBe("access-1");
  });

  it("avisa como conseguir outro code quando a Tray recusa o atual", async () => {
    const { fn } = fakeFetch([() => json(401, { error_code: 1099, message: "Unauthorized" })]);
    const err = (await new TrayAuth(cfg, fn, () => T0).accessToken().catch((e: unknown) => e)) as Error;
    expect(err.message).toContain("motivo desconhecido");
    expect(err.message).toContain("Meus aplicativos → Acessar");
  });

  it("explica a recusa sem mostrar as chaves", async () => {
    const { fn } = fakeFetch([() => json(401, { error_code: 1001, message: "Store blocked" })]);
    const err = await new TrayAuth(cfg, fn, () => T0).accessToken().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TrayAuthError);
    expect(String((err as Error).message)).toContain("loja bloqueada");
    expect(String((err as Error).message)).not.toMatch(/ck|cs|cd/);
  });
});

describe("cliente da API da Tray", () => {
  const page = (n: number, total: number, ids: number[]) =>
    json(200, {
      paging: { total, page: n, offset: (n - 1) * 50, limit: 50, maxLimit: 50 },
      Products: ids.map((id) => ({ Product: { id: String(id) } })),
    });

  it("lê todas as páginas, de 50 em 50", async () => {
    const ids = Array.from({ length: 75 }, (_, i) => i + 1);
    const { fn, calls } = fakeFetch([
      () => json(200, tokens(1)),
      () => page(1, 75, ids.slice(0, 50)),
      () => page(2, 75, ids.slice(50)),
    ]);
    const client = new TrayClient(cfg, { fetchFn: fn, minIntervalMs: 0, now: () => T0 });
    const all = await client.getAll<{ id: string }>("/products", "Products", "Product");
    expect(all).toHaveLength(75);
    expect(calls[1].url).toBe("https://loja.exemplo/web_api/products?access_token=access-1&limit=50&page=1");
    expect(calls[2].url).toContain("page=2");
    expect(client.requests).toBe(2);
  });

  it("renova a chave e repete a consulta quando a Tray responde 401", async () => {
    const { fn, calls } = fakeFetch([
      () => json(200, tokens(1)),
      () => json(401, { code: 401, message: "Invalid or expired token" }),
      () => json(200, tokens(2)),
      () => json(200, { Brands: [] }),
    ]);
    const client = new TrayClient(cfg, { fetchFn: fn, minIntervalMs: 0, now: () => T0 });
    await client.get("/products/brands");
    expect(calls[3].url).toContain("access_token=access-2");
  });

  it("espera e tenta de novo quando estoura o limite (429)", async () => {
    const waits: number[] = [];
    const { fn } = fakeFetch([() => json(200, tokens(1)), () => json(429, {}), () => json(200, { ok: 1 })]);
    const client = new TrayClient(cfg, {
      fetchFn: fn,
      minIntervalMs: 0,
      now: () => T0,
      sleep: async (ms) => void waits.push(ms),
    });
    expect(await client.get("/products")).toEqual({ ok: 1 });
    expect(waits).toContain(30_000);
  });

  it("não põe o endereço com a chave na mensagem de erro", async () => {
    const { fn } = fakeFetch([() => json(200, tokens(1)), () => json(404, {})]);
    const client = new TrayClient(cfg, { fetchFn: fn, minIntervalMs: 0, now: () => T0 });
    const err = (await client.get("/products/999").catch((e: unknown) => e)) as Error;
    expect(err.message).toBe("A Tray respondeu HTTP 404 em /products/999.");
  });
});

describe("peça da Tray → produto do site", () => {
  const cats: CategoryRef[] = categories.map((c) => ({ slug: c.slug, name: c.name }));

  it("encaixa a peça na categoria mais específica", () => {
    expect(matchCategory(["VDT GOLD 55020 C5"], cats)).toBe("vdt-gold");
    expect(matchCategory(["VDT GOLD CLIPON 123 C1"], cats)).toBe("vdt-gold-clipon");
    expect(matchCategory(["ICON CLIPON 9"], cats)).toBe("icon-clipon");
    expect(matchCategory(["VDT+ 4410"], cats)).toBe("vdt-plus");
    expect(matchCategory(["VDT PLUS 4410"], cats)).toBe("vdt-plus");
    expect(matchCategory(["Óculos de Segurança 01"], cats)).toBe("oculos-de-seguranca");
    expect(matchCategory(["Maiara e Maiarisa MM12"], cats)).toBe("maiara-e-maiarisa");
    // A marca da Tray pode ser mais genérica que o nome da peça: vale a mais específica.
    expect(matchCategory(["VDT GOLD 55020 C5", "VDT"], cats)).toBe("vdt-gold");
    expect(matchCategory(["VDTX 100"], cats)).toBeNull();
    expect(matchCategory(["Estojo"], cats)).toBeNull();
  });

  it("converte o HTML da descrição em texto", () => {
    expect(htmlToText("<p>Acetato&nbsp;italiano</p><ul><li>Haste &amp; ponteira</li></ul><script>x()</script>")).toBe(
      "Acetato italiano\nHaste & ponteira",
    );
  });

  it("aplica a promoção só dentro das datas", () => {
    const p = { id: "1", price: "100.00", promotional_price: "80.00", start_promotion: "2026-12-01", end_promotion: "2026-12-31" };
    expect(activePromotion(p, "2026-12-14")).toBe(80);
    expect(activePromotion(p, "2027-01-02")).toBeNull();
    expect(activePromotion({ ...p, start_promotion: "0000-00-00", end_promotion: "0000-00-00" }, "2027-01-02")).toBe(80);
    expect(activePromotion({ ...p, promotional_price: "0.00" }, "2026-12-14")).toBeNull();
  });

  const base: TrayProduct = {
    id: "3",
    name: "VDT GOLD 55020 C5",
    reference: "10075082",
    price: "100.00",
    stock: "2",
    available: "1",
    available_in_store: "1",
    brand: "VDT",
    description: "<p>Texto de teste</p>",
    cost_price: "10.00",
    ProductImage: [
      { http: "http://images.tcdn.com.br/img/img_prod/1/1.jpg", https: "https://images.tcdn.com.br/img/img_prod/1/1.jpg" },
      { http: "http://images.tcdn.com.br/img/img_prod/1/2.jpg" },
    ],
  };

  it("monta o produto com referência, categoria, fotos e estoque", () => {
    const r = mapTrayProduct(base, cats, "2026-12-14");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const p = r.product;
    expect(p).toMatchObject({
      id: "tray-3",
      code: "10075082",
      slug: "vdt-gold-55020-c5-10075082",
      name: "VDT GOLD 55020 C5",
      category: "vdt-gold",
      price: 100,
      compareAtPrice: null,
      description: "Texto de teste",
      availability: "disponivel",
      stock: 2,
      colors: [],
    });
    expect(p.images.map((i) => i.src)).toEqual([
      "https://images.tcdn.com.br/img/img_prod/1/1.jpg",
      "https://images.tcdn.com.br/img/img_prod/1/2.jpg",
    ]);
    expect(p.variants).toEqual([{ sku: "10075082", colorId: "unica", price: null, stock: 2, available: true }]);
    expect(JSON.stringify(p)).not.toContain("cost");
    expect(r.warnings).toEqual([]);
  });

  it("peça sem estoque continua no site como indisponível", () => {
    for (const change of [{ stock: "0" }, { available: "0" }, { stock: "" }]) {
      const r = mapTrayProduct({ ...base, ...change }, cats, "2026-12-14");
      expect(r.ok && r.product.availability).toBe("indisponivel");
      expect(r.ok && r.product.variants[0].available).toBe(false);
    }
  });

  it("não inventa preço nem foto", () => {
    const r = mapTrayProduct({ ...base, price: "0.00", ProductImage: [] }, cats, "2026-12-14");
    expect(r.ok && r.product.price).toBeNull();
    expect(r.ok && r.product.images).toEqual([]);
    expect(r.ok && r.warnings).toEqual(["sem foto", "sem preço"]);
  });

  it("explica por que uma peça ficou de fora", () => {
    expect(mapTrayProduct({ ...base, reference: " " }, cats)).toEqual({ ok: false, reason: "sem referência (o sequencial do SavWin)" });
    expect(mapTrayProduct({ ...base, available_in_store: "0" }, cats)).toEqual({ ok: false, reason: "escondida da loja na Tray" });
    expect(mapTrayProduct({ ...base, name: "Estojo rígido", brand: "Genérica" }, cats)).toEqual({
      ok: false,
      reason: 'sem categoria no site para a marca "Genérica"',
    });
  });
});
