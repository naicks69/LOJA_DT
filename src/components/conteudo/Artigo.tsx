import Link from "next/link";
import { Foto as Image } from "@/components/media/Foto";
import { IconArrowRight } from "@/components/icons/Icons";
import type { Artigo, BlocoArtigo } from "@/data/editorial";
import { getBrand } from "@/data/brands";
import { colecaoPorSlug, colecaoHref } from "@/lib/colecoes";
import { artigoHref, categoriaEditorial, minutosDeLeitura } from "@/lib/editorial";
import { formatDateLong as formatDate } from "@/lib/format";
import { artigos as todos } from "@/data/editorial";
import { JsonLd } from "@/components/seo/JsonLd";
import { trilhaJsonLd } from "@/lib/dados-estruturados";

/**
 * Leitura de um artigo editorial: título (h1), resumo, autoria, data, capa ampla, texto em blocos
 * (parágrafo, intertítulo h2, lista, imagem com legenda, citação) e os links relacionados (marcas,
 * coleções e outros artigos) — os links internos que ajudam o visitante e os buscadores.
 */
export function ArtigoView({ artigo, modelo = false }: { artigo: Artigo; modelo?: boolean }) {
  const cat = categoriaEditorial(artigo.categoria);
  const marcas = (artigo.relacionados?.marcas ?? []).map((m) => getBrand(m)).filter((b) => !!b);
  const colecoes = (artigo.relacionados?.colecoes ?? []).map((c) => colecaoPorSlug(c)).filter((c) => !!c);
  const outros = (artigo.relacionados?.artigos ?? []).map((s) => todos.find((a) => a.slug === s)).filter((a) => !!a);

  return (
    <article>
      <header className="container-dt pb-10 pt-28 md:pb-14 md:pt-32">
        <JsonLd
          dados={trilhaJsonLd([
            { href: "/", label: "Início" },
            { href: "/editorial", label: "Editorial" },
            ...(cat ? [{ href: `/editorial/${cat.slug}`, label: cat.nome }] : []),
            { label: artigo.titulo },
          ])}
        />
        <nav aria-label="Trilha de navegação">
          <ol className="flex flex-wrap items-center gap-2 text-[12px] text-steel">
            <li className="flex items-center gap-2">
              <Link href="/" className="link-line hover:text-ink">Início</Link>
              <span aria-hidden="true">/</span>
            </li>
            <li className="flex items-center gap-2">
              <Link href="/editorial" className="link-line hover:text-ink">Editorial</Link>
              <span aria-hidden="true">/</span>
            </li>
            {cat && (
              <li className="flex items-center gap-2">
                <Link href={`/editorial/${cat.slug}`} className="link-line hover:text-ink">{cat.nome}</Link>
                <span aria-hidden="true">/</span>
              </li>
            )}
            <li>
              <span aria-current="page" className="text-graphite">{artigo.titulo}</span>
            </li>
          </ol>
        </nav>
        {cat && (
          <p className="label mt-8 flex items-center gap-2 text-steel">
            <span className="h-1.5 w-1.5 rounded-full bg-signal" /> {cat.nome}
          </p>
        )}
        <h1 className="stretch-semi mt-4 max-w-[22ch] text-[clamp(2.1rem,4.6vw,4.2rem)] font-[600] leading-[0.98] tracking-[-0.04em]">{artigo.titulo}</h1>
        <p className="mt-6 max-w-[58ch] text-[19px] leading-relaxed text-graphite">{artigo.resumo}</p>
        <p className="mt-6 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-steel">
          <span>
            Por <span className="font-[560] text-ink">{artigo.autor}</span>
          </span>
          {artigo.revisadoPor && <span>Revisão: {artigo.revisadoPor}</span>}
          <span>{modelo ? "Data de publicação" : <time dateTime={artigo.data}>{formatDate(artigo.data)}</time>}</span>
          {artigo.atualizadoEm && !modelo && (
            <span>
              Atualizado em <time dateTime={artigo.atualizadoEm}>{formatDate(artigo.atualizadoEm)}</time>
            </span>
          )}
          <span>{modelo ? "Tempo de leitura" : `${minutosDeLeitura(artigo)} min de leitura`}</span>
        </p>
      </header>

      <figure className="container-dt">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[22px] bg-mist sm:aspect-[16/9] md:rounded-[32px]">
          <Image src={artigo.capa.src} alt={artigo.capa.alt} fill priority sizes="(max-width: 1440px) 100vw, 1440px" className="object-cover" />
        </div>
        {artigo.creditoCapa && <figcaption className="mt-3 text-[12px] text-steel">{artigo.creditoCapa}</figcaption>}
      </figure>

      <div className="container-dt py-14 md:py-20">
        <div className="prosa mx-auto max-w-[68ch] !text-[18px]">
          {artigo.blocos.map((b, i) => (
            <Bloco key={i} b={b} />
          ))}
        </div>
      </div>

      {(marcas.length > 0 || colecoes.length > 0 || outros.length > 0) && (
        <aside aria-label="Relacionados" className="container-dt pb-24">
          <div className="mx-auto max-w-[68ch] border-t border-ink/10 pt-8">
            <p className="label text-steel">Relacionados</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {marcas.map((b) => (
                <li key={b.slug}>
                  <Link href={`/marcas/${b.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-ink/10 px-5 text-[14px] font-[560] hover:border-ink">
                    {b.name}
                  </Link>
                </li>
              ))}
              {colecoes.map((c) => (
                <li key={c.slug}>
                  <Link href={colecaoHref(c)} className="inline-flex min-h-11 items-center rounded-full border border-ink/10 px-5 text-[14px] font-[560] hover:border-ink">
                    {c.nome}
                  </Link>
                </li>
              ))}
            </ul>
            {outros.length > 0 && (
              <ul className="mt-6 divide-y divide-ink/10 border-y border-ink/10">
                {outros.map((a) => (
                  <li key={a.slug}>
                    <Link href={artigoHref(a)} className="group/a flex min-h-14 items-center justify-between gap-4 py-3 text-[16px] font-[600]">
                      {a.titulo}
                      <IconArrowRight size={16} className="shrink-0 transition-transform duration-500 group-hover/a:translate-x-1" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      )}
    </article>
  );
}

function Bloco({ b }: { b: BlocoArtigo }) {
  switch (b.tipo) {
    case "paragrafo":
      return <p>{b.texto}</p>;
    case "subtitulo":
      return <h2 className="!mt-12 text-[clamp(1.4rem,2.4vw,1.8rem)] font-[600] leading-tight tracking-[-0.02em] text-ink">{b.texto}</h2>;
    case "lista":
      return b.numerada ? (
        <ol>
          {b.itens.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      ) : (
        <ul>
          {b.itens.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      );
    case "imagem":
      return (
        <figure className="!my-10">
          <div className="relative overflow-hidden rounded-[18px] bg-mist" style={{ aspectRatio: `${b.imagem.width} / ${b.imagem.height}` }}>
            <Image src={b.imagem.src} alt={b.imagem.alt} fill sizes="(max-width: 768px) 100vw, 720px" className="object-cover" />
          </div>
          {b.legenda && <figcaption className="mt-3 text-[13px] text-steel">{b.legenda}</figcaption>}
        </figure>
      );
    case "citacao":
      return (
        <blockquote className="!my-10 border-l-2 border-signal pl-6">
          <p className="stretch-semi text-[clamp(1.3rem,2.2vw,1.7rem)] font-[560] leading-snug tracking-[-0.015em] text-ink">“{b.texto}”</p>
          {b.autor && <footer className="mt-3 text-[14px] text-steel">{b.autor}</footer>}
        </blockquote>
      );
  }
}

/** Cartão de artigo para listas (índice editorial e categorias). */
export function ArtigoCard({ artigo, destaque = false }: { artigo: Artigo; destaque?: boolean }) {
  const cat = categoriaEditorial(artigo.categoria);
  return (
    <Link href={artigoHref(artigo)} className="group/a flex h-full flex-col">
      <div className={`relative overflow-hidden rounded-[22px] bg-mist ${destaque ? "aspect-[4/3] md:aspect-[16/9] md:rounded-[32px]" : "aspect-[4/3]"}`}>
        <Image
          src={artigo.capa.src}
          alt={artigo.capa.alt}
          fill
          priority={destaque}
          sizes={destaque ? "(max-width: 1440px) 100vw, 1440px" : "(max-width: 768px) 100vw, 33vw"}
          className="object-cover transition-transform duration-700 ease-[var(--ease-expo)] group-hover/a:scale-[1.02]"
        />
      </div>
      {cat && <p className="label mt-5 text-steel">{cat.nome}</p>}
      <h2 className={destaque ? "stretch-semi mt-3 max-w-[24ch] text-[clamp(1.8rem,3.4vw,2.8rem)] font-[600] leading-[1] tracking-[-0.035em]" : "mt-3 text-[19px] font-[600] leading-snug"}>
        {artigo.titulo}
      </h2>
      <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-graphite">{artigo.resumo}</p>
      <p className="mt-3 text-[13px] text-steel">
        {artigo.autor} · <time dateTime={artigo.data}>{formatDate(artigo.data)}</time>
      </p>
    </Link>
  );
}

/** Sem artigos publicados: diz isso, sem texto provisório, e mostra os temas que a área vai receber. */
export function EditorialVazio({ tema }: { tema?: string }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-[22px] bg-mist p-8 md:p-12">
      <p className="destaque text-[clamp(1.8rem,3.6vw,2.8rem)] font-[600] leading-none tracking-[-0.04em]">Em preparação.</p>
      <p className="max-w-[56ch] text-[15px] leading-relaxed text-graphite">
        {tema ? `Os artigos sobre ${tema.toLowerCase()} aparecem aqui` : "Os artigos aparecem aqui"} quando forem publicados pela DT Log. Enquanto
        isso, veja as marcas e as coleções.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/marcas" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-[560] text-paper hover:bg-graphite">
          Ver as marcas <IconArrowRight size={16} />
        </Link>
        <Link href="/colecoes" className="inline-flex min-h-11 items-center rounded-full border border-ink/15 px-5 text-[14px] font-[560] hover:border-ink">
          Ver as coleções
        </Link>
      </div>
    </div>
  );
}
