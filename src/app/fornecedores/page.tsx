import type { Metadata } from "next";
import { suppliers, type Supplier } from "@/data/suppliers";
import { PageHeader } from "@/components/ui/PageHeader";
import { Reveal } from "@/components/ui/Reveal";
import { IconArrowUpRight, IconChat } from "@/components/icons/Icons";
import { CONTACT, whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "Fornecedores homologados",
  description:
    "Os 6 fornecedores homologados da DT Log — Luxottica, RobSol, Marchon, HB, GO Eyewear e Safilo: grifes, como pedir, pedido mínimo, parcelamento e acesso aos catálogos.",
  alternates: { canonical: "/fornecedores" },
};

const external = { target: "_blank", rel: "noopener noreferrer" } as const;
const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-[14px] font-[560] text-paper transition-colors duration-300 hover:bg-graphite";
const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full border border-ink/15 bg-paper px-5 py-3 text-[14px] font-[560] text-ink transition-colors duration-300 hover:border-ink/40";

function SupplierCard({ s }: { s: Supplier }) {
  const facts = [
    { label: "Como pedir", value: s.howToOrder },
    { label: "Pedido mínimo", value: s.minimumOrder },
    { label: "Pagamento", value: s.payment },
  ];
  return (
    <article aria-labelledby={`fornecedor-${s.slug}`} className="flex h-full flex-col rounded-[22px] bg-mist p-5 md:p-6">
      {/* Logo oficial, sem alteração, sobre fundo branco */}
      <div className="grid h-28 place-items-center rounded-[16px] bg-paper px-6">
        {/* <img> simples: os logos de terceiros vão como estão (SVG/PNG/WebP), sem otimização nem recompressão */}
        <img
          src={s.logo.src}
          alt={s.logo.alt}
          width={s.logo.width}
          height={s.logo.height}
          loading="lazy"
          decoding="async"
          className="w-auto max-w-full object-contain"
          style={{ height: s.logoHeight }}
        />
      </div>

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`fornecedor-${s.slug}`} className="text-[22px] font-[600] tracking-[-0.02em]">
          {s.name}
        </h2>
        <p className="label text-graphite">{s.site ? "Plataforma online" : "Catálogo pela DT Log"}</p>
      </div>
      {s.group && <p className="mt-1 text-[13px] text-graphite">{s.group}</p>}

      <div className="mt-5">
        <h3 className="text-[12px] font-[600] text-graphite">Grifes</h3>
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={`Grifes ${s.name}`}>
          {s.grifes.map((g) => (
            <li key={g} className="rounded-full border border-ink/10 bg-paper px-3 py-1 text-[12.5px] font-[560]">
              {g}
            </li>
          ))}
        </ul>
      </div>

      <dl className="mt-5 space-y-3.5 border-t border-ink/10 pt-5 text-[14px] leading-relaxed">
        {facts.map((f) => (
          <div key={f.label}>
            <dt className="text-[12px] font-[600] text-graphite">{f.label}</dt>
            <dd className="mt-0.5 text-ink">{f.value}</dd>
          </div>
        ))}
      </dl>

      {/* Acesso. Com plataforma: 1º pedir o cadastro da loja à DT Log, 2º entrar na plataforma.
          Sem plataforma: pedir o catálogo à DT Log. Tudo pelo WhatsApp da DT Log. */}
      <div className="mt-auto flex flex-col gap-3 pt-6">
        {s.site && (
          <>
            <a href={whatsappLink(s.site.signupMessage)} {...external} className={primaryButton}>
              <IconChat size={18} />
              Pedir cadastro à DT Log
              <span className="sr-only">(abre o WhatsApp da DT Log em nova aba)</span>
            </a>
            <a href={s.site.href} {...external} className={secondaryButton}>
              {s.site.label}
              <IconArrowUpRight size={16} />
              <span className="sr-only">(abre o site do fornecedor em nova aba)</span>
            </a>
            <p className="text-center text-[12px] text-graphite">O acesso funciona depois do cadastro feito pela DT Log.</p>
          </>
        )}
        {s.whatsapp &&
          (s.site ? (
            <a
              href={whatsappLink(s.whatsapp.message)}
              {...external}
              className="inline-flex items-center justify-center gap-2 text-[13px] font-[560] underline-offset-4 hover:underline"
            >
              <IconChat size={16} />
              {s.whatsapp.label}
              <span className="sr-only">(abre o WhatsApp da DT Log em nova aba)</span>
            </a>
          ) : (
            <a href={whatsappLink(s.whatsapp.message)} {...external} className={primaryButton}>
              <IconChat size={18} />
              {s.whatsapp.label}
              <span className="sr-only">(abre o WhatsApp da DT Log em nova aba)</span>
            </a>
          ))}
      </div>
    </article>
  );
}

/**
 * Fornecedores homologados: um cartão por fornecedor, com o logo oficial, as grifes e as
 * condições da planilha da DT Log. Nos que têm plataforma própria, a loja pede o cadastro
 * à DT Log e depois entra pelo link; os demais são pedidos pelo catálogo, pelo WhatsApp da DT Log.
 */
export default function FornecedoresPage() {
  return (
    <>
      <PageHeader
        crumbs={[{ href: "/", label: "Início" }, { label: "Fornecedores" }]}
        eyebrow="Fornecedores homologados"
        title="Catálogos dos"
        accent="parceiros."
      >
        <p className="mt-6 max-w-[56ch] text-[16px] leading-relaxed text-graphite md:text-[17px]">
          Além das 17 marcas da DT Log, você pode pedir as grifes de {suppliers.length} fornecedores homologados.
          Luxottica, Marchon e HB têm plataforma própria: peça à DT Log o cadastro da sua loja para acessar. Nos
          demais, peça o catálogo à DT Log pelo WhatsApp.
        </p>
      </PageHeader>

      <section aria-label="Fornecedores" className="container-dt pb-16 md:pb-20">
        <ul className="grid gap-4 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
          {suppliers.map((s, i) => (
            <Reveal as="li" key={s.slug} delay={(i % 3) * 0.06} amount={0.1}>
              <SupplierCard s={s} />
            </Reveal>
          ))}
        </ul>

        <div className="mt-12 flex flex-col items-start gap-5 rounded-[22px] border border-ink/10 p-6 md:mt-16 md:flex-row md:items-center md:justify-between md:p-8">
          <div>
            <p className="text-[19px] font-[600] tracking-[-0.01em]">Dúvidas sobre pedidos ou acessos?</p>
            <p className="mt-1 text-[14px] text-graphite">
              Fale com a DT Log: {CONTACT.hours.toLowerCase()}.
            </p>
          </div>
          <a
            href={whatsappLink("Olá! Tenho uma dúvida sobre os fornecedores homologados.")}
            {...external}
            className="inline-flex shrink-0 items-center gap-2.5 rounded-full bg-ink py-3 pl-5 pr-4 text-[14px] font-[560] text-paper transition-colors duration-300 hover:bg-graphite"
          >
            <IconChat size={18} />
            Chamar no WhatsApp · {CONTACT.whatsapp}
            <IconArrowUpRight size={16} />
            <span className="sr-only">(abre em nova aba)</span>
          </a>
        </div>
      </section>
    </>
  );
}
