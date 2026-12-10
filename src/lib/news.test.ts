import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { news } from "@/data/news";
import type { NewsItem } from "@/types/news";
import { formatDateLong, formatDateShort, todayISO } from "@/lib/format";
import { getPublishedNews, isExpired, newsHref } from "@/lib/news";

const sample: NewsItem[] = [
  { slug: "antiga", kind: "noticia", date: "2026-11-01", title: "Antiga", summary: "." },
  { slug: "recente", kind: "noticia", date: "2026-12-05", title: "Recente", summary: ".", body: ["Texto."] },
  { slug: "agendada", kind: "noticia", date: "2026-12-20", title: "Agendada", summary: "." },
  { slug: "promo-vale", kind: "promocao", date: "2026-12-01", validUntil: "2026-12-10", title: "Vale", summary: "." },
  { slug: "promo-venceu", kind: "promocao", date: "2026-11-01", validUntil: "2026-12-09", title: "Venceu", summary: "." },
];

describe("novidades", () => {
  it("mostra só o que já começou e ainda vale, do mais recente ao mais antigo", () => {
    expect(getPublishedNews("2026-12-10", sample).map((n) => n.slug)).toEqual(["recente", "promo-vale", "antiga"]);
  });

  it("promoção vale até o último dia, inclusive, e sai no dia seguinte", () => {
    const promo = sample[3];
    expect(isExpired(promo, "2026-12-10")).toBe(false);
    expect(isExpired(promo, "2026-12-11")).toBe(true);
    expect(getPublishedNews("2026-12-11", sample).map((n) => n.slug)).not.toContain("promo-vale");
  });

  it("item agendado aparece a partir do dia marcado", () => {
    expect(getPublishedNews("2026-12-19", sample).map((n) => n.slug)).not.toContain("agendada");
    expect(getPublishedNews("2026-12-20", sample).map((n) => n.slug)).toContain("agendada");
  });

  it("card abre a página própria só quando há texto completo", () => {
    expect(newsHref(sample[1])).toBe("/novidades/recente");
    expect(newsHref(sample[0])).toBeUndefined();
  });

  it("formata datas em português sem trocar de dia por fuso", () => {
    expect(formatDateLong("2026-12-10")).toBe("10 de dezembro de 2026");
    expect(formatDateShort("2026-01-01")).toBe("01/01/2026");
    // 01h UTC do dia 11 ainda é dia 10 em Brasília
    expect(todayISO(new Date("2026-12-11T01:00:00Z"))).toBe("2026-12-10");
  });

  it("dados publicados são válidos (nada inventado entra sem os campos certos)", () => {
    const slugs = new Set<string>();
    const iso = /^\d{4}-\d{2}-\d{2}$/;
    for (const n of news) {
      expect(slugs.has(n.slug)).toBe(false);
      slugs.add(n.slug);
      expect(n.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(n.date).toMatch(iso);
      expect(n.title.trim()).not.toBe("");
      expect(n.summary.trim()).not.toBe("");
      if (n.kind === "promocao") {
        expect(n.validUntil).toMatch(iso);
        expect(n.validUntil >= n.date).toBe(true);
      }
      if (n.image) {
        expect(n.image.src).toMatch(/^\/media\/novidades\//);
        expect(n.image.alt.trim()).not.toBe("");
        expect(existsSync(`public${n.image.src}`)).toBe(true);
      }
    }
  });
});
