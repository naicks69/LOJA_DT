import { describe, expect, it } from "vitest";
import { cabecalhosDeSeguranca, jsonLdSeguro, montarCsp } from "./cabecalhos";

const producao = { desenvolvimento: false };
const valor = (lista: { key: string; value: string }[], k: string) => lista.find((h) => h.key === k)?.value;

describe("cabeçalhos de segurança", () => {
  it("produção: todos os cabeçalhos principais", () => {
    const l = cabecalhosDeSeguranca(producao);
    expect(valor(l, "X-Frame-Options")).toBe("DENY");
    expect(valor(l, "X-Content-Type-Options")).toBe("nosniff");
    expect(valor(l, "Strict-Transport-Security")).toBe("max-age=31536000");
    expect(valor(l, "Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(valor(l, "Permissions-Policy")).toContain("camera=()");
    expect(valor(l, "Cross-Origin-Opener-Policy")).toBe("same-origin");
  });

  it("CSP bloqueia o essencial e não libera domínios de terceiros sem configuração", () => {
    const csp = montarCsp(producao);
    for (const d of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "frame-src 'none'"]) {
      expect(csp).toContain(d);
    }
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("googletagmanager");
    expect(csp).not.toContain("facebook");
    expect(csp).toContain("report-uri /api/seguranca/csp");
    expect(csp).not.toContain("report-to"); // com report-to o Chrome atrasa os relatórios (ver cabecalhos.ts)
  });

  it("libera Google Analytics e Meta só com IDs válidos", () => {
    const csp = montarCsp({ ...producao, ga4Id: "G-ABC1234", metaPixelId: "1234567890" });
    expect(csp).toMatch(/script-src [^;]*https:\/\/www\.googletagmanager\.com/);
    expect(csp).toMatch(/connect-src [^;]*https:\/\/\*\.google-analytics\.com/);
    expect(csp).toMatch(/script-src [^;]*https:\/\/connect\.facebook\.net/);
    const invalido = montarCsp({ ...producao, ga4Id: "G-1; script-src *", metaPixelId: "abc" });
    expect(invalido).not.toContain("googletagmanager");
    expect(invalido).not.toContain("script-src *");
  });

  it("endereço de registro de consentimento entra em connect-src só se for https", () => {
    expect(montarCsp({ ...producao, logUrl: "https://registro.exemplo.com/consent?x=1" })).toMatch(/connect-src 'self' https:\/\/registro\.exemplo\.com;/);
    expect(montarCsp({ ...producao, logUrl: "http://inseguro.exemplo.com" })).not.toContain("inseguro");
  });

  it("modo de desenvolvimento permite eval (recarga rápida) e não manda HSTS", () => {
    const l = cabecalhosDeSeguranca({ desenvolvimento: true });
    expect(valor(l, "Content-Security-Policy")).toContain("'unsafe-eval'");
    expect(valor(l, "Strict-Transport-Security")).toBeUndefined();
  });

  it("JSON-LD não deixa fechar a tag <script>", () => {
    const s = jsonLdSeguro({ name: '</script><script>alert(1)</script>', d: "a & b > c " });
    expect(s).not.toContain("</script>");
    expect(s).not.toContain("<");
    expect(JSON.parse(s)).toEqual({ name: '</script><script>alert(1)</script>', d: "a & b > c " });
  });
});
