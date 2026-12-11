import { supplierLogos } from "./supplier-logos";

/**
 * Fornecedores homologados da DT Log (página /fornecedores).
 *
 * Grifes, forma de pedido, pedido mínimo e parcelamento vêm da planilha
 * "Resumo de Grifes por Fornecedor" enviada pela DT Log em 2026-12-11 — não invente nada aqui.
 * Fornecedor com plataforma própria tem `site`: a loja só entra depois que a DT Log faz
 * o cadastro dela, então o primeiro passo é pedir esse cadastro pelo WhatsApp
 * (`site.signupMessage`). Os demais são pedidos pelo catálogo, através da DT Log.
 */
export interface Supplier {
  slug: string;
  name: string;
  /** Grupo ao qual o fornecedor pertence, quando o logo é do grupo. */
  group?: string;
  logo: { src: string; width: number; height: number; alt: string };
  /** Altura do logo no cartão, em px — equilibra logos largos e quadrados. */
  logoHeight: number;
  grifes: string[];
  /** Passos para pedir, em ordem. */
  howToOrder: string[];
  /** Pedido mínimo, uma linha por grife (ou grupo de grifes), e uma observação opcional. */
  minimumOrder: { items: MinimumItem[]; note?: string };
  payment: string;
  /** Plataforma do fornecedor; o cadastro da loja nela é pedido à DT Log. */
  site?: { href: string; label: string; signupMessage: string };
  /** Pedido pelo catálogo, via WhatsApp da DT Log (na Luxottica, para grifes fora da plataforma). */
  whatsapp?: { label: string; message: string };
}

export interface MinimumItem {
  label: string;
  value: string;
}

const logo = (key: keyof typeof supplierLogos, alt: string) => ({ ...supplierLogos[key], alt });

/** Mesmo mínimo para todas as grifes do fornecedor: uma linha por grife. */
const each = (grifes: string[], pecas: number): MinimumItem[] => grifes.map((label) => ({ label, value: `${pecas} peças` }));

const PASSOS_CATALOGO = [
  "Solicite o catálogo à DT Log pelo WhatsApp.",
  "O pedido é feito pelo catálogo, por intermédio da DT Log.",
];
const PAGAMENTO_BOLETO = "Boleto bancário, parcelado em 5 vezes.";

export const suppliers: Supplier[] = [
  {
    slug: "luxottica",
    name: "Luxottica",
    group: "Grupo EssilorLuxottica",
    logo: logo("luxottica-essilorluxottica", "Logo EssilorLuxottica"),
    logoHeight: 22,
    grifes: [
      "Armani Exchange",
      "Arnette",
      "Grazi Massafera",
      "Jean Monnier",
      "Kipling",
      "Oakley",
      "Platini",
      "Polo",
      "Ray-Ban",
      "Tecnol",
      "Vogue",
      "Michael Kors",
      "Ralph Lauren",
      "Emporio Armani",
    ],
    howToOrder: [
      "Solicite à DT Log o cadastro da sua loja no myEssilorLuxottica.",
      "Após a liberação do cadastro, faça os pedidos das grifes disponíveis diretamente na plataforma.",
      "Grifes que não estiverem na plataforma são pedidas pelo catálogo, por intermédio da DT Log.",
    ],
    minimumOrder: {
      items: [
        { label: "Ray-Ban", value: "60 peças" },
        { label: "Oakley", value: "45 peças" },
        { label: "Demais grifes", value: "cerca de 25 peças cada" },
      ],
      note: "Quantidades do pedido inicial. Após o primeiro pedido, a grife é liberada para compra unitária no myEssilorLuxottica.",
    },
    payment: "Condições definidas conforme análise financeira do CNPJ.",
    site: {
      href: "https://my.essilorluxottica.com/",
      label: "Acessar o myEssilorLuxottica",
      signupMessage: "Olá! Quero pedir o cadastro da minha loja no myEssilorLuxottica.",
    },
    whatsapp: {
      label: "Grife fora da plataforma? Solicite à DT Log",
      message: "Olá! Quero fazer um pedido pelo catálogo da Luxottica, de uma grife que não está no myEssilorLuxottica.",
    },
  },
  {
    slug: "robsol",
    name: "RobSol",
    logo: logo("robsol", "Logo RobSol Indústria Óptica"),
    logoHeight: 64,
    grifes: ["Sabrina Sato", "Disney", "Reebok"],
    howToOrder: PASSOS_CATALOGO,
    minimumOrder: { items: each(["Sabrina Sato", "Disney", "Reebok"], 25) },
    payment: PAGAMENTO_BOLETO,
    whatsapp: {
      label: "Solicitar catálogo pelo WhatsApp",
      message: "Olá! Quero receber o catálogo da RobSol (Sabrina Sato, Disney e Reebok).",
    },
  },
  {
    slug: "marchon",
    name: "Marchon",
    logo: logo("marchon", "Logo Marchon, a VSP Vision company"),
    logoHeight: 42,
    grifes: ["Lacoste", "Calvin Klein Jeans", "DKNY", "Converse", "Marchon NYC", "Reserva"],
    howToOrder: [
      "Solicite à DT Log o cadastro da sua loja na plataforma Marchon.",
      "Após a liberação do cadastro, faça os pedidos diretamente na plataforma.",
    ],
    minimumOrder: { items: each(["Lacoste", "Calvin Klein Jeans", "DKNY", "Converse", "Marchon NYC", "Reserva"], 25) },
    payment: PAGAMENTO_BOLETO,
    site: {
      href: "https://mvp.marchon.com.br",
      label: "Acessar a plataforma Marchon",
      signupMessage: "Olá! Quero pedir o cadastro da minha loja na plataforma da Marchon.",
    },
  },
  {
    slug: "hb",
    name: "HB",
    logo: logo("hb", "Logo HB Hot Buttered"),
    logoHeight: 42,
    grifes: ["HB"],
    howToOrder: [
      "Solicite à DT Log o cadastro da sua loja no catálogo virtual HB.",
      "Após a liberação do cadastro, faça os pedidos pelo catálogo virtual.",
    ],
    // A planilha traz só "1000", sem unidade: fica "consulte" até a DT Log confirmar.
    minimumOrder: { items: [{ label: "HB", value: "Consulte a DT Log" }] },
    payment: PAGAMENTO_BOLETO,
    site: {
      href: "https://catalogo.hb.com.br/whats/home/solicitar_info",
      label: "Acessar o catálogo HB",
      signupMessage: "Olá! Quero pedir o cadastro da minha loja no catálogo da HB.",
    },
  },
  {
    slug: "go-eyewear",
    name: "GO Eyewear",
    logo: logo("go-eyewear", "Logo GO Eyewear"),
    logoHeight: 72,
    grifes: ["Hickmann", "Speedo"],
    howToOrder: PASSOS_CATALOGO,
    minimumOrder: { items: each(["Hickmann", "Speedo"], 30) },
    payment: PAGAMENTO_BOLETO,
    whatsapp: {
      label: "Solicitar catálogo pelo WhatsApp",
      message: "Olá! Quero receber o catálogo da GO Eyewear (Hickmann e Speedo).",
    },
  },
  {
    slug: "safilo",
    name: "Safilo",
    logo: logo("safilo", "Logo Safilo"),
    logoHeight: 58,
    grifes: ["Carrera", "Levi’s", "Pierre Cardin", "Polaroid", "Tommy Hilfiger"],
    howToOrder: PASSOS_CATALOGO,
    minimumOrder: { items: each(["Carrera", "Levi’s", "Pierre Cardin", "Polaroid", "Tommy Hilfiger"], 30) },
    payment: PAGAMENTO_BOLETO,
    whatsapp: {
      label: "Solicitar catálogo pelo WhatsApp",
      message: "Olá! Quero receber o catálogo da Safilo (Carrera, Levi’s, Pierre Cardin, Polaroid e Tommy Hilfiger).",
    },
  },
];
