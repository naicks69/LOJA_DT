import type { BrandSlug, CategorySlug, ColorFamily, Product } from "@/types/catalog";
import { colorFamilies } from "./categories";

/**
 * ITENS DE DEMONSTRAÇÃO — exibidos somente quando o visitante ativa
 * "Visualizar estrutura" no catálogo (/armacoes?demonstracao=1).
 * Não são produtos: não têm fotos de óculos, preço ou estoque e não podem
 * ser comprados. Servem para visualizar grade, filtros e página de produto
 * antes da chegada do catálogo real (fase 2).
 */
const plan: Array<[BrandSlug, CategorySlug[], ColorFamily[]]> = [
  ["dt-eyewear", ["grau"], ["verde", "cristal"]],
  ["icon", ["grau"], ["tartaruga", "nude"]],
  ["vdt-solar", ["solar"], ["nude", "preto"]],
  ["icon-clipon", ["clip-on", "grau"], ["tartaruga"]],
  ["vdt-kids", ["infantil", "grau"], ["rosa", "cristal"]],
  ["dtrack", ["esportivo", "solar"], ["preto", "azul"]],
  ["vdt-gold", ["grau"], ["preto", "dourado"]],
  ["vdt-teens", ["teens", "grau"], ["dourado"]],
  ["vdt-plus", ["leitura"], ["marrom"]],
  ["oculos-de-seguranca", ["seguranca"], ["cristal"]],
  ["rio", ["solar"], ["preto"]],
  ["vdt-titanio", ["grau"], ["tartaruga", "dourado"]],
];

const swatch = (f: ColorFamily) => colorFamilies.find((c) => c.slug === f)?.swatch ?? "#999";

export const demoProducts: Product[] = plan.map(([brand, cats, fams], i) => {
  const n = String(i + 1).padStart(2, "0");
  return {
    id: `demo-${n}`,
    code: `DEMO-${n}`,
    slug: `demonstracao-${n}`,
    name: `Item de demonstração ${n}`,
    brand,
    categories: cats,
    price: null,
    description:
      "Texto de demonstração. Nesta área entra a descrição real do produto, enviada junto com a relação de produtos na fase 2.",
    features: ["Característica real do produto (fase 2)", "Outra característica comprovada (fase 2)"],
    frame: { material: "A definir", formato: "A definir", aro: "A definir", medidas: {} },
    lens: { tipo: "A definir" },
    colors: fams.map((f, j) => ({
      id: `${n}-${f}`,
      name: `Cor ${j + 1} (demonstração)`,
      hex: swatch(f),
      family: f,
    })),
    images: [],
    variants: fams.map((f, j) => ({ sku: `DEMO-${n}-${j + 1}`, colorId: `${n}-${f}`, available: true, stock: null })),
    availability: "indisponivel",
    isLaunch: i < 3,
    demo: true,
  } satisfies Product;
});

export function getDemoProduct(slug: string): Product | undefined {
  return demoProducts.find((p) => p.slug === slug);
}
