export const SITE = {
  /** Defina NEXT_PUBLIC_SITE_URL no ambiente de produção. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  name: "DT Log",
  description:
    "DT Log: armações de grau, óculos de sol e clip-on de 17 marcas. Novidades e lançamentos com a Tina, nossa embaixadora digital.",
};

interface Contact {
  phone: string;
  phoneHref: string;
  whatsapp: string;
  whatsappHref: string;
  /** Vazio enquanto a DT Log não informar o e-mail próprio: o rodapé e os dados da página o omitem. */
  email: string | null;
  hours: string;
}

/**
 * Atendimento da DT Log. O site usa somente o nome DT Log: a DT Log não tem mais relação com a
 * distribuidora anterior (pedido de 2026-12-14). O e-mail antigo era do domínio dela e saiu;
 * basta preencher `email` quando houver o e-mail da DT Log.
 */
export const CONTACT: Readonly<Contact> = {
  phone: "(11) 91565-2523",
  phoneHref: "tel:+5511915652523",
  whatsapp: "(11) 91565-2523",
  whatsappHref: "https://wa.me/5511915652523",
  email: null,
  hours: "Segunda a sexta, das 8h às 18h",
};

/** Formas de pagamento informadas pela DT Log. */
export const PAYMENT_METHODS = ["Crédito", "Débito", "Boleto à vista"] as const;

/** Link do WhatsApp da DT Log com uma mensagem já escrita (o visitante só confere e envia). */
export function whatsappLink(message?: string): string {
  return message ? `${CONTACT.whatsappHref}?text=${encodeURIComponent(message)}` : CONTACT.whatsappHref;
}
