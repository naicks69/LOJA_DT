import { describe, expect, it } from "vitest";
import { monoColors } from "./media";

describe("Coleção Fotossensível: teste virtual da lente", () => {
  it("cada cor tem um trecho de lente clara → escura dentro do próprio filme", () => {
    for (const c of monoColors) {
      expect(c.lensTest.from, c.id).toBeGreaterThanOrEqual(0);
      expect(c.lensTest.to, c.id).toBeLessThanOrEqual(c.duration);
      // Trecho curto o bastante para a linha mostrar a mudança, longo o bastante para não "pular"
      const span = c.lensTest.to - c.lensTest.from;
      expect(span, c.id).toBeGreaterThanOrEqual(2);
      expect(span, c.id).toBeLessThanOrEqual(4);
    }
  });
});
