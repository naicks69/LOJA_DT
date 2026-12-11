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
  howToOrder: string;
  minimumOrder: string;
  payment: string;
  /** Plataforma do fornecedor; o cadastro da loja nela é pedido à DT Log. */
  site?: { href: string; label: string; signupMessage: string };
  /** Pedido pelo catálogo, via WhatsApp da DT Log (na Luxottica, para grifes fora da plataforma). */
  whatsapp?: { label: string; message: string };
}

const logo = (key: keyof typeof supplierLogos, alt: string) => ({ ...supplierLogos[key], alt });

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
    howToOrder:
      "Peça à DT Log o cadastro da sua loja no myEssilorLuxottica. Com o cadastro feito, as grifes liberadas são pedidas na plataforma; se alguma grife não estiver lá, o pedido é feito pelo catálogo, através da DT Log.",
    minimumOrder:
      "Pedido inicial: Ray-Ban, 60 peças; Oakley, 45. As demais grifes são mais flexíveis, em torno de 25 peças cada. Depois do primeiro pedido, a grife é liberada para compra unitária no myEssilorLuxottica.",
    payment: "Conforme análise financeira do CNPJ.",
    site: {
      href: "https://my.essilorluxottica.com/",
      label: "Acessar o myEssilorLuxottica",
      signupMessage: "Olá! Quero pedir o cadastro da minha loja no myEssilorLuxottica.",
    },
    whatsapp: {
      label: "Grife fora da plataforma? Peça à DT Log",
      message: "Olá! Quero fazer um pedido pelo catálogo da Luxottica, de uma grife que não está no myEssilorLuxottica.",
    },
  },
  {
    slug: "robsol",
    name: "RobSol",
    logo: logo("robsol", "Logo RobSol Indústria Óptica"),
    logoHeight: 64,
    grifes: ["Sabrina Sato", "Disney", "Reebok"],
    howToOrder: "Pelo catálogo, através da DT Log.",
    minimumOrder: "25 armações de cada grife.",
    payment: "Parcelado em 5x no boleto.",
    whatsapp: {
      label: "Pedir o catálogo pelo WhatsApp",
      message: "Olá! Quero receber o catálogo da RobSol (Sabrina Sato, Disney e Reebok).",
    },
  },
  {
    slug: "marchon",
    name: "Marchon",
    logo: logo("marchon", "Logo Marchon, a VSP Vision company"),
    logoHeight: 42,
    grifes: ["Lacoste", "Calvin Klein Jeans", "DKNY", "Converse", "Marchon NYC", "Reserva"],
    howToOrder: "Peça à DT Log o cadastro da sua loja na plataforma da Marchon. Com o cadastro feito, o pedido é feito na plataforma.",
    minimumOrder: "25 armações de cada grife.",
    payment: "Parcelado em 5x no boleto.",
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
    howToOrder: "Peça à DT Log o cadastro da sua loja no catálogo virtual da HB. Com o cadastro feito, o pedido é feito pelo catálogo.",
    // A planilha traz só "1000", sem unidade: fica "consulte" até a DT Log confirmar.
    minimumOrder: "Consulte a DT Log.",
    payment: "Parcelado em 5x no boleto.",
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
    howToOrder: "Pelo catálogo, através da DT Log.",
    minimumOrder: "30 armações de cada grife.",
    payment: "Parcelado em 5x no boleto.",
    whatsapp: {
      label: "Pedir o catálogo pelo WhatsApp",
      message: "Olá! Quero receber o catálogo da GO Eyewear (Hickmann e Speedo).",
    },
  },
  {
    slug: "safilo",
    name: "Safilo",
    logo: logo("safilo", "Logo Safilo"),
    logoHeight: 58,
    grifes: ["Carrera", "Levi’s", "Pierre Cardin", "Polaroid", "Tommy Hilfiger"],
    howToOrder: "Pelo catálogo, através da DT Log.",
    minimumOrder: "30 armações de cada grife.",
    payment: "Parcelado em 5x no boleto.",
    whatsapp: {
      label: "Pedir o catálogo pelo WhatsApp",
      message: "Olá! Quero receber o catálogo da Safilo (Carrera, Levi’s, Pierre Cardin, Polaroid e Tommy Hilfiger).",
    },
  },
];
