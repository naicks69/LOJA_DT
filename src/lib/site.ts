export const SITE = {
  /** Defina NEXT_PUBLIC_SITE_URL no ambiente de produção. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  name: "DT Log",
  description:
    "DT Log, da Visão de Todos Distribuidora: armações de grau, óculos de sol e clip-on de 17 marcas. Novidades e lançamentos com a Tina, nossa embaixadora digital.",
};

/** Atendimento — os mesmos contatos da loja virtual anterior (Visão de Todos Distribuidora). */
export const CONTACT = {
  company: "Visão de Todos Distribuidora",
  phone: "(11) 91565-2523",
  phoneHref: "tel:+5511915652523",
  whatsapp: "(11) 91565-2523",
  whatsappHref: "https://wa.me/5511915652523",
  email: "dtlog@visaodetodos.com",
  hours: "Segunda a sexta, das 8h às 18h",
} as const;

/** Formas de pagamento informadas pela DT Log. */
export const PAYMENT_METHODS = ["Crédito", "Débito", "Boleto à vista"] as const;

/** Link do WhatsApp da DT Log com uma mensagem já escrita (o visitante só confere e envia). */
export function whatsappLink(message?: string): string {
  return message ? `${CONTACT.whatsappHref}?text=${encodeURIComponent(message)}` : CONTACT.whatsappHref;
}
