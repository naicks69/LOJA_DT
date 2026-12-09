import type { Brand, BrandSlug } from "@/types/catalog";

/**
 * As 17 marcas DT Eyewear, na ordem definida pela gerência.
 * Cada recorte vem de uma fotografia real (assets-originais/fotos-marcas),
 * gerado por scripts/recortar-marcas.py — veja docs/ANALISE-E-PLANO.md.
 */
const raw: Array<Omit<Brand, "order" | "tile" | "photo">> = [
  { slug: "dt-eyewear", name: "DT EYEWEAR", tileAlt: "Canto da armação DT Eyewear em acetato verde translúcido com rebite em diamante e logo DT na haste", photoAlt: "Armação DT Eyewear em acetato verde translúcido, vista frontal" },
  { slug: "vdt", name: "VDT", tileAlt: "Dobradiça metálica e haste bordô da armação VDT", photoAlt: "Armação VDT metálica dourada, vista frontal" },
  { slug: "icon", name: "ICON", tileAlt: "Haste trançada metálica com logo Icon na armação translúcida", photoAlt: "Armação ICON em acetato translúcido fumê, vista frontal" },
  { slug: "vdt-gold", name: "VDT GOLD", tileAlt: "Canto browline preto e haste com frisos vermelhos da armação VDT Gold", photoAlt: "Armação VDT Gold browline preta e dourada, vista frontal" },
  { slug: "icon-clipon", name: "ICON CLIPON", tileAlt: "Clip solar sobre a armação tartaruga com placa rosa Icon na haste", photoAlt: "Armação ICON Clipon tartaruga com clip solar sobreposto" },
  { slug: "vdt-gold-clipon", name: "VDT GOLD CLIPON", tileAlt: "Clip solar marrom com gravação VdT GOLD sobre armação metálica", photoAlt: "Armação VDT Gold Clipon com clip solar marrom" },
  { slug: "bee", name: "BEE", tileAlt: "Dobradiça e logo Bee na haste texturizada da armação preta", photoAlt: "Armação Bee preta, vista frontal" },
  { slug: "vdt-kids", name: "VDT KIDS", tileAlt: "Armação infantil translúcida rosada com ponteira de silicone rosa", photoAlt: "Armação VDT Kids translúcida rosada, vista frontal" },
  { slug: "maiara-e-maiarisa", name: "MAIARA E MAIARISA", tileAlt: "Canto da armação metálica com fio bordô no aro superior", photoAlt: "Armação Maiara e Maiarisa metálica, vista lateral" },
  { slug: "rio", name: "RIO", tileAlt: "Barras douradas e logo Rio na haste preta", photoAlt: "Óculos Rio em acetato preto com lentes escuras, vista frontal" },
  { slug: "vdt-solar", name: "VDT SOLAR", tileAlt: "Ornamento dourado cravejado na haste dos óculos VDT Solar", photoAlt: "Óculos VDT Solar em acetato rosado translúcido com lentes escuras" },
  { slug: "vdt-plus", name: "VDT+", tileAlt: "Canto da armação VDT+ com rebites duplos e adesivo +2.00 na lente", photoAlt: "Armação VDT+ marrom escura, vista lateral" },
  { slug: "vdt-kids-solar", name: "VDT KIDS SOLAR", tileAlt: "Emblema redondo na haste dos óculos VDT Kids Solar espelhados", photoAlt: "Óculos VDT Kids Solar com lente única espelhada" },
  { slug: "dtrack", name: "DTRACK", tileAlt: "Lente espelhada azul e logo DTRACK na haste esportiva preta", photoAlt: "Óculos esportivos DTRACK com lentes espelhadas azuis" },
  { slug: "vdt-teens", name: "VDT TEENS", tileAlt: "Dobradiça metálica fina da armação VDT Teens", photoAlt: "Armação VDT Teens metálica dourada, vista lateral" },
  { slug: "vdt-titanio", name: "VDT TITANIO", tileAlt: "Frente tartaruga e haste metálica da armação VDT Titanio", photoAlt: "Armação VDT Titanio tartaruga, vista frontal" },
  { slug: "oculos-de-seguranca", name: "ÓCULOS DE SEGURANÇA", tileAlt: "Protetor lateral transparente e haste preta dos óculos de segurança", photoAlt: "Óculos de segurança transparentes, vista frontal" },
];

export const brands: Brand[] = raw.map((b, i) => ({
  ...b,
  order: i + 1,
  tile: `/media/marcas/${b.slug}.webp`,
  photo: `/media/marcas/${b.slug}-completa.webp`,
}));

const bySlug = new Map(brands.map((b) => [b.slug, b]));

export function getBrand(slug: string): Brand | undefined {
  return bySlug.get(slug as BrandSlug);
}

export function brandName(slug: BrandSlug): string {
  return bySlug.get(slug)?.name ?? slug;
}

export const brandSlugs = brands.map((b) => b.slug);
