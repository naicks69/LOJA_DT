import { describe, expect, it } from "vitest";
import { validateProducts } from "../validate.ts";
import { htmlToText } from "./map.ts";
import { categoriaDaPeca, citaVisaoDeTodos, enderecosUnicos, lerFicha, medida, pecaPublicaParaProduto, referenciaDaPeca, type TrayProdutoPublico } from "./publico.ts";

/** Descrição como a Tray devolve em GET /products/25457 (conferida em 2026-12-18). */
const DESCRICAO = `<p><strong>Material</strong>: Acetato</p>
<p><strong>Formato</strong>: Gatinho</p>
<p><strong>G&ecirc;nero</strong>: Feminino</p>
<p><strong>RX</strong>: N&atilde;o</p>
<p><strong>Tamanho da lente</strong>: 40mm</p>
<p><strong>Tamanho da ponte</strong>: 17mm</p>
<p><strong>Tamanho da haste</strong>: 143mm</p>
<p><strong>Tamanho</strong>: 53</p>
<p><strong>C&oacute;digo da cor</strong>: C1</p>
<p><strong>Nome da cor</strong>:Marrom, Preto</p>
<p><strong>Pre&ccedil;o Cliente Final</strong>: R$399,99</p>`;

const img = (n: number) => ({
  http: `http://images.tcdn.com.br/img/img_prod/1390179/icon_am3033_c1_${n}.jpg`,
  https: `https://images.tcdn.com.br/img/img_prod/1390179/icon_am3033_c1_${n}.jpg`,
});

const peca = (extra: Partial<TrayProdutoPublico> = {}): TrayProdutoPublico =>
  ({
    id: "25457",
    name: "ICON CLIP AM3033 C1",
    model: "AM3033",
    category_id: "15",
    price: "199.90",
    cost_price: "80.00",
    available: "1",
    available_for_purchase: "1",
    available_in_store: "1",
    Properties: { "1. Gênero": ["Feminino"], "2. Material": ["Acetato"], Característica: ["Gatinho"] },
    ProductImage: [img(1), img(2), { https: "https://outro-site.example/foto.jpg" }],
    ...extra,
  }) as TrayProdutoPublico;

describe("htmlToText com acentos da Tray", () => {
  it("troca as entidades com acento", () => {
    expect(htmlToText("<p>G&ecirc;nero: N&atilde;o &Eacute; C&oacute;digo &ccedil;</p>")).toBe("Gênero: Não É Código ç");
  });
});

describe("categoriaDaPeca", () => {
  it("separa as marcas que dividem a mesma categoria pela primeira palavra do nome", () => {
    expect(categoriaDaPeca("9", "VDT GOLD 55020 C5")).toBe("vdt-gold");
    expect(categoriaDaPeca("9", "ICON RHAR-H2434 C6")).toBe("icon");
    expect(categoriaDaPeca("15", "ICON CLIP AM3033 C1")).toBe("icon-clipon");
    expect(categoriaDaPeca("15", "VDT GOLD CLIP 1 C2")).toBe("vdt-gold-clipon");
    expect(categoriaDaPeca("7", "DT EYEWEAR E15016 C5")).toBe("dt-eyewear");
    expect(categoriaDaPeca("7", "VDT 1234 C1")).toBe("vdt");
    expect(categoriaDaPeca("13", "VDT SOL 99 C1")).toBe("vdt-solar");
    expect(categoriaDaPeca("13", "RIO 10 C1")).toBe("rio");
    expect(categoriaDaPeca("17", "VDT KIDS 7 C1")).toBe("vdt-kids");
    expect(categoriaDaPeca("17", "BEE 7 C1")).toBe("bee");
    expect(categoriaDaPeca("63", "VDT KIDS SOL 1 C1")).toBe("vdt-kids-solar");
    expect(categoriaDaPeca("67", "VDT MAIS 3 C1")).toBe("vdt-plus");
    expect(categoriaDaPeca("67", "VDT+ 3 C1")).toBe("vdt-plus");
    expect(categoriaDaPeca("21", "MAIARA &amp; MAIARISA 1 C1")).toBe("maiara-e-maiarisa");
    expect(categoriaDaPeca("83", "VDT TITANIO 1 C1")).toBe("vdt-titanio");
  });

  it("não adivinha: nome que não bate com a categoria ou categoria sem regra fica de fora", () => {
    expect(categoriaDaPeca("9", "OUTRA MARCA 1")).toBeNull();
    expect(categoriaDaPeca("75", "MAKE BATOM")).toBeNull();
    expect(categoriaDaPeca(undefined, "VDT GOLD 1")).toBeNull();
    expect(categoriaDaPeca("9", "VDT GOLDEN 1")).toBeNull();
  });
});

describe("citaVisaoDeTodos", () => {
  it("acha o nome da rede em qualquer grafia", () => {
    expect(citaVisaoDeTodos("CAMISETA VISAO LOJA EG/GG")).toBe(true);
    expect(citaVisaoDeTodos("Visão de Todos")).toBe(true);
    expect(citaVisaoDeTodos("Vis&atilde;o")).toBe(true);
    expect(citaVisaoDeTodos("VDT GOLD 1")).toBe(false);
    expect(citaVisaoDeTodos("SUPERVISAO")).toBe(false);
  });
});

describe("lerFicha", () => {
  it("lê a ficha da descrição e nunca leva o preço", () => {
    const f = lerFicha(DESCRICAO);
    expect(f).toEqual({
      material: "Acetato",
      formato: "Gatinho",
      genero: "Feminino",
      rx: "Não",
      lente: "40mm",
      ponte: "17mm",
      haste: "143mm",
      tamanho: "53",
      codigoDaCor: "C1",
      nomeDaCor: "Marrom, Preto",
    });
    expect(JSON.stringify(f)).not.toMatch(/399|R\$|pre[cç]o/i);
  });

  it("texto livre fica, mas sem linhas de preço e sem citar a rede", () => {
    const f = lerFicha("<p>Correntinha de metal dourado.</p><p>Valor sugerido R$ 20</p><p>Exclusivo Visão de Todos</p><p>Preço: 10</p>");
    expect(f).toEqual({ texto: "Correntinha de metal dourado." });
  });

  it("descrição vazia não inventa nada", () => {
    expect(lerFicha("")).toEqual({});
    expect(lerFicha(undefined)).toEqual({});
  });
});

describe("medida", () => {
  it("escreve milímetros de um jeito só, e deixa o resto como veio", () => {
    expect(medida("40mm")).toBe("40 mm");
    expect(medida(" 36 ")).toBe("36 mm");
    expect(medida("52.5 mm")).toBe("52,5 mm");
    expect(medida("53-17-143")).toBe("53-17-143");
    expect(medida(undefined)).toBeUndefined();
  });
});

describe("referenciaDaPeca", () => {
  it("usa o nome a partir do modelo", () => {
    expect(referenciaDaPeca({ id: "1", name: "ICON RHAR-H2434 C6", model: "RHAR-H2434" })).toBe("RHAR-H2434 C6");
    expect(referenciaDaPeca({ id: "1", name: "ICON CLIP AM3033 C1", model: "am3033" })).toBe("AM3033 C1");
  });
  it("sem modelo no nome, usa o número da Tray", () => {
    expect(referenciaDaPeca({ id: "77", name: "CORRENTINHA", model: "" })).toBe("TRAY-77");
  });
});

describe("pecaPublicaParaProduto", () => {
  it("monta a peça do site sem preço, com fotos da Tray e a ficha", () => {
    const r = pecaPublicaParaProduto(peca(), { description: DESCRICAO });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const p = r.produto;
    expect(p).toMatchObject({
      id: "tray-25457",
      code: "AM3033 C1",
      slug: "icon-clip-am3033-c1",
      name: "ICON CLIP AM3033 C1",
      category: "icon-clipon",
      gender: "feminino",
      price: null,
      stock: null,
      availability: "disponivel",
      frame: { material: "Acetato", formato: "Gatinho" },
      colors: [],
    });
    expect(p.variants).toEqual([{ sku: "tray-25457", colorId: "unica", price: null, stock: null, available: true }]);
    expect(p.images).toEqual([
      { src: img(1).https, alt: "ICON CLIP AM3033 C1" },
      { src: img(2).https, alt: "ICON CLIP AM3033 C1, foto 2" },
    ]);
    expect(p.specs).toEqual([
      { label: "Nome da cor", value: "Marrom, Preto" },
      { label: "Código da cor", value: "C1" },
      { label: "Tamanho da lente", value: "40 mm" },
      { label: "Tamanho da ponte", value: "17 mm" },
      { label: "Tamanho da haste", value: "143 mm" },
      { label: "Tamanho", value: "53" },
      { label: "Aceita lente de grau (RX)", value: "Não" },
    ]);
    const json = JSON.stringify(p);
    expect(json).not.toMatch(/199|399|80\.00|cost|R\$/);
    expect(validateProducts([p]).issues).toEqual([]);
  });

  it("sem a ficha, usa as propriedades da listagem", () => {
    const r = pecaPublicaParaProduto(peca());
    expect(r.ok && r.produto.frame).toEqual({ material: "Acetato", formato: "Gatinho" });
    expect(r.ok && r.produto.specs).toBeUndefined();
  });

  it("peça que a Tray não deixa comprar aparece como indisponível", () => {
    const r = pecaPublicaParaProduto(peca({ available_for_purchase: "0" }));
    expect(r.ok && r.produto.availability).toBe("indisponivel");
    expect(r.ok && r.produto.variants[0].available).toBe(false);
  });

  it("deixa de fora o que não é para o site", () => {
    expect(pecaPublicaParaProduto(peca({ name: "CAMISETA VISAO LOJA EG/GG", category_id: "71" }))).toMatchObject({ ok: false });
    expect(pecaPublicaParaProduto(peca({ available_in_store: "0" }))).toMatchObject({ ok: false });
    expect(pecaPublicaParaProduto(peca({ category_id: "75", name: "MAKE BATOM" }))).toMatchObject({ ok: false });
    expect(pecaPublicaParaProduto(peca({ name: "" }))).toMatchObject({ ok: false });
  });
});

describe("enderecosUnicos", () => {
  it("peças com o mesmo nome ganham o número da Tray no endereço", () => {
    const a = pecaPublicaParaProduto(peca());
    const b = pecaPublicaParaProduto(peca({ id: "30001" }));
    const c = pecaPublicaParaProduto(peca({ id: "30002", name: "ICON CLIP AM3033 C2" }));
    if (!a.ok || !b.ok || !c.ok) throw new Error("peça de teste inválida");
    expect(enderecosUnicos([a.produto, b.produto, c.produto]).map((p) => p.slug)).toEqual([
      "icon-clip-am3033-c1-25457",
      "icon-clip-am3033-c1-30001",
      "icon-clip-am3033-c2",
    ]);
  });
});
