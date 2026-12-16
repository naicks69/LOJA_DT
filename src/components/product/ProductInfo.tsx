import type { Product } from "@/types/catalog";
import { descricoesMarcas } from "@/data/conteudo";
import { cn } from "@/lib/cn";

/**
 * Blocos de informação do produto, prontos para receber o texto real de cada modelo (fase 2: catálogo
 * da plataforma). Cada bloco mostra só o que foi cadastrado e some quando o campo está vazio — nunca
 * completa com texto genérico. Usados na página do produto (ProductDetail) e reaproveitáveis em
 * qualquer outra vitrine.
 */

/** Divide um texto em parágrafos (linha em branco entre eles). */
export const paragrafos = (texto?: string) =>
  (texto ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export function Destaques({ itens, className }: { itens: string[]; className?: string }) {
  if (!itens.length) return null;
  return (
    <ul className={cn("space-y-2", className)}>
      {itens.map((x) => (
        <li key={x} className="flex gap-3">
          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-signal" aria-hidden="true" />
          {x}
        </li>
      ))}
    </ul>
  );
}

export const temDescricao = (p: Pick<Product, "description" | "features">) => paragrafos(p.description).length > 0 || !!p.features?.length;

/** Descrição oficial do modelo (parágrafos) e os destaques. */
export function ProductDescription({ product }: { product: Pick<Product, "description" | "features"> }) {
  if (!temDescricao(product)) return null;
  const ps = paragrafos(product.description);
  return (
    <div className="space-y-3">
      {ps.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      <Destaques itens={product.features ?? []} className={ps.length ? "pt-1" : undefined} />
    </div>
  );
}

/** Tabela de características: rótulo e valor; linhas sem valor não aparecem. */
export function Spec({ rows }: { rows: [string, string | undefined][] }) {
  const shown = rows.filter((r): r is [string, string] => !!r[1]);
  if (!shown.length) return null;
  return (
    <dl className="divide-y divide-ink/10">
      {shown.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 py-2.5">
          <dt className="text-steel">{k}</dt>
          <dd className="text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const simNao = (b?: boolean) => (b == null ? undefined : b ? "Sim" : "Não");

export const temArmacao = (p: Pick<Product, "frame">) => !!(p.frame && (p.frame.material || p.frame.formato || p.frame.aro || p.frame.peso));

export function FrameSpecs({ product }: { product: Pick<Product, "frame"> }) {
  const f = product.frame;
  return (
    <Spec
      rows={[
        ["Material", f?.material],
        ["Formato", f?.formato],
        ["Aro", f?.aro],
        ["Peso", f?.peso],
      ]}
    />
  );
}

export const temLentes = (p: Pick<Product, "lens">) =>
  !!(p.lens && (p.lens.tipo || p.lens.protecao || p.lens.tratamentos?.length || p.lens.polarizada != null || p.lens.fotossensivel != null));

export function LensSpecs({ product }: { product: Pick<Product, "lens"> }) {
  const l = product.lens;
  return (
    <Spec
      rows={[
        ["Tipo", l?.tipo],
        ["Proteção", l?.protecao],
        ["Tratamentos", l?.tratamentos?.join(", ")],
        ["Polarizada", simNao(l?.polarizada)],
        ["Fotossensível", simNao(l?.fotossensivel)],
      ]}
    />
  );
}

/** Outras características do modelo (campo `specs`). */
export function ProductSpecs({ product }: { product: Pick<Product, "specs"> }) {
  return <Spec rows={(product.specs ?? []).map((s) => [s.label, s.value])} />;
}

/** Cuidados específicos do modelo (campo `care`). */
export function ProductCare({ product }: { product: Pick<Product, "care"> }) {
  return <Destaques itens={product.care ?? []} />;
}

/**
 * Apresentação oficial da marca (src/data/conteudo.ts → descricoesMarcas). Sem texto cadastrado, não
 * mostra nada: a página da marca continua só com as fotografias reais e os modelos.
 */
export function BrandStory({ slug, nome, className, titulo = true }: { slug: string; nome: string; className?: string; titulo?: boolean }) {
  const d = descricoesMarcas[slug];
  if (!d?.paragrafos.length) return null;
  return (
    <div className={className}>
      {titulo && <h2 className="text-[18px] font-[600]">Sobre a marca</h2>}
      <div className={cn("max-w-[64ch] space-y-4 text-[17px] leading-relaxed text-graphite", titulo && "mt-4")}>
        {d.paragrafos.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      {!!d.destaques?.length && (
        <ul className="mt-6 flex flex-wrap gap-2" aria-label={`Destaques da marca ${nome}`}>
          {d.destaques.map((x) => (
            <li key={x} className="rounded-full border border-ink/10 px-3.5 py-1.5 text-[13px] font-[560] text-ink">
              {x}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const temHistoriaDaMarca = (slug: string) => !!descricoesMarcas[slug]?.paragrafos.length;
