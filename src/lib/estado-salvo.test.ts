import { describe, expect, it } from "vitest";
import { MAX_LINHAS, campoSalvo, sanearLinha, sanearLinhas, sanearSlugs } from "./estado-salvo.ts";

const boa = { key: "x", productId: "demonstracao-01", slug: "demonstracao-01", sku: "d1", name: "Armação", brand: "DT", unitPrice: null, qty: 2, demo: true };

describe("sanearLinha", () => {
  it("mantém uma linha válida e refaz a chave a partir de produto e variação", () => {
    expect(sanearLinha(boa)).toEqual({ ...boa, key: "demonstracao-01::d1" });
  });

  it("descarta o que não é objeto", () => {
    for (const v of [null, undefined, 3, "linha", [boa]]) expect(sanearLinha(v)).toBeNull();
  });

  it("descarta preço em texto, negativo ou NaN (nunca mostra total errado)", () => {
    for (const unitPrice of ["abc", -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(sanearLinha({ ...boa, unitPrice })).toBeNull();
    expect(sanearLinha({ ...boa, unitPrice: 199.9 })?.unitPrice).toBe(199.9);
  });

  it("descarta quantidade que não é inteiro positivo e limita ao máximo", () => {
    for (const qty of ["muito", 0, -3, 1.5, null]) expect(sanearLinha({ ...boa, qty })).toBeNull();
    expect(sanearLinha({ ...boa, qty: 999 })?.qty).toBe(10);
    expect(sanearLinha({ ...boa, qty: 8, maxQty: 3 })?.qty).toBe(3);
  });

  it("descarta endereço de produto estranho e campos obrigatórios vazios", () => {
    expect(sanearLinha({ ...boa, slug: "../admin" })).toBeNull();
    expect(sanearLinha({ ...boa, name: "  " })).toBeNull();
    expect(sanearLinha({ ...boa, brand: undefined })).toBeNull();
  });

  it("aceita imagem só do próprio site e cor só em hexadecimal", () => {
    const l = sanearLinha({ ...boa, image: "https://exemplo.com/x.jpg", colorHex: "red; background:url(x)" });
    expect(l?.image).toBeUndefined();
    expect(l?.colorHex).toBeUndefined();
    expect(sanearLinha({ ...boa, image: "//exemplo.com/x.jpg" })?.image).toBeUndefined();
    const ok = sanearLinha({ ...boa, image: "/media/x.webp", colorHex: "#1a1a1a" });
    expect(ok?.image).toBe("/media/x.webp");
    expect(ok?.colorHex).toBe("#1a1a1a");
  });

  it("mantém a foto da peça importada da Tray e recusa imitações do endereço", () => {
    const foto = "https://images.tcdn.com.br/img/img_prod/1390179/am3033_c1_1.jpg";
    expect(sanearLinha({ ...boa, image: foto })?.image).toBe(foto);
    for (const falsa of [
      "http://images.tcdn.com.br/img/x.jpg",
      "https://images.tcdn.com.br.exemplo.com/x.jpg",
      "https://exemplo.com/https://images.tcdn.com.br/x.jpg",
      'https://images.tcdn.com.br/x.jpg" onerror="x',
      "javascript:alert(1)",
    ]) {
      expect(sanearLinha({ ...boa, image: falsa })?.image).toBeUndefined();
    }
  });
});

describe("sanearLinhas", () => {
  it("devolve lista vazia quando o salvo não é lista (caso que derrubava o site)", () => {
    for (const v of ["x", 5, null, undefined, { 0: boa }]) expect(sanearLinhas(v)).toEqual([]);
  });

  it("tira só os itens quebrados e mantém os bons", () => {
    const r = sanearLinhas([null, boa, { qty: "muito" }, 7]);
    expect(r).toHaveLength(1);
    expect(r[0].productId).toBe("demonstracao-01");
  });

  it("junta a mesma peça repetida, respeitando o limite", () => {
    const r = sanearLinhas([{ ...boa, qty: 6 }, { ...boa, qty: 7 }]);
    expect(r).toHaveLength(1);
    expect(r[0].qty).toBe(10);
  });

  it("limita o tamanho da sacola", () => {
    const muitas = Array.from({ length: 500 }, (_, i) => ({ ...boa, sku: `s${i}` }));
    expect(sanearLinhas(muitas)).toHaveLength(MAX_LINHAS);
  });
});

describe("sanearSlugs", () => {
  it("aceita só endereços válidos, sem repetir", () => {
    expect(sanearSlugs(["a-1", "a-1", 3, null, "<script>", "B"])).toEqual(["a-1"]);
    expect(sanearSlugs(5)).toEqual([]);
    expect(sanearSlugs("a-1")).toEqual([]);
  });
});

describe("campoSalvo", () => {
  it("lê o campo sem confiar no formato", () => {
    expect(campoSalvo({ lines: [1] }, "lines")).toEqual([1]);
    expect(campoSalvo(null, "lines")).toBeUndefined();
    expect(campoSalvo([1], "lines")).toBeUndefined();
    expect(campoSalvo("x", "lines")).toBeUndefined();
  });
});
