import { describe, expect, it } from "vitest";
import { lerPedidoRecebido, montarPedido, numeroDoPedido, type Comprador, type ItemRecebido, type PecaDoCatalogo } from "./montar.ts";
import type { TabelaDePrecos } from "../tray/precos.ts";
import { politicaPara } from "../seguranca/politicas.ts";

const catalogo = new Map<string, PecaDoCatalogo>([
  ["tray-1", { id: "tray-1", slug: "vdt-1", nome: "VDT 1", marca: "VDT" }],
  ["tray-2", { id: "tray-2", slug: "vdt-2", nome: "VDT 2", marca: "VDT" }],
  ["tray-3", { id: "tray-3", slug: "vdt-3", nome: "VDT 3", marca: "VDT" }],
]);
const precos: TabelaDePrecos = new Map([
  ["tray-1", { centavos: 11875, disponivel: true }],
  ["tray-2", { centavos: 8125, disponivel: true }],
  ["tray-3", { centavos: 5000, disponivel: false }],
]);
const lojaNova: Comprador = { admin: false, cnpj: "11222333000181", clienteAtual: false, pedidos: [] };
const admin: Comprador = { admin: true, cnpj: null, clienteAtual: false, pedidos: [] };
const itens = (...q: [string, number][]): ItemRecebido[] => q.map(([produto, quantidade]) => ({ produto, quantidade }));

const valido = {
  itens: [{ produto: "tray-1", quantidade: 12 }, { produto: "tray-2", quantidade: 8 }],
  contato: { nome: "Gerente da Loja", telefone: "(11) 98765-4321" },
  endereco: { cep: "01310-100", rua: "Avenida Paulista", numero: "1000", complemento: "", bairro: "Bela Vista", cidade: "São Paulo", uf: "SP" },
};

describe("pedido recebido do navegador", () => {
  it("aceita o formato certo, junta a mesma peça repetida e guarda o CEP só com números", () => {
    const r = lerPedidoRecebido({ ...valido, itens: [...valido.itens, { produto: "tray-1", quantidade: 3 }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.pedido.itens).toEqual([{ produto: "tray-1", quantidade: 15 }, { produto: "tray-2", quantidade: 8 }]);
    expect(r.pedido.endereco.cep).toBe("01310100");
  });

  it("recusa preço vindo do navegador e qualquer campo a mais", () => {
    expect(lerPedidoRecebido({ ...valido, itens: [{ produto: "tray-1", quantidade: 20, preco: 1 }] }).ok).toBe(false);
    expect(lerPedidoRecebido({ ...valido, total: 1 }).ok).toBe(false);
    expect(lerPedidoRecebido({ ...valido, contato: { ...valido.contato, cpf: "1" } }).ok).toBe(false);
  });

  it("recusa quantidade fora de 1 a 99, peça fora do formato, sacola vazia, telefone e endereço inválidos", () => {
    for (const quantidade of [0, -1, 1.5, 100, "20"]) expect(lerPedidoRecebido({ ...valido, itens: [{ produto: "tray-1", quantidade }] }).ok).toBe(false);
    expect(lerPedidoRecebido({ ...valido, itens: [{ produto: "demonstracao-01", quantidade: 1 }] }).ok).toBe(false);
    expect(lerPedidoRecebido({ ...valido, itens: [] }).ok).toBe(false);
    expect(lerPedidoRecebido({ ...valido, contato: { nome: "Ana", telefone: "123" } }).ok).toBe(false);
    expect(lerPedidoRecebido({ ...valido, endereco: { ...valido.endereco, uf: "XX" } }).ok).toBe(false);
    expect(lerPedidoRecebido(null).ok).toBe(false);
  });
});

describe("trava do pedido mínimo e regras de quem compra", () => {
  it("primeira compra com 19 peças: recusa e diz quantas faltam", () => {
    const r = montarPedido(itens(["tray-1", 10], ["tray-2", 9]), lojaNova, catalogo, precos);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.codigo).toBe("MINIMO");
    expect(r.minimo).toEqual({ minimo: 20, pecas: 19, faltam: 1, ok: false });
    expect(r.mensagem).toContain("faltam 1");
  });

  it("primeira compra com 20 peças (pode repetir o modelo): passa, com o preço da Tray", () => {
    const r = montarPedido(itens(["tray-1", 20]), lojaNova, catalogo, precos);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.pecas).toBe(20);
    expect(r.subtotalCentavos).toBe(20 * 11875);
    expect(r.linhas[0]).toMatchObject({ produto: "tray-1", nome: "VDT 1", precoCentavos: 11875 });
  });

  it("depois de um pedido que valeu, não há mínimo; pedido cancelado ou recusado não conta", () => {
    expect(montarPedido(itens(["tray-1", 1]), { ...lojaNova, pedidos: ["aguardando-pagamento"] }, catalogo, precos).ok).toBe(true);
    expect(montarPedido(itens(["tray-1", 1]), { ...lojaNova, pedidos: ["cancelado", "pagamento-recusado"] }, catalogo, precos).ok).toBe(false);
  });

  it("loja sem CNPJ não compra; o administrador compra sem CNPJ, mas também passa pela trava", () => {
    const semCnpj = montarPedido(itens(["tray-1", 20]), { ...lojaNova, cnpj: null }, catalogo, precos);
    expect(semCnpj.ok).toBe(false);
    if (!semCnpj.ok) expect(semCnpj.codigo).toBe("CNPJ_FALTANDO");
    expect(montarPedido(itens(["tray-1", 20]), admin, catalogo, precos).ok).toBe(true);
    const r = montarPedido(itens(["tray-1", 5]), admin, catalogo, precos);
    expect(!r.ok && r.codigo).toBe("MINIMO");
  });

  it("sem preço da Tray, peça indisponível ou fora do catálogo: nenhum pedido", () => {
    const fora = montarPedido(itens(["tray-1", 20]), lojaNova, catalogo, null);
    expect(!fora.ok && fora.codigo).toBe("PRECOS_FORA");
    const indisponivel = montarPedido(itens(["tray-1", 19], ["tray-3", 1]), lojaNova, catalogo, precos);
    expect(!indisponivel.ok && indisponivel.codigo).toBe("PECA_INDISPONIVEL");
    const desconhecida = montarPedido(itens(["tray-9", 20]), lojaNova, catalogo, precos);
    expect(!desconhecida.ok && desconhecida.codigo).toBe("PECA_DESCONHECIDA");
  });

  it("número do pedido e limites das rotas novas", () => {
    expect(numeroDoPedido(7)).toBe("DT-000007");
    expect(politicaPara("/api/pedidos").nome).toBe("checkout");
    expect(politicaPara("/api/pedidos/status").nome).toBe("checkout");
    expect(politicaPara("/api/conta/loja").nome).toBe("conta");
  });
});
