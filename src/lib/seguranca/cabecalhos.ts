import { idGa4, idMetaPixel } from "../consent/ids.ts";

/**
 * Cabeçalhos de segurança de todas as páginas (aplicados em next.config.ts).
 *
 * A política de segurança de conteúdo (CSP) segue a opção "sem nonce" da documentação do Next.js: com
 * nonce, todas as páginas teriam de ser geradas a cada visita (sem cache estático), o que deixaria o site
 * mais lento no plano atual do Render. Por isso 'unsafe-inline' continua em script-src — o Next.js usa
 * scripts inline para carregar as páginas. O ganho continua grande: scripts, imagens, conexões e frames
 * de outros domínios ficam bloqueados, o site não pode ser embutido em outro (clickjacking) e formulários
 * só enviam para o próprio site.
 *
 * Os domínios do Google Analytics e do Meta só entram quando os IDs estão configurados — os mesmos
 * NEXT_PUBLIC_GA4_ID e NEXT_PUBLIC_META_PIXEL_ID que ligam essas ferramentas (src/lib/consent). Como a
 * política é montada na compilação, mudar essas variáveis no Render exige um novo deploy (o Render já
 * oferece "salvar e fazer deploy" ao mudar variáveis).
 */

export interface OpcoesSeguranca {
  desenvolvimento: boolean;
  ga4Id?: string | null;
  metaPixelId?: string | null;
  /** NEXT_PUBLIC_CONSENTIMENTO_LOG_URL: a origem entra em connect-src. */
  logUrl?: string | null;
  /** NEXT_PUBLIC_SITE_URL: se for https, os pedidos em http são promovidos a https. */
  siteUrl?: string | null;
}

export const ROTA_RELATORIO_CSP = "/api/seguranca/csp";

function origemDe(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.origin : null;
  } catch {
    return null;
  }
}

export function montarCsp(o: OpcoesSeguranca): string {
  const ga = !!idGa4(o.ga4Id);
  const meta = !!idMetaPixel(o.metaPixelId);
  const log = origemDe(o.logUrl);

  const script = ["'self'", "'unsafe-inline'"];
  // Fotos das peças: vêm direto do CDN da Tray (importação do catálogo, 2026-12-18).
  const img = ["'self'", "data:", "blob:", "https://images.tcdn.com.br"];
  const connect = ["'self'"];
  if (o.desenvolvimento) script.push("'unsafe-eval'"); // recarga rápida do modo de desenvolvimento
  if (ga) {
    script.push("https://www.googletagmanager.com");
    img.push("https://*.google-analytics.com", "https://*.googletagmanager.com");
    connect.push("https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com");
  }
  if (meta) {
    script.push("https://connect.facebook.net");
    img.push("https://www.facebook.com");
    connect.push("https://www.facebook.com", "https://connect.facebook.net");
  }
  if (log && !connect.includes(log)) connect.push(log);

  const diretivas: [string, string[]][] = [
    ["default-src", ["'self'"]],
    ["script-src", script],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", img],
    ["font-src", ["'self'", "data:"]],
    ["media-src", ["'self'", "blob:"]],
    ["connect-src", connect],
    ["worker-src", ["'self'", "blob:"]],
    ["manifest-src", ["'self'"]],
    ["frame-src", ["'none'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ];
  const partes = diretivas.map(([d, v]) => `${d} ${v.join(" ")}`);
  if (!o.desenvolvimento && origemDe(o.siteUrl)) partes.push("upgrade-insecure-requests");
  // Só report-uri: com "report-to" junto, o Chrome passa a usar a Reporting API, que junta os relatórios
  // e os envia bem depois (no teste de 2026-12-15 nenhum chegou). report-uri funciona em todos os
  // navegadores e chegou na hora.
  if (!o.desenvolvimento) partes.push(`report-uri ${ROTA_RELATORIO_CSP}`);
  return partes.join("; ");
}

export function cabecalhosDeSeguranca(o: OpcoesSeguranca): { key: string; value: string }[] {
  const lista = [
    { key: "Content-Security-Policy", value: montarCsp(o) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Nada no site usa câmera, microfone, localização, pagamento pelo navegador ou USB. Rever "payment"
    // quando o gateway for integrado, se ele usar a Payment Request API.
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  if (!o.desenvolvimento) {
    // Um ano, sem includeSubDomains nem preload: quando o domínio próprio entrar, decidir à parte se os
    // subdomínios dele já estão todos em HTTPS.
    lista.push({ key: "Strict-Transport-Security", value: "max-age=31536000" });
  }
  return lista;
}

/**
 * JSON para <script type="application/ld+json">. O JSON.stringify sozinho não basta: um texto com
 * "</script>" (ex.: nome de produto vindo da plataforma de e-commerce) fecharia a tag e abriria espaço
 * para código injetado. Trocamos "<", ">", "&" e as quebras de linha U+2028/U+2029 por escapes JSON.
 */
export function jsonLdSeguro(dados: unknown): string {
  return JSON.stringify(dados)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
