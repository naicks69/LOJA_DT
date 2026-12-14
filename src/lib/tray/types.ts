/**
 * Formato das respostas da API da Tray, só com os campos que o site usa.
 * Conferido na documentação oficial (developers.tray.com.br, em 2026-12-12): a Tray manda
 * quase tudo como texto ("139.00", "51", "1"), por isso os campos são string.
 */

export interface TrayPaging {
  total: number;
  page: number;
  offset: number;
  limit: number;
  maxLimit: number;
}

export interface TrayImageUrl {
  http?: string;
  https?: string;
}

export interface TrayImage extends TrayImageUrl {
  /** Miniaturas de 30, 90 e 180 px. */
  thumbs?: Record<string, TrayImageUrl>;
}

export interface TrayProduct {
  id: string;
  name?: string;
  /** Referência da peça. Na DT Log deve ser o sequencial do SavWin (ex.: 10075082). */
  reference?: string;
  ean?: string;
  model?: string;
  price?: string;
  promotional_price?: string;
  start_promotion?: string;
  end_promotion?: string;
  stock?: string;
  /** "1" = disponível, "0" = indisponível. */
  available?: string;
  /** "1" = aparece na loja virtual, "0" = escondida. */
  available_in_store?: string;
  brand?: string;
  brand_id?: string;
  category_id?: string;
  category_name?: string;
  /** HTML (só vem na consulta de um produto: GET /products/:id). */
  description?: string;
  description_small?: string;
  /** "1" quando o produto tem variações (cores/tamanhos com estoque próprio). */
  has_variation?: string;
  modified?: string;
  ProductImage?: TrayImage[];
  Variant?: Array<{ id: string }>;
  /** Custo: nunca sai do servidor. */
  cost_price?: string;
  dollar_cost_price?: string;
}

export interface TrayBrand {
  id: string;
  slug?: string;
  brand?: string;
}
