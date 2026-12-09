/**
 * Modelo de dados do catálogo DT Eyewear.
 *
 * Fase 1: a estrutura está pronta, mas nenhum produto foi cadastrado.
 * Fase 2: preencher `src/data/catalog/products.json` seguindo estes tipos.
 * Todos os campos opcionais só aparecem na interface quando informados —
 * nada é exibido "por padrão" ou inventado.
 */

export type BrandSlug =
  | "dt-eyewear"
  | "vdt"
  | "icon"
  | "vdt-gold"
  | "icon-clipon"
  | "vdt-gold-clipon"
  | "bee"
  | "vdt-kids"
  | "maiara-e-maiarisa"
  | "rio"
  | "vdt-solar"
  | "vdt-plus"
  | "vdt-kids-solar"
  | "dtrack"
  | "vdt-teens"
  | "vdt-titanio"
  | "oculos-de-seguranca";

export interface Brand {
  slug: BrandSlug;
  /** Nome exatamente como a marca é comercializada. */
  name: string;
  /** Ordem de exibição na vitrine. */
  order: number;
  /** Recorte 4:5 do "cantinho" da armação (vitrine "Compre por marca"). */
  tile: string;
  /** Fotografia inteira usada na página da marca. */
  photo: string;
  /** Texto alternativo descrevendo o detalhe visível no recorte. */
  tileAlt: string;
  photoAlt: string;
}

export type CategorySlug =
  | "grau"
  | "solar"
  | "clip-on"
  | "infantil"
  | "teens"
  | "esportivo"
  | "leitura"
  | "seguranca";

export interface Category {
  slug: CategorySlug;
  name: string;
}

export type ColorFamily =
  | "preto"
  | "cristal"
  | "cinza"
  | "tartaruga"
  | "marrom"
  | "dourado"
  | "prateado"
  | "bordo"
  | "vermelho"
  | "rosa"
  | "lilas"
  | "azul"
  | "verde"
  | "nude"
  | "multicolor";

export interface ColorFamilyInfo {
  slug: ColorFamily;
  name: string;
  /** Cor de referência do filtro (amostra), não a cor exata do produto. */
  swatch: string;
}

export interface ProductImage {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  /** packshot = produto isolado; detalhe = close; modelo = alguém usando. */
  kind?: "packshot" | "detalhe" | "modelo";
}

export interface ProductColor {
  id: string;
  /** Nome comercial da cor (ex.: "Havana rajado"). */
  name: string;
  /** Cor para a amostra (swatch). */
  hex: string;
  family: ColorFamily;
  /** Fotos específicas desta cor; se ausente, usa `Product.images`. */
  images?: ProductImage[];
}

export interface ProductVariant {
  sku: string;
  colorId: string;
  size?: string;
  /** Preço específico da variação (sobrepõe `Product.price`). */
  price?: number | null;
  /** `null` = estoque não informado/controlado externamente. */
  stock?: number | null;
  available: boolean;
}

export interface FrameDetails {
  material?: string;
  formato?: string;
  aro?: string;
  medidas?: { lente?: number; ponte?: number; haste?: number; altura?: number };
  peso?: string;
}

export interface LensDetails {
  tipo?: string;
  tratamentos?: string[];
  protecao?: string;
  polarizada?: boolean;
  fotossensivel?: boolean;
}

export type Availability = "disponivel" | "sob-encomenda" | "indisponivel";

export interface Product {
  id: string;
  /** Código/referência interna. */
  code: string;
  slug: string;
  name: string;
  brand: BrandSlug;
  categories: CategorySlug[];
  collection?: string;
  gender?: "feminino" | "masculino" | "unissex" | "infantil";
  /** Preço em reais. `null` enquanto não houver preço definido. */
  price: number | null;
  compareAtPrice?: number | null;
  description?: string;
  features?: string[];
  frame?: FrameDetails;
  lens?: LensDetails;
  colors: ProductColor[];
  images: ProductImage[];
  variants: ProductVariant[];
  availability: Availability;
  stock?: number | null;
  isLaunch?: boolean;
  launchedAt?: string;
  tags?: string[];
  /** Fotografia da Tina usando EXATAMENTE este produto (lançamentos). */
  tina?: ProductImage;
  /** Item de demonstração da estrutura — nunca vendável. */
  demo?: boolean;
}

export type SortKey = "relevancia" | "lancamentos" | "menor-preco" | "maior-preco" | "nome";

export interface CatalogQuery {
  q?: string;
  brands?: BrandSlug[];
  categories?: CategorySlug[];
  colors?: ColorFamily[];
  priceMin?: number;
  priceMax?: number;
  onlyAvailable?: boolean;
  sort?: SortKey;
}

export interface FacetCount<T extends string> {
  value: T;
  count: number;
}
