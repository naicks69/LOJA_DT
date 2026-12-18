import { afterEach, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { CONTEUDO, descricoesMarcas, faltamParaPagina, paginaPronta, pendenciasDeConteudo, temConteudo, type ConteudoId } from "@/data/conteudo";
import { INFO } from "@/data/empresa";
import { brands } from "@/data/brands";
import { artigos, CATEGORIAS_EDITORIAIS, type Artigo } from "@/data/editorial";
import { colecoes } from "@/data/colecoes";
import { perguntasPendentes, perguntasPublicadas, respostaEmTexto, juntar } from "./perguntas";
import { artigosPublicados, editorialAtivo, minutosDeLeitura, validarArtigos } from "./editorial";
import { colecaoHref, colecoesPublicadas, validarColecoes } from "./colecoes";
import { enderecosDoSitemap } from "./sitemap-enderecos";
import { perguntasJsonLd, trilhaJsonLd } from "./dados-estruturados";
import { descricaoDaMarca, descricaoDoProduto, resumir } from "./descricoes";
import { validateProducts } from "./validate";

/** Endereço interno → arquivo da página em src/app (rotas dinâmicas aceitas pelo segmento). */
function rotaExiste(href: string): boolean {
  const path = href.split("#")[0].split("?")[0];
  const partes = path.split("/").filter(Boolean);
  const candidatos = [`src/app/${partes.join("/")}/page.tsx`];
  if (partes[0] === "marcas" && partes.length === 2) candidatos.push("src/app/marcas/[slug]/page.tsx");
  if (partes[0] === "colecoes" && partes.length === 2) candidatos.push("src/app/colecoes/[slug]/page.tsx");
  if (partes[0] === "produto" && partes.length === 2) candidatos.push("src/app/produto/[slug]/page.tsx");
  if (path === "/") candidatos.push("src/app/page.tsx");
  return candidatos.some((c) => existsSync(c));
}

describe("conteúdo oficial (src/data/conteudo.ts)", () => {
  it("começa sem nenhum texto inventado: tudo pendente até a DT Log enviar", () => {
    for (const id of Object.keys(CONTEUDO) as ConteudoId[]) expect(temConteudo(id), id).toBe(false);
    expect(Object.keys(descricoesMarcas)).toHaveLength(0);
    const ids = pendenciasDeConteudo().map((p) => p.id);
    expect(ids).toContain("historia");
    expect(ids).toContain("descricoesMarcas");
    expect(ids).toHaveLength(Object.keys(CONTEUDO).length + 1);
  });

  it("cada pendência diz onde entra e por quê", () => {
    for (const { id, bloco } of pendenciasDeConteudo()) {
      expect(bloco.motivo.length, id).toBeGreaterThan(20);
      expect(bloco.pagina.startsWith("/"), id).toBe(true);
    }
  });

  it("Sobre e Materiais ficam em prévia enquanto falta o essencial", () => {
    expect(paginaPronta("/sobre")).toBe(false);
    expect(paginaPronta("/materiais")).toBe(false);
    expect(faltamParaPagina("/sobre")).toEqual(["história", "posicionamento"]);
    expect(faltamParaPagina("/materiais")).toEqual(["materiais das armações"]);
  });

  it("a contagem de marcas do script de pendências bate com a lista de marcas", async () => {
    const { TOTAL_MARCAS } = await import("@/data/conteudo");
    expect(TOTAL_MARCAS).toBe(brands.length);
  });
});

describe("perguntas frequentes", () => {
  const original = {
    prazoPostagem: INFO.prazoPostagem.valor,
    areaEntrega: INFO.areaEntrega.valor,
    canalTrocas: INFO.canalTrocas.valor,
    publico: INFO.publico.valor,
  };
  afterEach(() => {
    INFO.prazoPostagem.valor = original.prazoPostagem;
    INFO.areaEntrega.valor = original.areaEntrega;
    INFO.canalTrocas.valor = original.canalTrocas;
    INFO.publico.valor = original.publico;
  });

  it("mostra só perguntas com resposta oficial completa", () => {
    const ids = perguntasPublicadas().map((p) => p.id);
    expect(ids).toEqual(
      expect.arrayContaining(["comprar-pelo-site", "formas-de-pagamento", "marcas", "colecao-fotossensivel", "tina", "modelos-e-precos", "fornecedores", "contato", "prazo-de-entrega"]),
    );
    for (const escondida of ["desistencia", "garantia", "cuidados"]) expect(ids).not.toContain(escondida);
    expect(perguntasPendentes().map((p) => p.id).sort()).toEqual(["cuidados", "desistencia", "garantia"]);
  });

  it("a pergunta aparece sozinha quando o dado oficial é preenchido", () => {
    INFO.prazoPostagem.valor = null;
    expect(perguntasPublicadas().some((x) => x.id === "prazo-de-entrega")).toBe(false);
    INFO.prazoPostagem.valor = "2 dias úteis";
    INFO.areaEntrega.valor = "Todo o Brasil";
    const p = perguntasPublicadas().find((x) => x.id === "prazo-de-entrega");
    expect(p).toBeDefined();
    expect(respostaEmTexto(p!)).toContain("2 dias úteis.");
    // Desistência depende também de quem compra na loja (consumidor ou revenda).
    INFO.canalTrocas.valor = "Pelo WhatsApp";
    expect(perguntasPublicadas().some((x) => x.id === "desistencia")).toBe(false);
    INFO.publico.valor = "Consumidor final";
    expect(perguntasPublicadas().some((x) => x.id === "desistencia")).toBe(true);
  });

  it("respostas usam só fatos do site: marcas, fornecedores, contatos, sem o e-mail antigo", () => {
    const todas = perguntasPublicadas();
    const texto = todas.map(respostaEmTexto).join(" ");
    expect(texto).not.toMatch(/visaodetodos|Visão de Todos/i);
    expect(texto).not.toContain("undefined");
    expect(texto).toContain(`São ${brands.length} marcas`);
    for (const b of brands) expect(texto).toContain(b.name);
    expect(texto).toContain("Luxottica, Marchon e HB");
    expect(texto).toContain("(11) 91565-2523");
  });

  it("todos os links das respostas levam a páginas que existem", () => {
    for (const p of perguntasPublicadas())
      for (const par of p.resposta)
        for (const t of par) if (typeof t !== "string") expect(rotaExiste(t.href), `${p.id} → ${t.href}`).toBe(true);
  });

  it("perguntas sem repetição e dados estruturados só com o que aparece", () => {
    const ps = perguntasPublicadas();
    expect(new Set(ps.map((p) => p.id)).size).toBe(ps.length);
    const ld = perguntasJsonLd(ps.map((p) => ({ pergunta: p.pergunta, resposta: respostaEmTexto(p) })));
    expect(ld["@type"]).toBe("FAQPage");
    expect(ld.mainEntity).toHaveLength(ps.length);
  });

  it("juntar escreve listas em português", () => {
    expect(juntar(["a"])).toBe("a");
    expect(juntar(["a", "b"])).toBe("a e b");
    expect(juntar(["a", "b", "c"])).toBe("a, b e c");
  });
});

const artigoValido = (extra: Partial<Artigo> = {}): Artigo => ({
  slug: "como-limpar-a-armacao",
  categoria: "cuidados-com-armacoes",
  titulo: "Como limpar a armação",
  resumo: "Um resumo de teste com tamanho suficiente para passar na regra dos buscadores.",
  data: "2027-01-10",
  autor: "Equipe de teste",
  capa: { src: "/media/editorial/capa.webp", alt: "Capa", width: 1600, height: 1000 },
  blocos: [{ tipo: "paragrafo", texto: "Abertura." }],
  ...extra,
});

describe("editorial (src/data/editorial.ts)", () => {
  it("nenhum artigo publicado automaticamente; a área fica desligada", () => {
    expect(artigos).toHaveLength(0);
    expect(editorialAtivo()).toBe(false);
    expect(validarArtigos()).toEqual([]);
  });

  it("tem as cinco categorias pedidas, com endereços amigáveis", () => {
    expect(CATEGORIAS_EDITORIAIS.map((c) => c.slug)).toEqual(["cuidados-com-armacoes", "tendencias", "estilo", "materiais", "conservacao"]);
  });

  it("artigo agendado só aparece a partir da data", () => {
    const lista = [artigoValido(), artigoValido({ slug: "outro", titulo: "Outro", data: "2027-02-01", resumo: "Outro resumo de teste com tamanho suficiente para a regra dos buscadores." })];
    expect(artigosPublicados("2027-01-09", lista)).toHaveLength(0);
    expect(artigosPublicados("2027-01-10", lista).map((a) => a.slug)).toEqual(["como-limpar-a-armacao"]);
    expect(artigosPublicados("2027-02-01", lista).map((a) => a.slug)).toEqual(["outro", "como-limpar-a-armacao"]);
    expect(editorialAtivo("2027-01-10", lista)).toBe(true);
  });

  it("a validação barra artigo incompleto ou fora das regras", () => {
    expect(validarArtigos([artigoValido()])).toEqual([]);
    const erros = validarArtigos([
      artigoValido({
        slug: "Título Com Acento",
        autor: " ",
        resumo: "curto",
        capa: { src: "https://banco-de-imagens.example/oculos.jpg", alt: "", width: 0, height: 0 },
        blocos: [{ tipo: "subtitulo", texto: "Começa sem abertura" }],
        relacionados: { marcas: ["marca-inexistente" as never], colecoes: ["nao-existe"] },
      }),
    ]).join("\n");
    for (const trecho of ["endereço", "autor", "resumo", "public/media", "texto alternativo", "abertura", "marca relacionada", "coleção relacionada"]) expect(erros).toContain(trecho);
    expect(validarArtigos([artigoValido(), artigoValido()]).join()).toContain("repetido");
  });

  it("tempo de leitura conta as palavras dos blocos", () => {
    const texto = Array.from({ length: 600 }, () => "palavra").join(" ");
    expect(minutosDeLeitura({ blocos: [{ tipo: "paragrafo", texto }] })).toBe(3);
    expect(minutosDeLeitura({ blocos: [{ tipo: "paragrafo", texto: "curto" }] })).toBe(1);
  });
});

describe("coleções (src/data/colecoes.ts)", () => {
  it("só a coleção lançada de verdade, com capa real e página própria", () => {
    expect(validarColecoes()).toEqual([]);
    expect(colecoes.map((c) => c.slug)).toEqual(["fotossensivel"]);
    const f = colecoes[0];
    expect(colecaoHref(f)).toBe("/colecao-fotossensivel");
    expect(existsSync(`public${f.capa.src}`)).toBe(true);
  });

  it("coleção agendada só entra na data e sem página própria usa o modelo comum", () => {
    const nova = { slug: "nova", nome: "Nova", resumo: "Resumo de teste de uma coleção nova com tamanho suficiente.", descricao: ["Texto."], capa: colecoes[0].capa, lancadaEm: "2027-03-01" };
    expect(colecoesPublicadas("2027-02-28", [nova])).toHaveLength(0);
    expect(colecoesPublicadas("2027-03-01", [nova])).toHaveLength(1);
    expect(colecaoHref(nova)).toBe("/colecoes/nova");
    expect(validarColecoes([{ ...nova, descricao: [] }]).join()).toContain("descrição");
  });
});

describe("sitemap e dados estruturados", () => {
  it("entram as páginas prontas; prévias e políticas preliminares ficam de fora", () => {
    const paths = enderecosDoSitemap().map((e) => e.path);
    expect(paths).toEqual(expect.arrayContaining(["", "/colecoes", "/perguntas-frequentes", "/marcas/vdt"]));
    for (const fora of ["/sobre", "/materiais", "/editorial", "/editorial/modelo-de-artigo", "/politica-de-privacidade", "/colecoes/fotossensivel"]) expect(paths).not.toContain(fora);
    expect(new Set(paths).size).toBe(paths.length);
    for (const p of paths) expect(rotaExiste(p || "/"), p).toBe(true);
  });

  it("trilha de navegação numerada, com endereço completo menos na página atual", () => {
    const ld = trilhaJsonLd([{ href: "/", label: "Início" }, { href: "/marcas", label: "Marcas" }, { label: "VDT" }]);
    expect(ld.itemListElement.map((i) => i.position)).toEqual([1, 2, 3]);
    expect(ld.itemListElement[1]).toMatchObject({ name: "Marcas" });
    expect((ld.itemListElement[1] as { item?: string }).item).toMatch(/\/marcas$/);
    expect("item" in ld.itemListElement[2]).toBe(false);
  });

  it("cada marca tem descrição única e curta para os buscadores", () => {
    const ds = brands.map((b) => descricaoDaMarca(b.slug, b.name));
    expect(new Set(ds).size).toBe(brands.length);
    for (const d of ds) expect(d.length).toBeLessThanOrEqual(170);
  });
});

describe("produto: textos reais do modelo", () => {
  it("descrição para os buscadores sai do primeiro parágrafo oficial, cortada sem partir palavra", () => {
    const longo = Array.from({ length: 40 }, (_, i) => `palavra${i}`).join(" ");
    const d = descricaoDoProduto({ name: "Modelo 1", description: `${longo}\n\nSegundo parágrafo.` }, "VDT");
    expect(d.length).toBeLessThanOrEqual(160);
    expect(d.endsWith("…")).toBe(true);
    expect(d).not.toContain("Segundo");
    expect(descricaoDoProduto({ name: "Modelo 1" }, "VDT")).toBe("Modelo 1, da VDT: fotos e cores do modelo na DT Log.");
    expect(resumir("curto")).toBe("curto");
  });

  const base = { id: "1", code: "C1", slug: "modelo-1", name: "Modelo 1", category: "vdt", price: null, colors: [], images: [], variants: [], availability: "disponivel" };
  it("aceita descrição, destaques, características e cuidados no formato certo", () => {
    const { products, issues } = validateProducts([
      { ...base, description: "Parágrafo um.\n\nParágrafo dois.", features: ["Leve"], specs: [{ label: "Dobradiça", value: "Flex" }], care: ["Guardar no estojo."] },
    ]);
    expect(issues).toEqual([]);
    expect(products).toHaveLength(1);
  });
  it("recusa campos de texto vazios ou no formato errado", () => {
    const { products, issues } = validateProducts([
      { ...base, slug: "a", features: [""] },
      { ...base, slug: "b", specs: [{ label: "Dobradiça" }] },
      { ...base, slug: "c", care: "Guardar no estojo." },
      { ...base, slug: "d", description: "  " },
    ]);
    expect(products).toHaveLength(0);
    expect(issues.map((i) => i.problem).join()).toMatch(/features.*specs.*care.*description/);
  });
});
