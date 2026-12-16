/**
 * Modelo de dados do catálogo DT Log.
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

/**
 * Categorias que ainda não têm marca, fotos nem produtos (pedido da DT Log, 2026-12-11).
 * Já aparecem no catálogo para receber os produtos quando o material chegar.
 */
export type NewCategorySlug = "essencia" | "acessorios" | "elo" | "vew";

/**
 * Categoria do catálogo. Desde 2026-12-11 as categorias são as próprias marcas da DT Log
 * (em vez de "Armações de grau", "Óculos de sol" etc.), mais Essência, Acessórios, Elo e Vew.
 */
export type CategorySlug = BrandSlug | NewCategorySlug;

export interface Category {
  slug: CategorySlug;
  name: string;
  /** Página da marca (/marcas/...), quando a categoria é uma das 17 marcas. */
  brand?: BrandSlug;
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

/**
 * Variação vendável do modelo (cor + tamanho). É a variação que vai para a sacola e para o pedido:
 * cada uma tem SKU próprio e, quando a fonte informar, preço e estoque próprios.
 */
export interface ProductVariant {
  sku: string;
  /** Uma das cores de `Product.colors` (id). */
  colorId: string;
  /** Tamanho da armação, quando a marca vende mais de um (ex.: "52", "54"). */
  size?: string;
  /** Código de barras (EAN/GTIN), quando a fonte informar. */
  ean?: string;
  /** Preço específico da variação (sobrepõe `Product.price`). */
  price?: number | null;
  /** `null` = estoque não informado/controlado externamente. */
  stock?: number | null;
  available: boolean;
}

export interface ProductSpec {
  label: string;
  value: string;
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
  /** Categoria do produto: uma das 17 marcas ou Essência, Acessórios, Elo e Vew. */
  category: CategorySlug;
  collection?: string;
  gender?: "feminino" | "masculino" | "unissex" | "infantil";
  /** Preço em reais. `null` enquanto não houver preço definido. */
  price: number | null;
  compareAtPrice?: number | null;
  /** Texto oficial do modelo. Parágrafos separados por uma linha em branco. */
  description?: string;
  /** Pontos de destaque do modelo (curtos), conforme o fabricante ou a DT Log. */
  features?: string[];
  /** Outras características que não cabem em `frame`/`lens` (ex.: { label: "Dobradiça", value: "Flex" }). */
  specs?: ProductSpec[];
  /** Cuidados específicos deste modelo (os gerais ficam em /materiais#cuidados). */
  care?: string[];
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
