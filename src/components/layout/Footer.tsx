import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import {
  IconArrowUpRight,
  IconBarcode,
  IconCard,
  IconChat,
  IconClock,
  IconMail,
  IconPhone,
  IconShieldCheck,
} from "@/components/icons/Icons";
import { CONTACT, PAYMENT_METHODS } from "@/lib/site";
import { PAGINAS_INSTITUCIONAIS } from "@/data/institucional";
import { CookiePreferencesButton } from "@/components/consent/CookiePreferencesButton";
import { paginaPronta } from "@/data/conteudo";
import { editorialAtivo } from "@/lib/editorial";

/**
 * Links da loja. Sobre, Materiais e Editorial só entram quando têm o conteúdo oficial (antes disso as
 * páginas ficam fora dos menus e dos buscadores — docs/CONTEUDO-E-SEO.md).
 */
function linksDaLoja() {
  return [
    { href: "/armacoes", label: "Todas as armações" },
    { href: "/lancamentos", label: "Lançamentos" },
    { href: "/colecoes", label: "Coleções" },
    { href: "/marcas", label: "Marcas" },
    { href: "/novidades", label: "Novidades" },
    { href: "/fornecedores", label: "Fornecedores" },
    ...(paginaPronta("/materiais") ? [{ href: "/materiais", label: "Materiais e características" }] : []),
    ...(editorialAtivo() ? [{ href: "/editorial", label: "Editorial" }] : []),
  ];
}
const account = [
  { href: "/conta", label: "Conta do cliente" },
  { href: "/favoritos", label: "Favoritos" },
  { href: "/checkout", label: "Finalizar compra" },
];

const contacts: { icon: ReactNode; label: string; value: string; href?: string; external?: boolean }[] = [
  { icon: <IconPhone size={16} />, label: "Telefone", value: CONTACT.phone, href: CONTACT.phoneHref },
  { icon: <IconChat size={16} />, label: "WhatsApp", value: CONTACT.whatsapp, href: CONTACT.whatsappHref, external: true },
  { icon: <IconMail size={16} />, label: "E-mail", value: CONTACT.email, href: `mailto:${CONTACT.email}` },
  { icon: <IconClock size={16} />, label: "Horário", value: CONTACT.hours },
];

const paymentIcon: Record<(typeof PAYMENT_METHODS)[number], ReactNode> = {
  "Crédito": <IconCard size={16} />,
  "Débito": <IconCard size={16} />,
  "Boleto à vista": <IconBarcode size={16} />,
};

/**
 * Rodapé simples (referência enviada pelo cliente): fundo cinza-claro, atendimento em destaque,
 * colunas curtas e, embaixo, formas de pagamento, selo de segurança e direitos.
 * O selo é próprio da DT Log e diz só o que é verdade aqui: a conexão do site é criptografada (HTTPS).
 * Selos de terceiros (Google, "Loja Protegida") só entram com a verificação oficial deles.
 */
export function Footer() {
  return (
    <footer className="border-t border-ink/10 bg-mist text-ink">
      <div className="container-dt pb-8 pt-14 md:pt-20">
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-12 md:gap-x-8">
          {/* Atendimento em destaque */}
          <div className="col-span-2 md:col-span-5">
            <Logo className="h-9" />
            <p className="stretch-semi mt-8 text-balance text-[22px] font-[560] leading-[1.15] tracking-[-0.02em] md:text-[26px]">
              Atendimento <span className="text-steel" aria-hidden="true">|</span> fale com a DT{"\u00a0"}Log
            </p>
            <p className="mt-3 max-w-[40ch] text-[15px] leading-relaxed text-graphite">
              {CONTACT.hours}. Tire suas dúvidas por telefone, WhatsApp ou e-mail.
            </p>
            <a
              href={CONTACT.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2.5 rounded-full bg-ink py-3 pl-5 pr-4 text-[14px] font-[560] text-paper transition-colors duration-300 hover:bg-graphite"
            >
              <IconChat size={18} />
              Chamar no WhatsApp
              <IconArrowUpRight size={16} />
              <span className="sr-only">(abre em nova aba)</span>
            </a>
          </div>

          {/* Contato */}
          <div className="col-span-2 md:col-span-3">
            <h2 className="text-[17px] font-[600]">Contato</h2>
            <ul className="mt-5 space-y-4 text-[14px]">
              {contacts.map((c) => {
                const body = (
                  <>
                    <span className="mt-0.5 shrink-0 text-steel">{c.icon}</span>
                    <span>
                      <span className="block text-[12px] text-graphite">{c.label}</span>
                      <span className={c.href ? "block break-words underline-offset-4 group-hover:underline" : "block break-words"}>{c.value}</span>
                    </span>
                  </>
                );
                return (
                  <li key={c.label}>
                    {c.href ? (
                      <a
                        href={c.href}
                        {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        className="group flex items-start gap-3"
                      >
                        {body}
                      </a>
                    ) : (
                      <div className="flex items-start gap-3">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <nav aria-label="Loja" className="md:col-span-2">
            <h2 className="text-[17px] font-[600]">Loja</h2>
            <ul className="mt-5 space-y-3 text-[14px] text-graphite">
              {linksDaLoja().map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-ink">{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Conta" className="md:col-span-2">
            <h2 className="text-[17px] font-[600]">Conta</h2>
            <ul className="mt-5 space-y-3 text-[14px] text-graphite">
              {account.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-ink">{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Pagamento e segurança */}
        <div className="mt-14 flex flex-col gap-8 border-t border-ink/10 pt-8 md:mt-16 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="label text-graphite">Formas de pagamento</p>
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Formas de pagamento">
              {PAYMENT_METHODS.map((m) => (
                <li
                  key={m}
                  className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-paper px-3.5 py-2 text-[13px] font-[560]"
                >
                  <span className="text-steel">{paymentIcon[m]}</span>
                  {m}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="label text-graphite">Segurança</p>
            <div className="mt-3 inline-flex items-center gap-3 rounded-[14px] border border-ink/10 bg-paper py-2.5 pl-3 pr-5">
              <IconShieldCheck size={28} className="text-ink" />
              <span>
                <span className="block text-[13px] font-[600] leading-tight">Conexão segura</span>
                <span className="block text-[12px] leading-tight text-graphite">Site com criptografia SSL (HTTPS)</span>
              </span>
            </div>
          </div>
        </div>

        {/* Políticas, atendimento e preferências de cookies (sempre acessíveis, em todas as páginas) */}
        <nav aria-label="Institucional" className="mt-10 border-t border-ink/10 pt-8">
          <h2 className="label text-graphite">Institucional</h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 text-[14px] text-graphite sm:flex sm:flex-wrap sm:gap-x-7">
            {paginaPronta("/sobre") && (
              <li>
                <Link href="/sobre" className="inline-flex min-h-11 items-center hover:text-ink">
                  Sobre a DT Log
                </Link>
              </li>
            )}
            {PAGINAS_INSTITUCIONAIS.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="inline-flex min-h-11 items-center hover:text-ink">
                  {p.titulo}
                </Link>
              </li>
            ))}
            <li>
              <CookiePreferencesButton className="inline-flex min-h-11 items-center text-left hover:text-ink" />
            </li>
          </ul>
        </nav>

        <div className="mt-10 flex flex-col items-center gap-1 text-center text-[12px] text-graphite">
          <p>
            © {new Date().getFullYear()} DT Log · {CONTACT.company}. Todos os direitos reservados.
          </p>
          <p>Imagens e vídeos: acervo DT Log.</p>
        </div>
      </div>
    </footer>
  );
}
