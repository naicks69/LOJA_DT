import { colecoes as todas, type Colecao } from "@/data/colecoes";
import { todayISO } from "@/lib/format";

/** Coleções já lançadas (sem data = já no ar), na ordem da lista. */
export function colecoesPublicadas(hoje: string = todayISO(), lista: Colecao[] = todas): Colecao[] {
  return lista.filter((c) => !c.lancadaEm || c.lancadaEm <= hoje);
}

export function colecaoPorSlug(slug: string, lista: Colecao[] = todas): Colecao | undefined {
  return lista.find((c) => c.slug === slug);
}

/** Página da coleção: a própria (experiência especial) ou o modelo comum. */
export const colecaoHref = (c: Pick<Colecao, "slug" | "href">) => c.href ?? `/colecoes/${c.slug}`;

/** Coleções que usam o modelo comum /colecoes/<slug>. */
export const colecoesNoModeloComum = (lista: Colecao[] = todas) => lista.filter((c) => !c.href);

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Confere as coleções (npm test): endereço, textos, capa real com texto alternativo e datas. */
export function validarColecoes(lista: Colecao[] = todas): string[] {
  const erros: string[] = [];
  const vistos = new Set<string>();
  for (const c of lista) {
    const q = `coleção "${c.slug}"`;
    if (!SLUG.test(c.slug)) erros.push(`${q}: endereço com letras minúsculas, números e hífens.`);
    if (vistos.has(c.slug)) erros.push(`${q}: repetida.`);
    vistos.add(c.slug);
    if (!c.nome.trim()) erros.push(`${q}: falta o nome.`);
    if (c.resumo.length < 50 || c.resumo.length > 200) erros.push(`${q}: o resumo precisa ter entre 50 e 200 caracteres.`);
    if (!c.capa.src.startsWith("/media/")) erros.push(`${q}: a capa precisa ser uma foto real em public/media/.`);
    if (!c.capa.alt.trim()) erros.push(`${q}: capa sem texto alternativo.`);
    if (c.lancadaEm && !/^\d{4}-\d{2}-\d{2}$/.test(c.lancadaEm)) erros.push(`${q}: data no formato AAAA-MM-DD.`);
    if (!c.href && !c.descricao?.length) erros.push(`${q}: sem página própria, precisa de descrição.`);
  }
  return erros;
}
