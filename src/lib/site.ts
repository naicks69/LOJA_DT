export const SITE = {
  /** Defina NEXT_PUBLIC_SITE_URL no ambiente de produção. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  name: "DT Log",
  description:
    "Qual VDT é a sua? Solar e clip-on de 17 marcas, com lançamentos apresentados pela Tina.",
};

/**
 * Atendimento — os mesmos contatos da loja virtual anterior.
 * O site usa somente o nome DT Log (pedido de 2026-12-14); a exceção é o rodapé, que a pedido da
 * DT Log continua igual: e-mail abaixo e "© DT Log · Visão de Todos Distribuidora" (`company`).
 */
export const CONTACT = {
  company: "Visão de Todos Distribuidora",
  phone: "(11) 91565-2523",
  phoneHref: "tel:+5511915652523",
  whatsapp: "(11) 91565-2523",
  whatsappHref: "https://wa.me/5511915652523",
  email: "dtlog@visaodetodos.com",
  hours: "Segunda a sexta, das 9h às 18h",
} as const;

/**
 * Formas de pagamento informadas pela DT Log. Desde 2026-12-18, só boleto da própria DT Log ("a gente mesmo
 * realiza o método de pagamento, enviamos o boleto para a loja"): sem cartão, sem empresa de pagamento.
 */
export const PAYMENT_METHODS = ["Boleto"] as const;

/** Link do WhatsApp da DT Log com uma mensagem já escrita (o visitante só confere e envia). */
export function whatsappLink(message?: string): string {
  return message ? `${CONTACT.whatsappHref}?text=${encodeURIComponent(message)}` : CONTACT.whatsappHref;
}
