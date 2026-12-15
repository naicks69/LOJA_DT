import { describe, expect, it } from "vitest";
import { cabecalhosConfiados, ipDoCliente, normalizarIp } from "./ip";

const h = (o: Record<string, string>) => new Headers(o);

describe("endereço do cliente", () => {
  it("usa a ordem de preferência dos cabeçalhos", () => {
    expect(ipDoCliente(h({ "x-forwarded-for": "9.9.9.9", "cf-connecting-ip": "1.2.3.4" }))).toEqual({ ip: "1.2.3.4", fonte: "cf-connecting-ip" });
    expect(ipDoCliente(h({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" }))).toEqual({ ip: "5.6.7.8", fonte: "x-forwarded-for" });
    expect(ipDoCliente(h({}))).toEqual({ ip: null, fonte: null });
  });

  it("ignora valores que não são IP (cabeçalho forjado com lixo ou injeção)", () => {
    expect(ipDoCliente(h({ "cf-connecting-ip": "<script>", "x-forwarded-for": "1.1.1.1" }))).toEqual({ ip: "1.1.1.1", fonte: "x-forwarded-for" });
    expect(normalizarIp("999.1.1.1")).toBeNull();
    expect(normalizarIp("1.2.3")).toBeNull();
    expect(normalizarIp("::1::2")).toBeNull();
    expect(normalizarIp("a".repeat(100))).toBeNull();
  });

  it("agrupa IPv6 pelo prefixo /64 (trocar o final do endereço não zera o limite)", () => {
    expect(normalizarIp("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(normalizarIp("2001:db8:1:2:bbbb:cccc:dddd:eeee")).toBe("2001:db8:1:2::/64");
    expect(normalizarIp("[2001:DB8:0001:0002::5]")).toBe("2001:db8:1:2::/64");
  });

  it("IPv4 escrito como IPv6 volta a ser IPv4", () => {
    expect(normalizarIp("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("lista configurável por variável de ambiente, só com nomes válidos", () => {
    expect(cabecalhosConfiados("X-Real-IP, cf-connecting-ip")).toEqual(["x-real-ip", "cf-connecting-ip"]);
    expect(cabecalhosConfiados("bad header!,")).toContain("cf-connecting-ip"); // inválido → padrão
    expect(ipDoCliente(h({ "x-real-ip": "8.8.4.4", "cf-connecting-ip": "1.2.3.4" }), cabecalhosConfiados("x-real-ip"))).toEqual({ ip: "8.8.4.4", fonte: "x-real-ip" });
  });
});
