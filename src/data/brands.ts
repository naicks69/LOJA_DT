import type { Brand, BrandSlug } from "@/types/catalog";
import { brandFiles } from "./brand-files.ts";

/**
 * As 17 marcas da DT Log, na ordem definida pela gerência.
 * Cada recorte vem de uma fotografia real (assets-originais/fotos-marcas),
 * gerado por scripts/recortar-marcas.py no mesmo padrão para todas: o canto
 * da armação, de frente, com a mesma altura no quadro — veja docs/ANALISE-E-PLANO.md.
 */
const raw: Array<Omit<Brand, "order" | "tile" | "photo">> = [
  { slug: "dt-eyewear", name: "DT EYEWEAR", tileAlt: "Canto da armação DT Eyewear verde translúcida, vista de frente", photoAlt: "Armação DT Eyewear em acetato verde translúcido, vista frontal" },
  { slug: "vdt", name: "VDT", tileAlt: "Canto da armação VDT metálica dourada, vista de frente, com a haste bordô ao fundo", photoAlt: "Armação VDT metálica dourada, vista frontal" },
  { slug: "icon", name: "ICON", tileAlt: "Canto da armação ICON translúcida fumê, vista de frente", photoAlt: "Armação ICON em acetato translúcido fumê, vista frontal" },
  { slug: "vdt-gold", name: "VDT GOLD", tileAlt: "Canto browline preto e dourado da armação VDT Gold, vista de frente", photoAlt: "Armação VDT Gold browline preta e dourada, vista frontal" },
  { slug: "icon-clipon", name: "ICON CLIPON", tileAlt: "Canto da armação ICON Clipon tartaruga com o clip solar de lente escura logo acima, mostrando as duas peças", photoAlt: "Armação ICON Clipon tartaruga com clip solar sobreposto" },
  { slug: "vdt-gold-clipon", name: "VDT GOLD CLIPON", tileAlt: "Canto da armação VDT Gold Clipon preta com o clip solar de lente marrom logo acima, mostrando as duas peças", photoAlt: "Armação VDT Gold Clipon com clip solar marrom" },
  { slug: "bee", name: "BEE", tileAlt: "Canto da armação Bee preta, vista de frente", photoAlt: "Armação Bee preta, vista frontal" },
  { slug: "vdt-kids", name: "VDT KIDS", tileAlt: "Canto da armação infantil VDT Kids translúcida rosada, com a ponteira rosa ao fundo", photoAlt: "Armação VDT Kids translúcida rosada, vista frontal" },
  { slug: "maiara-e-maiarisa", name: "MAIARA E MAIARISA", tileAlt: "Canto da armação metálica dourada Maiara e Maiarisa, vista de frente", photoAlt: "Armação Maiara e Maiarisa metálica dourada, vista frontal" },
  { slug: "rio", name: "RIO", tileAlt: "Canto dos óculos Rio pretos com lente degradê azul, vista de frente", photoAlt: "Óculos Rio pretos com lentes degradê azuis, vista frontal" },
  { slug: "vdt-solar", name: "VDT SOLAR", tileAlt: "Canto dos óculos VDT Solar rosados translúcidos com lente escura, vista de frente", photoAlt: "Óculos VDT Solar em acetato rosado translúcido com lentes escuras" },
  { slug: "vdt-plus", name: "VDT+", tileAlt: "Canto da armação VDT+ marrom escura com rebites duplos, vista de frente", photoAlt: "Armação VDT+ marrom escura, vista lateral" },
  { slug: "vdt-kids-solar", name: "VDT KIDS SOLAR", tileAlt: "Canto dos óculos VDT Kids Solar prateados com lente única espelhada", photoAlt: "Óculos VDT Kids Solar com lente única espelhada" },
  { slug: "dtrack", name: "DTRACK", tileAlt: "Canto dos óculos esportivos DTRACK brancos com lente espelhada prata", photoAlt: "Óculos esportivos DTRACK brancos com lente espelhada prata, vista frontal" },
  { slug: "vdt-teens", name: "VDT TEENS", tileAlt: "Canto da armação VDT Teens com aro marrom-claro e dobradiça dourada, vista de frente", photoAlt: "Armação VDT Teens metálica com aro marrom-claro e ponte dourada, vista frontal" },
  { slug: "vdt-titanio", name: "VDT TITANIO", tileAlt: "Canto da armação VDT Titanio tartaruga com detalhe metálico, vista de frente", photoAlt: "Armação VDT Titanio tartaruga, vista frontal" },
  { slug: "oculos-de-seguranca", name: "ÓCULOS DE SEGURANÇA", tileAlt: "Canto dos óculos de segurança transparentes, vista de frente", photoAlt: "Óculos de segurança transparentes, vista frontal" },
];

export const brands: Brand[] = raw.map((b, i) => ({
  ...b,
  order: i + 1,
  tile: brandFiles[b.slug].tile,
  photo: brandFiles[b.slug].photo,
}));

const bySlug = new Map(brands.map((b) => [b.slug, b]));

export function getBrand(slug: string): Brand | undefined {
  return bySlug.get(slug as BrandSlug);
}

export function brandName(slug: BrandSlug): string {
  return bySlug.get(slug)?.name ?? slug;
}

export const brandSlugs = brands.map((b) => b.slug);
