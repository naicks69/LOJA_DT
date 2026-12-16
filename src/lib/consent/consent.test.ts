import { describe, expect, it } from "vitest";
import { CATEGORIAS, CHAVE_REGISTRO, HISTORICO_MAX, SCRIPT_AVISO_RESPONDIDO, VALIDADE_DIAS, VERSAO_POLITICA } from "./config";
import { NENHUMA, TODAS, escolhasEfetivas, lerRegistro, precisaPerguntar, registrar, revogadas } from "./registro";
import { INTEGRACOES, integracoesPermitidas, type Integracao } from "./integracoes";
import { INFO, LOJA, pendencias } from "@/data/empresa";

const T0 = new Date("2026-12-14T12:00:00Z");
const dias = (n: number) => new Date(T0.getTime() + n * 86_400_000);

describe("registro de consentimento", () => {
  it("sem registro: pergunta e não libera nada opcional", () => {
    expect(precisaPerguntar(null, T0)).toBe(true);
    expect(escolhasEfetivas(null, T0)).toEqual(NENHUMA);
  });

  it("categorias opcionais existem e só a de necessários é obrigatória", () => {
    expect(CATEGORIAS.map((c) => c.id)).toEqual(["necessarios", "analise", "marketing"]);
    expect(CATEGORIAS.filter((c) => c.obrigatoria).map((c) => c.id)).toEqual(["necessarios"]);
  });

  it("registra escolha com data, versão, método e histórico", () => {
    const r = registrar(null, { analise: true, marketing: false }, "personalizado", T0);
    expect(r.versaoPolitica).toBe(VERSAO_POLITICA);
    expect(r.criadoEm).toBe(T0.toISOString());
    expect(r.metodo).toBe("personalizado");
    expect(r.historico).toHaveLength(1);
    expect(precisaPerguntar(r, T0)).toBe(false);
    expect(escolhasEfetivas(r, T0)).toEqual({ analise: true, marketing: false });
  });

  it("atualização mantém id e data de criação e acumula histórico (com limite)", () => {
    let r = registrar(null, TODAS, "aceitar-todos", T0);
    const id = r.id;
    for (let i = 1; i <= HISTORICO_MAX + 5; i++) r = registrar(r, NENHUMA, "revogacao", dias(i));
    expect(r.id).toBe(id);
    expect(r.criadoEm).toBe(T0.toISOString());
    expect(r.historico).toHaveLength(HISTORICO_MAX);
    expect(r.escolhas).toEqual(NENHUMA);
  });

  it("vence depois do prazo: pergunta de novo e não libera nada", () => {
    const r = registrar(null, TODAS, "aceitar-todos", T0);
    expect(precisaPerguntar(r, dias(VALIDADE_DIAS - 1))).toBe(false);
    expect(precisaPerguntar(r, dias(VALIDADE_DIAS + 1))).toBe(true);
    expect(escolhasEfetivas(r, dias(VALIDADE_DIAS + 1))).toEqual(NENHUMA);
  });

  it("registro de outra versão da política não vale", () => {
    const r = { ...registrar(null, TODAS, "aceitar-todos", T0), versaoPolitica: VERSAO_POLITICA - 1 };
    expect(precisaPerguntar(r, T0)).toBe(true);
    expect(escolhasEfetivas(r, T0)).toEqual(NENHUMA);
  });

  it("lê de volta o que grava e descarta conteúdo inválido", () => {
    const r = registrar(null, { analise: false, marketing: true }, "personalizado", T0);
    expect(lerRegistro(JSON.stringify(r))).toEqual(r);
    expect(lerRegistro(null)).toBeNull();
    expect(lerRegistro("{quebrado")).toBeNull();
    expect(lerRegistro(JSON.stringify({ ...r, escolhas: { analise: "sim" } }))).toBeNull();
    expect(lerRegistro(JSON.stringify({ ...r, metodo: "outro" }))).toBeNull();
    expect(lerRegistro(JSON.stringify({ ...r, formato: 2 }))).toBeNull();
  });

  it("detecta revogação", () => {
    expect(revogadas(TODAS, NENHUMA)).toEqual(["analise", "marketing"]);
    expect(revogadas({ analise: true, marketing: false }, { analise: true, marketing: true })).toEqual([]);
  });
});

describe("integrações opcionais", () => {
  const exemplo: Integracao[] = [
    { id: "a", nome: "A", fornecedor: "X", categoria: "analise", finalidade: "", cookies: [], apagarAoRevogar: [], politica: "", scripts: [] },
    { id: "m", nome: "M", fornecedor: "Y", categoria: "marketing", finalidade: "", cookies: [], apagarAoRevogar: [], politica: "", scripts: [] },
  ];

  it("nada roda sem consentimento ou com recusa", () => {
    expect(integracoesPermitidas(NENHUMA, exemplo)).toEqual([]);
  });

  it("cada ferramenta só roda com a sua categoria", () => {
    expect(integracoesPermitidas({ analise: true, marketing: false }, exemplo).map((i) => i.id)).toEqual(["a"]);
    expect(integracoesPermitidas({ analise: false, marketing: true }, exemplo).map((i) => i.id)).toEqual(["m"]);
    expect(integracoesPermitidas(TODAS, exemplo)).toHaveLength(2);
  });

  it("sem IDs configurados no ambiente, nenhuma ferramenta existe", () => {
    if (!process.env.NEXT_PUBLIC_GA4_ID && !process.env.NEXT_PUBLIC_META_PIXEL_ID) expect(INTEGRACOES).toEqual([]);
  });
});

describe("informações da empresa", () => {
  it("campos pendentes são os sem valor; os conhecidos vêm do site", () => {
    const ids = pendencias().map((p) => p.id);
    expect(ids).toContain("razaoSocial");
    expect(ids).not.toContain("cnpj");
    expect(INFO.cnpj.valor).toBe("46.366.685/0001-95");
    expect(ids).not.toContain("telefone");
    expect(INFO.telefone.valor).toBe("(11) 91565-2523");
  });

  it("loja sem assinaturas: nada de renovação", () => {
    expect(LOJA.assinaturas).toBe(false);
  });
});

describe("script do <head> que esconde o aviso de quem já respondeu", () => {
  /** Roda o script com um armazenamento e um relógio de mentira; devolve se marcou o <html>. */
  function rodar(guardado: string | null, agora: Date, quebrarArmazenamento = false): boolean {
    const classes = new Set<string>();
    const localStorage = {
      getItem: (k: string) => {
        if (quebrarArmazenamento) throw new Error("bloqueado");
        return k === CHAVE_REGISTRO ? guardado : null;
      },
    };
    const document = { documentElement: { classList: { add: (c: string) => classes.add(c) } } };
    const DateFalso = Object.assign(function () {}, { now: () => agora.getTime(), parse: Date.parse });
    new Function("localStorage", "document", "Date", SCRIPT_AVISO_RESPONDIDO)(localStorage, document, DateFalso);
    return classes.has("consentimento-respondido");
  }

  it("concorda com precisaPerguntar nos casos de sempre", () => {
    const r = registrar(null, { ...NENHUMA }, "recusar-nao-essenciais", T0);
    const casos: [string | null, Date][] = [
      [null, T0],
      [JSON.stringify(r), T0],
      [JSON.stringify(r), dias(VALIDADE_DIAS - 1)],
      [JSON.stringify(r), dias(VALIDADE_DIAS + 1)],
      [JSON.stringify({ ...r, versaoPolitica: VERSAO_POLITICA + 1 }), T0],
      ["{isto não é json", T0],
    ];
    for (const [guardado, agora] of casos) {
      expect(rodar(guardado, agora)).toBe(!precisaPerguntar(lerRegistro(guardado), agora));
    }
  });

  it("armazenamento bloqueado: não marca nada (o aviso aparece)", () => {
    const r = registrar(null, { ...TODAS }, "aceitar-todos", T0);
    expect(rodar(JSON.stringify(r), T0, true)).toBe(false);
  });
});
