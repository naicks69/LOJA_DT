import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { suppliers } from "./suppliers";
import { whatsappLink } from "@/lib/site";

describe("fornecedores homologados", () => {
  it("tem os 6 fornecedores da planilha, sem repetição", () => {
    expect(suppliers.map((s) => s.slug)).toEqual(["luxottica", "robsol", "marchon", "hb", "go-eyewear", "safilo"]);
  });

  it("cada logo existe em public/ e tem texto alternativo", () => {
    for (const s of suppliers) {
      expect(s.logo.src).toMatch(/^\/media\/fornecedores\/[a-z-]+-[0-9a-f]{8}\.(svg|png|webp)$/);
      expect(existsSync(`public${s.logo.src}`)).toBe(true);
      expect(s.logo.alt.length).toBeGreaterThan(3);
    }
  });

  it("todo fornecedor tem grifes, condições e um jeito de pedir", () => {
    for (const s of suppliers) {
      expect(s.grifes.length).toBeGreaterThan(0);
      expect(s.howToOrder.length).toBeGreaterThan(0);
      expect(s.howToOrder.every((step) => step.endsWith("."))).toBe(true);
      expect(s.minimumOrder.items.length).toBeGreaterThan(0);
      expect(s.payment).toBeTruthy();
      // Ou a loja pede o cadastro na plataforma, ou pede o catálogo — sempre pela DT Log
      expect(s.site || s.whatsapp).toBeTruthy();
      if (s.site) {
        expect(s.site.href).toMatch(/^https:\/\//);
        expect(s.site.signupMessage).toMatch(/cadastro da minha loja/);
      }
      if (s.whatsapp) expect(s.whatsapp.message.length).toBeGreaterThan(10);
    }
  });

  it("pedido mínimo grife a grife: cada linha é uma grife do fornecedor (fora o grupo 'Demais grifes')", () => {
    for (const s of suppliers) {
      for (const item of s.minimumOrder.items) {
        if (item.label === "Demais grifes") continue;
        expect(s.grifes).toContain(item.label);
      }
    }
    // Onde o mínimo é igual para todas, todas as grifes aparecem
    for (const slug of ["robsol", "marchon", "go-eyewear", "safilo"]) {
      const s = suppliers.find((x) => x.slug === slug)!;
      expect(s.minimumOrder.items.map((i) => i.label)).toEqual(s.grifes);
    }
  });

  it("só Luxottica, Marchon e HB têm plataforma própria", () => {
    expect(suppliers.filter((s) => s.site).map((s) => s.slug)).toEqual(["luxottica", "marchon", "hb"]);
  });

  it("o link do WhatsApp leva a mensagem codificada", () => {
    expect(whatsappLink("Olá! Catálogo da Safilo")).toBe(
      "https://wa.me/5511915652523?text=Ol%C3%A1!%20Cat%C3%A1logo%20da%20Safilo",
    );
    expect(whatsappLink()).toBe("https://wa.me/5511915652523");
  });
});
