/**
 * Endereço de quem fez a requisição, para os limites por cliente.
 *
 * O servidor fica atrás do proxy do Render (com a Cloudflare na frente). O endereço real chega num
 * cabeçalho posto por esse caminho; qual deles, a documentação do Render não diz. Por isso a lista é
 * configurável em SEGURANCA_CABECALHO_IP (nomes separados por vírgula, na ordem de preferência) e cada
 * evento de segurança registra o NOME do cabeçalho usado — assim dá para confirmar nos logs do Render.
 *
 * Cabeçalhos podem ser forjados por quem chama direto o servidor. Por isso os limites por endereço sempre
 * vêm junto de um teto geral que não depende de endereço nenhum (veja politicas.ts).
 */

const PADRAO = ["cf-connecting-ip", "true-client-ip", "x-forwarded-for", "x-real-ip"];

export function cabecalhosConfiados(valor: string | undefined = process.env.SEGURANCA_CABECALHO_IP): string[] {
  if (!valor) return PADRAO;
  const nomes = valor
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[a-z0-9-]{1,64}$/.test(s));
  return nomes.length ? nomes : PADRAO;
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

/** Expande um IPv6 para 8 grupos; null se não for um IPv6 válido. */
function expandirIpv6(v: string): string[] | null {
  if (v.length > 45 || !/^[0-9a-f:.]+$/i.test(v)) return null;
  let s = v.toLowerCase();
  // Final em IPv4 (ex.: ::ffff:1.2.3.4) vira dois grupos hexadecimais.
  const v4 = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    if (!IPV4.test(v4[1])) return null;
    const [a, b, c, d] = v4[1].split(".").map(Number);
    s = s.slice(0, -v4[1].length) + ((a << 8) | b).toString(16) + ":" + ((c << 8) | d).toString(16);
  }
  const partes = s.split("::");
  if (partes.length > 2) return null;
  const esq = partes[0] ? partes[0].split(":") : [];
  const dir = partes.length === 2 && partes[1] ? partes[1].split(":") : [];
  const faltam = 8 - esq.length - dir.length;
  if (partes.length === 1 ? faltam !== 0 : faltam < 1) return null;
  const grupos = [...esq, ...Array(partes.length === 2 ? faltam : 0).fill("0"), ...dir];
  if (grupos.length !== 8 || grupos.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return grupos.map((g) => g.replace(/^0+(?=.)/, ""));
}

/**
 * Normaliza o endereço para usar como chave: IPv4 como está; IPv6 pelo prefixo /64 (a mesma conexão
 * costuma ter um /64 inteiro, e trocar o final do endereço não pode zerar o limite).
 */
export function normalizarIp(v: string): string | null {
  const t = v.trim().replace(/^\[|\]$/g, "");
  if (IPV4.test(t)) return t;
  const g = expandirIpv6(t);
  if (!g) return null;
  // IPv4 escrito como IPv6 (::ffff:a.b.c.d) volta a ser IPv4.
  if (g.slice(0, 5).every((x) => x === "0") && g[5] === "ffff") {
    const a = parseInt(g[6], 16);
    const b = parseInt(g[7], 16);
    return `${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`;
  }
  return `${g.slice(0, 4).join(":")}::/64`;
}

export interface IpCliente {
  ip: string | null;
  /** Nome do cabeçalho de onde veio (nunca o valor). */
  fonte: string | null;
}

export function ipDoCliente(headers: Headers, nomes: string[] = cabecalhosConfiados()): IpCliente {
  for (const nome of nomes) {
    const valor = headers.get(nome);
    if (!valor) continue;
    // Em x-forwarded-for o primeiro da lista é o cliente; os seguintes são proxies.
    const candidato = nome === "x-forwarded-for" ? valor.split(",")[0] : valor;
    const ip = normalizarIp(candidato.slice(0, 64));
    if (ip) return { ip, fonte: nome };
  }
  return { ip: null, fonte: null };
}
