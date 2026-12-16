import Link from "next/link";
import type { ReactNode } from "react";
import { Foto as Image } from "@/components/media/Foto";
import { Pendente } from "@/components/legal/Campo";
import { IconArrowRight } from "@/components/icons/Icons";
import type { BlocoOficial, Topico } from "@/data/conteudo";
import type { ImagemReal } from "@/data/colecoes";
import { cn } from "@/lib/cn";

/**
 * Blocos das páginas de conteúdo (Sobre, Materiais, Coleções, Perguntas frequentes, Editorial): mesma
 * tipografia e ritmo das páginas institucionais, com espaço para imagens amplas. Texto oficial que
 * ainda não chegou aparece como marcador "A preencher" — nunca como texto provisório.
 */

const inicialMinuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export interface SecaoConteudoDef {
  id: string;
  titulo: string;
  conteudo: ReactNode;
}

/** Aviso de prévia: a página existe, mas ainda não está nos menus nem nos buscadores. */
export function AvisoPrevia({ faltam }: { faltam: string[] }) {
  return (
    <div role="note" className="rounded-[18px] border border-dashed border-signal/60 bg-signal/[0.04] p-4 text-[14px] leading-relaxed text-graphite md:p-5">
      <strong className="font-[600] text-ink">Prévia.</strong> Esta página ainda não aparece nos menus nem nos buscadores. Ela entra no ar
      sozinha quando a DT Log enviar {faltam.length > 1 ? "os textos oficiais" : "o texto oficial"} de{" "}
      {faltam.map((f, i) => (
        <span key={f}>
          {i > 0 && (i === faltam.length - 1 ? " e " : ", ")}
          <span className="font-[560] text-ink">{f}</span>
        </span>
      ))}
      . Os trechos marcados com <span className="font-[560] text-signal-deep">“A preencher”</span> dependem dessas informações.
    </div>
  );
}

/** Parágrafos de um texto oficial, ou o marcador do que falta. */
export function TextoOficial({ bloco, className }: { bloco: BlocoOficial<string[]>; className?: string }) {
  if (!bloco.valor?.length) {
    return (
      <p className={className}>
        <Pendente rotulo={inicialMinuscula(bloco.rotulo)} />
      </p>
    );
  }
  return (
    <>
      {bloco.valor.map((p, i) => (
        <p key={i} className={className}>
          {p}
        </p>
      ))}
    </>
  );
}

/** Tópicos oficiais (diferenciais, materiais, lentes) em grade, ou o marcador do que falta. */
export function ListaTopicos({ bloco, colunas = 2 }: { bloco: BlocoOficial<Topico[]>; colunas?: 2 | 3 }) {
  if (!bloco.valor?.length) {
    return (
      <p>
        <Pendente rotulo={inicialMinuscula(bloco.rotulo)} />
      </p>
    );
  }
  return (
    <ul className={cn("not-prose grid gap-3", colunas === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2")}>
      {bloco.valor.map((t, i) => (
        <li key={t.titulo} className="rounded-[18px] bg-mist p-5 md:p-6">
          <p className="tabular text-[12px] text-steel">{String(i + 1).padStart(2, "0")}</p>
          <h3 className="!mt-3 text-[17px] font-[600] text-ink">{t.titulo}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-graphite">{t.texto}</p>
        </li>
      ))}
    </ul>
  );
}

/** Seção numerada com âncora (link direto: /pagina#secao). */
export function SecaoNumerada({ secao, numero, className }: { secao: SecaoConteudoDef; numero: number; className?: string }) {
  return (
    <section id={secao.id} aria-labelledby={`${secao.id}-titulo`} className={cn("scroll-mt-28 border-b border-ink/10 py-10 last:border-b-0 md:py-14", className)}>
      <h2 id={`${secao.id}-titulo`} className="stretch-semi flex gap-3 text-[clamp(1.5rem,2.8vw,2.1rem)] font-[600] leading-tight tracking-[-0.025em]">
        <span className="tabular text-steel">{String(numero).padStart(2, "0")}</span>
        <span>{secao.titulo}</span>
      </h2>
      <div className="prosa mt-6 !text-[17px]">{secao.conteudo}</div>
    </section>
  );
}

/** Índice "Nesta página": recolhido no celular, fixo ao lado do texto do notebook para cima. */
export function IndiceDaPagina({ secoes, children }: { secoes: { id: string; titulo: string }[]; children?: ReactNode }) {
  const lista = (
    <ol className="space-y-1 text-[14px]">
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
  return (
    <aside className="lg:sticky lg:top-28 lg:self-start">
      <details className="group rounded-[18px] border border-ink/10 lg:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-[14px] font-[600]">
          Nesta página <span className="text-[12px] font-[400] text-steel">{secoes.length} seções</span>
        </summary>
        <div className="border-t border-ink/10 px-4 pb-4 pt-3">{lista}</div>
      </details>
      <nav aria-label="Nesta página" className="hidden lg:block">
        <p className="label text-steel">Nesta página</p>
        <div className="mt-4">{lista}</div>
      </nav>
      {children}
    </aside>
  );
}

/** Página de leitura: índice à esquerda e texto à direita. */
export function LeituraComIndice({ secoes, aviso, aside }: { secoes: SecaoConteudoDef[]; aviso?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="container-dt grid grid-cols-[minmax(0,1fr)] gap-10 pb-24 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16 xl:grid-cols-[17rem_minmax(0,1fr)]">
      <IndiceDaPagina secoes={secoes}>{aside}</IndiceDaPagina>
      <article className="min-w-0 max-w-[76ch]">
        {aviso}
        {secoes.map((s, i) => (
          <SecaoNumerada key={s.id} secao={s} numero={i + 1} />
        ))}
      </article>
    </div>
  );
}

/** Imagem ampla (fotografia ou quadro de filme real), com legenda opcional. */
export function ImagemAmpla({
  imagem,
  legenda,
  priority,
  proporcao = "aspect-[16/9]",
  className,
}: {
  imagem: ImagemReal;
  legenda?: ReactNode;
  priority?: boolean;
  proporcao?: string;
  className?: string;
}) {
  return (
    <figure className={className}>
      <div className={cn("relative overflow-hidden rounded-[22px] bg-mist md:rounded-[32px]", proporcao)}>
        <Image src={imagem.src} alt={imagem.alt} fill priority={priority} sizes="(max-width: 1440px) 100vw, 1440px" className="object-cover" />
      </div>
      {legenda && <figcaption className="mt-3 text-[12px] leading-relaxed text-steel">{legenda}</figcaption>}
    </figure>
  );
}

/** Cartão de destino com foto real (links internos das páginas de conteúdo). */
export function CartaoDestino({
  href,
  titulo,
  texto,
  imagem,
  fundo = "bg-mist",
  contain,
  externo,
}: {
  href: string;
  titulo: string;
  texto: string;
  imagem: ImagemReal;
  fundo?: string;
  /** Imagem inteira (personagem com fundo transparente) em vez de recortada. */
  contain?: boolean;
  externo?: boolean;
}) {
  return (
    <Link href={href} data-btn="" className="group/c flex h-full flex-col" {...(externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      <div className={cn("relative aspect-[4/3] overflow-hidden rounded-[22px]", fundo)}>
        <Image
          src={imagem.src}
          alt={imagem.alt}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className={cn(
            "transition-transform duration-700 ease-[var(--ease-expo)] group-hover/c:scale-[1.03]",
            contain ? "object-contain object-bottom" : "object-cover",
          )}
        />
      </div>
      <p className="mt-4 flex items-center justify-between gap-3 text-[17px] font-[600] text-ink">
        {titulo}
        <IconArrowRight size={16} className="shrink-0 text-steel transition-[color,translate] duration-500 group-hover/c:translate-x-1 group-hover/c:text-signal" />
      </p>
      <p className="mt-1.5 text-[15px] leading-relaxed text-graphite">{texto}</p>
    </Link>
  );
}

/** Composição de fotos reais lado a lado (recortes 4:5 das marcas), com legenda. */
export function MosaicoDeFotos({ imagens, legenda, priority }: { imagens: ImagemReal[]; legenda?: ReactNode; priority?: boolean }) {
  return (
    <figure>
      <div className="grid grid-cols-3 gap-2 md:gap-4">
        {imagens.map((img, i) => (
          <div key={img.src} className={cn("relative aspect-[4/5] overflow-hidden rounded-[16px] bg-mist md:rounded-[28px]", i === 1 && "md:translate-y-10")}>
            <Image src={img.src} alt={img.alt} fill priority={priority && i === 0} sizes="(max-width: 768px) 33vw, 30vw" className="object-cover" />
          </div>
        ))}
      </div>
      {legenda && <figcaption className="mt-3 text-[12px] leading-relaxed text-steel md:mt-14">{legenda}</figcaption>}
    </figure>
  );
}
