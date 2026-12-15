import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import imageLoader, { avifLoader, temAvif, variantPath } from "./image-loader";
import { imageVariants, imageVariantsAvif } from "@/data/image-variants";

const pub = (url: string) => join(process.cwd(), "public", url);

describe("image-loader", () => {
  it("todas as versões do manifesto existem em public/", () => {
    for (const [src, list] of Object.entries(imageVariants)) {
      expect(existsSync(pub(src)), src).toBe(true);
      for (const [w, hash] of list) expect(existsSync(pub(variantPath(src, w, hash))), `${src} @${w}`).toBe(true);
    }
  });

  it("escolhe a menor versão com pelo menos a largura pedida", () => {
    const src = "/media/destaques/destaque-1-armacao-7742aab9.webp";
    expect(imageLoader({ src, width: 640 })).toMatch(/^\/media\/destaques\/_v\/destaque-1-armacao-7742aab9-640-[0-9a-f]{8}\.webp$/);
    expect(imageLoader({ src, width: 700 })).toMatch(/-1080-[0-9a-f]{8}\.webp$/);
  });

  it("acima da maior versão: original WebP, ou a versão WebP do tamanho original de um JPG", () => {
    expect(imageLoader({ src: "/media/destaques/destaque-1-armacao-7742aab9.webp", width: 1920 })).toBe(
      "/media/destaques/destaque-1-armacao-7742aab9.webp",
    );
    expect(imageLoader({ src: "/media/destaques/destaque-1-tina-09181bab.jpg", width: 1920 })).toMatch(/-901-[0-9a-f]{8}\.webp$/);
  });

  it("foto sem versões volta como está", () => {
    expect(imageLoader({ src: "/qualquer/coisa.png", width: 640 })).toBe("/qualquer/coisa.png");
  });

  it("nenhum loader aponta para a otimização no servidor", () => {
    for (const src of Object.keys(imageVariants)) expect(imageLoader({ src, width: 640 })).not.toContain("/_next/image");
  });

  it("todas as versões AVIF do manifesto existem e só existem para fotos com WebP", () => {
    for (const [src, list] of Object.entries(imageVariantsAvif)) {
      expect(imageVariants[src]?.length, src).toBeGreaterThan(0);
      for (const [w, hash] of list) expect(existsSync(pub(variantPath(src, w, hash, "avif"))), `${src} @${w}`).toBe(true);
    }
  });

  it("AVIF: escolhe a menor versão com pelo menos a largura pedida, ou a maior", () => {
    const [src, list] = Object.entries(imageVariantsAvif).find(([, l]) => l.length > 1) ?? [];
    if (!src || !list) return; // sem versões AVIF geradas, o componente Foto usa só WebP
    expect(temAvif(src)).toBe(true);
    const [menor, maior] = [list[0], list[list.length - 1]];
    expect(avifLoader({ src, width: 1 })).toBe(variantPath(src, menor[0], menor[1], "avif"));
    expect(avifLoader({ src, width: 99999 })).toBe(variantPath(src, maior[0], maior[1], "avif"));
    expect(avifLoader({ src, width: menor[0] + 1 })).toBe(variantPath(src, list[1][0], list[1][1], "avif"));
  });

  it("AVIF: foto sem versões AVIF cai no WebP", () => {
    expect(temAvif("/qualquer/coisa.png")).toBe(false);
    expect(avifLoader({ src: "/qualquer/coisa.png", width: 640 })).toBe("/qualquer/coisa.png");
  });
});
