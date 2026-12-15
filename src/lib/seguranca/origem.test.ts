import { describe, expect, it } from "vitest";
import { hostsDoSite, origemPermitida } from "./origem";

const h = (o: Record<string, string>) => new Headers(o);
const hosts = ["dt-log-f99u.onrender.com"];

describe("proteção contra CSRF (mesma origem)", () => {
  it("aceita pedidos do próprio site", () => {
    expect(origemPermitida(h({ origin: "https://dt-log-f99u.onrender.com", "sec-fetch-site": "same-origin" }), hosts).ok).toBe(true);
  });
  it("recusa pedidos vindos de outro site", () => {
    expect(origemPermitida(h({ origin: "https://site-malicioso.example" }), hosts)).toEqual({ ok: false, motivo: "origin:outro-site" });
    expect(origemPermitida(h({ "sec-fetch-site": "cross-site" }), hosts).ok).toBe(false);
    expect(origemPermitida(h({ origin: "null" }), hosts).ok).toBe(false);
    // outro serviço no mesmo provedor também é outro site
    expect(origemPermitida(h({ origin: "https://outro-app.onrender.com" }), hosts).ok).toBe(false);
  });
  it("sem Origin nem Sec-Fetch-Site não é navegador (não é CSRF): segue para a rota", () => {
    expect(origemPermitida(h({}), hosts).ok).toBe(true);
  });
  it("hosts do site vêm do pedido e do endereço configurado", () => {
    expect(hostsDoSite(h({ host: "localhost:3000", "x-forwarded-host": "dt-log-f99u.onrender.com" }), "https://www.dtlog.com.br")).toEqual([
      "localhost:3000",
      "dt-log-f99u.onrender.com",
      "www.dtlog.com.br",
    ]);
  });
});
