/**
 * Proteção contra CSRF para as rotas /api que alteram dados (POST, PUT, PATCH, DELETE).
 *
 * Navegadores atuais mandam `Origin` e `Sec-Fetch-Site` nessas requisições, e um site de terceiros não
 * consegue forjá-los. Recusamos quando eles mostram que o pedido saiu de outro site. Sem nenhum dos dois
 * a requisição não veio de um navegador (ex.: curl, integração de servidor) — isso não é CSRF, e quem
 * cuida dela é a autenticação da própria rota.
 */

export const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);

export interface Decisao {
  ok: boolean;
  motivo?: string;
}

/** Hosts do próprio site: o pedido atual e o endereço público configurado. */
export function hostsDoSite(headers: Headers, siteUrl: string | undefined = process.env.NEXT_PUBLIC_SITE_URL): string[] {
  const hosts = new Set<string>();
  const host = headers.get("host");
  if (host) hosts.add(host.toLowerCase());
  const encaminhado = headers.get("x-forwarded-host");
  if (encaminhado) hosts.add(encaminhado.split(",")[0].trim().toLowerCase());
  if (siteUrl) {
    try {
      hosts.add(new URL(siteUrl).host.toLowerCase());
    } catch {
      /* endereço mal configurado: ignorado */
    }
  }
  return [...hosts];
}

export function origemPermitida(headers: Headers, hosts: string[]): Decisao {
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return { ok: false, motivo: `sec-fetch-site:${site.slice(0, 20)}` };
  const origin = headers.get("origin");
  if (origin === null) return { ok: true };
  if (origin === "null") return { ok: false, motivo: "origin:null" };
  let host: string;
  try {
    host = new URL(origin).host.toLowerCase();
  } catch {
    return { ok: false, motivo: "origin:invalido" };
  }
  return hosts.includes(host) ? { ok: true } : { ok: false, motivo: "origin:outro-site" };
}
