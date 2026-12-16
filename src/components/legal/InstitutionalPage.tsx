import Link from "next/link";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Campo } from "./Campo";
import { PAGINAS_INSTITUCIONAIS, TEXTOS, type PaginaInstitucional } from "@/data/institucional";
import { pendencias } from "@/data/empresa";
import { cn } from "@/lib/cn";

export interface Secao {
  id: string;
  titulo: string;
  conteudo: ReactNode;
}

/**
 * Moldura das páginas institucionais: cabeçalho, situação do texto (versão e atualização), índice
 * "Nesta página", navegação entre as políticas e seções numeradas com âncora (link direto: /pagina#secao).
 */
export function InstitutionalPage({
  href,
  titulo,
  resumo,
  secoes,
}: {
  href: PaginaInstitucional;
  titulo: string;
  resumo: ReactNode;
  secoes: Secao[];
}) {
  const faltam = pendencias().length;
  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { href: "/atendimento", label: "Institucional" }, { label: titulo }]} eyebrow="Institucional" title={titulo} size="md">
        <p className="mt-6 max-w-[62ch] text-[17px] leading-relaxed text-graphite">{resumo}</p>
        <p className="mt-6 flex flex-wrap gap-2 text-[12px]">
          <span className="rounded-full bg-mist px-3 py-1.5 text-graphite">
            Versão {TEXTOS.versao}
            {TEXTOS.preliminar && " · preliminar"}
          </span>
          <span className="rounded-full bg-mist px-3 py-1.5 text-graphite">
            Última atualização: <Campo id="dataPublicacao" rotulo="data de publicação" />
          </span>
        </p>
      </PageHeader>

      <div className="container-dt grid grid-cols-[minmax(0,1fr)] gap-10 pb-24 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16 xl:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          {/* Índice: recolhido no celular, sempre aberto do notebook para cima */}
          <details className="group rounded-[18px] border border-ink/10 lg:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-[14px] font-[600]">
              Nesta página <span className="text-[12px] font-[400] text-steel">{secoes.length} seções</span>
            </summary>
            <Indice secoes={secoes} className="border-t border-ink/10 px-4 pb-4 pt-3" />
          </details>
          <nav aria-label="Nesta página" className="hidden lg:block">
            <p className="label text-steel">Nesta página</p>
            <Indice secoes={secoes} className="mt-4" />
          </nav>
          <nav aria-label="Políticas e atendimento" className="mt-10 hidden lg:block">
            <p className="label text-steel">Institucional</p>
            <ListaPaginas atual={href} className="mt-4" />
          </nav>
        </aside>

        <article className="min-w-0 max-w-[74ch]">
          {TEXTOS.preliminar && (
            <div role="note" className="rounded-[18px] border border-dashed border-signal/60 bg-signal/[0.04] p-4 text-[14px] leading-relaxed text-graphite md:p-5">
              <strong className="font-[600] text-ink">Versão preliminar.</strong> Este texto foi preparado a partir do funcionamento atual do
              site. Os trechos marcados com <span className="font-[560] text-signal-deep">“A preencher”</span> dependem de informações da DT Log
              {faltam ? ` (${faltam} no total)` : ""}, e a versão final deve passar por revisão jurídica antes da publicação definitiva.
            </div>
          )}
          {secoes.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-titulo`} className="scroll-mt-28 border-b border-ink/10 py-10 last:border-b-0">
              <h2 id={`${s.id}-titulo`} className="stretch-semi flex gap-3 text-[clamp(1.35rem,2.4vw,1.75rem)] font-[600] leading-tight tracking-[-0.02em]">
                <span className="tabular text-steel">{String(i + 1).padStart(2, "0")}</span>
                <span>{s.titulo}</span>
              </h2>
              <div className="prosa mt-5">{s.conteudo}</div>
            </section>
          ))}

          <nav aria-label="Outras páginas institucionais" className="mt-6 rounded-[22px] bg-mist p-5 md:p-7 lg:hidden">
            <p className="label text-steel">Institucional</p>
            <ListaPaginas atual={href} className="mt-4" />
          </nav>
        </article>
      </div>
    </>
  );
}

function Indice({ secoes, className }: { secoes: Secao[]; className?: string }) {
  return (
    <ol className={cn("space-y-1 text-[14px]", className)}>
      {secoes.map((s, i) => (
        <li key={s.id}>
          <a href={`#${s.id}`} className="flex min-h-9 items-start gap-2 py-1.5 leading-snug text-graphite hover:text-ink">
            <span className="tabular text-steel">{String(i + 1).padStart(2, "0")}</span>
            {s.titulo}
          </a>
        </li>
      ))}
    </ol>
  );
}

function ListaPaginas({ atual, className }: { atual: PaginaInstitucional; className?: string }) {
  return (
    <ul className={cn("space-y-1 text-[14px]", className)}>
      {PAGINAS_INSTITUCIONAIS.map((p) => (
        <li key={p.href}>
          <Link
            href={p.href}
            aria-current={p.href === atual ? "page" : undefined}
            className={cn(
              "flex min-h-9 items-center gap-2 py-1.5 hover:text-ink",
              p.href === atual ? "font-[600] text-ink" : "text-graphite",
            )}
          >
            {p.href === atual && <span className="h-1.5 w-1.5 rounded-full bg-signal" aria-hidden="true" />}
            {p.titulo}
          </Link>
        </li>
      ))}
    </ul>
  );
}
