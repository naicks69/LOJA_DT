import { describe, expect, it } from "vitest";
import { escolherFormato, fonteDoVideo } from "./formato";

const bom = { supported: true, smooth: true, powerEfficient: true };

describe("formato dos filmes", () => {
  it("usa H.264 quando o navegador não garante o AV1", () => {
    expect(escolherFormato({ podeTocar: "", toque: false })).toBe("h264");
    expect(escolherFormato({ podeTocar: "maybe", toque: false, info: bom })).toBe("h264");
  });

  it("no computador, aceita AV1 que toca sem engasgar, mesmo sem hardware dedicado", () => {
    expect(escolherFormato({ podeTocar: "probably", toque: false, info: { ...bom, powerEfficient: false } })).toBe("av1");
    expect(escolherFormato({ podeTocar: "probably", toque: false, info: { ...bom, smooth: false } })).toBe("h264");
    expect(escolherFormato({ podeTocar: "probably", toque: false, info: null })).toBe("av1");
  });

  it("no celular e no tablet, só AV1 decodificado em hardware (bateria)", () => {
    expect(escolherFormato({ podeTocar: "probably", toque: true, info: bom })).toBe("av1");
    expect(escolherFormato({ podeTocar: "probably", toque: true, info: { ...bom, powerEfficient: false } })).toBe("h264");
    expect(escolherFormato({ podeTocar: "probably", toque: true, info: null })).toBe("h264");
  });

  it("troca o endereço só quando existe a versão AV1, ignorando a versão na consulta", () => {
    const mapa = { "/media/a/filme.mp4": "/media/a/filme-av1-1234abcd.mp4" };
    expect(fonteDoVideo("/media/a/filme.mp4?v=9", "av1", mapa)).toBe("/media/a/filme-av1-1234abcd.mp4");
    expect(fonteDoVideo("/media/a/outro.mp4", "av1", mapa)).toBe("/media/a/outro.mp4");
    expect(fonteDoVideo("/media/a/filme.mp4?v=9", "h264", mapa)).toBe("/media/a/filme.mp4?v=9");
    expect(fonteDoVideo("/media/a/filme.mp4", null, mapa)).toBeUndefined();
  });
});
