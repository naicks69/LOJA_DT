import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { highlightSlots } from "@/data/highlights";

describe("destaques", () => {
  it("cada destaque tem a foto da armação e a da Tina, com descrição, e os arquivos existem", () => {
    expect(highlightSlots.length).toBeGreaterThan(0);
    for (const s of highlightSlots) {
      for (const img of [s.frame, s.tina]) {
        expect(img).toBeDefined();
        expect(img!.src).toMatch(/^\/media\/destaques\/destaque-\d+-(armacao|tina)-[0-9a-f]{8}\.(webp|jpg)$/);
        expect(img!.alt.trim()).not.toBe("");
        expect(existsSync(`public${img!.src}`)).toBe(true);
      }
    }
  });
});
