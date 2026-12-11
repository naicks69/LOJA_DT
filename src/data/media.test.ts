import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { monoColors } from "./media";

const files = (base: string) => readdirSync(join(process.cwd(), "public", base)).sort();

describe("Coleção Fotossensível: teste virtual da lente", () => {
  it("cada cor tem um trecho de lente clara → escura dentro do próprio filme", () => {
    for (const c of monoColors) {
      expect(c.lensTest.from, c.id).toBeGreaterThanOrEqual(0);
      expect(c.lensTest.to, c.id).toBeLessThanOrEqual(c.duration);
      const span = c.lensTest.to - c.lensTest.from;
      expect(span, c.id).toBeGreaterThanOrEqual(2);
      expect(span, c.id).toBeLessThanOrEqual(4);
    }
  });

  it("os quadros existem: 00.webp … na quantidade do mapa, ~12 por segundo do trecho", () => {
    for (const c of monoColors) {
      for (const set of [c.lensTest.frames, c.lensTest.framesMobile]) {
        const list = files(set.base);
        expect(list.length, set.base).toBe(set.count);
        expect(list[0]).toBe("00.webp");
        expect(list.at(-1)).toBe(`${String(set.count - 1).padStart(2, "0")}.webp`);
        expect(Math.abs(set.count - (c.lensTest.to - c.lensTest.from) * 12), set.base).toBeLessThanOrEqual(2);
      }
    }
  });
});
