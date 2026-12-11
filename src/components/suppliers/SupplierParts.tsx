import type { Supplier } from "@/data/suppliers";
import { IconArrowUpRight, IconChat } from "@/components/icons/Icons";
import { CONTACT, whatsappLink } from "@/lib/site";
import { cn } from "@/lib/cn";

/** Peças comuns dos cartões de fornecedor (página /fornecedores e modelos em avaliação). */

export const external = { target: "_blank", rel: "noopener noreferrer" } as const;

export const accessLabel = (s: Supplier) => (s.site ? "Plataforma online" : "Catálogo pela DT Log");

export const supplierFacts = (s: Supplier) => [
  { label: "Como pedir", value: s.howToOrder },
  { label: "Pedido mínimo", value: s.minimumOrder },
  { label: "Pagamento", value: s.payment },
];

/** Logo oficial, sem alteração. `scale` ajusta a altura definida em `logoHeight`. */
export function SupplierLogo({
  s,
  scale = 1,
  className,
  eager,
  decorative,
}: {
  s: Supplier;
  scale?: number;
  className?: string;
  eager?: boolean;
  /** Quando o nome do fornecedor já aparece ao lado (ex.: dentro de um botão), o logo não é lido de novo. */
  decorative?: boolean;
}) {
  return (
    // <img> simples: logos de terceiros vão como estão (SVG/PNG/WebP), sem recompressão
    <img
      src={s.logo.src}
      alt={decorative ? "" : s.logo.alt}
      width={s.logo.width}
      height={s.logo.height}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className={cn("w-auto max-w-full select-none object-contain", className)}
      style={{ height: Math.round(s.logoHeight * scale) }}
    />
  );
}

export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-[14px] font-[560] text-paper transition-colors duration-300 hover:bg-graphite";
export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full border border-ink/15 bg-paper px-5 py-3 text-[14px] font-[560] text-ink transition-colors duration-300 hover:border-ink/40";

/**
 * Ações de acesso. Com plataforma: 1º pedir o cadastro da loja à DT Log, 2º entrar na plataforma.
 * Sem plataforma: pedir o catálogo à DT Log. Tudo pelo WhatsApp da DT Log.
 * `layout="row"` deixa os botões lado a lado em telas largas.
 */
export function SupplierActions({ s, layout = "stack" }: { s: Supplier; layout?: "stack" | "row" }) {
  const row = layout === "row";
  return (
    <div className={cn("flex flex-col gap-3", row && "sm:flex-row sm:flex-wrap sm:items-center")}>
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
          <p className={cn("text-[12px] text-graphite", row ? "sm:basis-full" : "text-center")}>
            O acesso funciona depois do cadastro feito pela DT Log.
          </p>
        </>
      )}
      {s.whatsapp &&
        (s.site ? (
          <a
            href={whatsappLink(s.whatsapp.message)}
            {...external}
            className={cn(
              "inline-flex items-center gap-2 text-[13px] font-[560] underline-offset-4 hover:underline",
              row ? "sm:basis-full" : "justify-center",
            )}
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
  );
}

/** Fecho da página: dúvidas pelo WhatsApp da DT Log. */
export function SupplierHelp({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-5 rounded-[22px] border border-ink/10 p-6 md:flex-row md:items-center md:justify-between md:p-8",
        className,
      )}
    >
      <div>
        <p className="text-[19px] font-[600] tracking-[-0.01em]">Dúvidas sobre pedidos ou acessos?</p>
        <p className="mt-1 text-[14px] text-graphite">Fale com a DT Log: {CONTACT.hours.toLowerCase()}.</p>
      </div>
      <a
        href={whatsappLink("Olá! Tenho uma dúvida sobre os fornecedores homologados.")}
        {...external}
        className="inline-flex shrink-0 items-center gap-2.5 rounded-full bg-ink py-3 pl-5 pr-4 text-[14px] font-[560] text-paper transition-colors duration-300 hover:bg-graphite"
      >
        <IconChat size={18} />
        Chamar no WhatsApp<span className="hidden sm:inline"> · {CONTACT.whatsapp}</span>
        <IconArrowUpRight size={16} />
        <span className="sr-only">(abre em nova aba)</span>
      </a>
    </div>
  );
}
