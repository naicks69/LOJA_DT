import { afterEach, describe, expect, it } from "vitest";
import { centavosDaTray, esquecerPrecos, lerTabelaDaTray, precoDaPeca, tabelaDePrecos, VALIDADE_MAXIMA_MS, VALIDADE_MS } from "./precos.ts";

const peca = (id: number, price: string, extra: Record<string, string> = {}) => ({ Product: { id: String(id), price, available: "1", available_for_purchase: "1", upon_request: "0", ...extra } });

/** Tray falsa: 60 peças em duas páginas de 50. */
function trayFalsa(total = 60) {
  const pedidos: string[] = [];
  const buscar = async (url: string) => {
    pedidos.push(url);
    const pagina = Number(new URL(url).searchParams.get("page"));
    const inicio = (pagina - 1) * 50;
    const itens = Array.from({ length: Math.max(0, Math.min(50, total - inicio)) }, (_, i) => peca(1000 + inicio + i, "118.75"));
    return new Response(JSON.stringify({ paging: { total }, Products: itens }), { status: 200 });
  };
  return { buscar, pedidos };
}

afterEach(() => esquecerPrecos());

describe("preço da Tray", () => {
  it("reais em texto viram centavos; zero, negativo ou estranho fica sem preço", () => {
    expect(centavosDaTray("118.75")).toBe(11875);
    expect(centavosDaTray("81.25")).toBe(8125);
    expect(centavosDaTray("25")).toBe(2500);
    for (const v of ["0", "0.00", "-5", "abc", "", null, undefined, "1e5", "12,50"]) expect(centavosDaTray(v)).toBeNull();
  });

  it("cada peça vira o id do catálogo do site; sob consulta não tem preço; indisponível não compra", () => {
    expect(precoDaPeca(peca(25457, "118.75").Product)).toEqual(["tray-25457", { centavos: 11875, disponivel: true }]);
    expect(precoDaPeca(peca(1, "50.00", { upon_request: "1" }).Product)?.[1].centavos).toBeNull();
    expect(precoDaPeca(peca(2, "50.00", { available_for_purchase: "0" }).Product)?.[1].disponivel).toBe(false);
    expect(precoDaPeca({ id: "../x", price: "1" })).toBeNull();
  });

  it("lê todas as páginas da listagem pública", async () => {
    const { buscar, pedidos } = trayFalsa(60);
    const tabela = await lerTabelaDaTray(buscar);
    expect(tabela.size).toBe(60);
    expect(pedidos).toHaveLength(2);
    expect(pedidos[0]).toContain("/web_api/products?available=1&limit=50&page=1");
  });

  it("guarda por 10 minutos, e se a Tray cair usa a última leitura por até 1 hora; depois, nenhum preço", async () => {
    let agora = 1_000_000;
    const { buscar, pedidos } = trayFalsa(10);
    expect((await tabelaDePrecos({ buscar, agora: () => agora }))?.size).toBe(10);
    agora += VALIDADE_MS - 1;
    await tabelaDePrecos({ buscar, agora: () => agora });
    expect(pedidos).toHaveLength(1);

    const caiu = async () => new Response("erro", { status: 503 });
    agora += 2;
    expect((await tabelaDePrecos({ buscar: caiu, agora: () => agora }))?.size).toBe(10);
    agora += VALIDADE_MAXIMA_MS;
    expect(await tabelaDePrecos({ buscar: caiu, agora: () => agora })).toBeNull();
  });
});
