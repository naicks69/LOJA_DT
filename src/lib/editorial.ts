import { artigos as todosArtigos, CATEGORIAS_EDITORIAIS, type Artigo, type CategoriaEditorialSlug } from "@/data/editorial";
import { brandSlugs } from "@/data/brands";
import { colecoes } from "@/data/colecoes";
import { todayISO } from "@/lib/format";

/** Artigos já no ar (data de publicação chegou), do mais recente para o mais antigo. */
export function artigosPublicados(hoje: string = todayISO(), lista: Artigo[] = todosArtigos): Artigo[] {
  return lista.filter((a) => a.data <= hoje).sort((a, b) => b.data.localeCompare(a.data) || a.titulo.localeCompare(b.titulo, "pt-BR"));
}

/** A área editorial só aparece (menus, sitemap, buscadores) com pelo menos um artigo publicado. */
export function editorialAtivo(hoje: string = todayISO(), lista: Artigo[] = todosArtigos): boolean {
  return artigosPublicados(hoje, lista).length > 0;
}

export function categoriaEditorial(slug: string) {
  return CATEGORIAS_EDITORIAIS.find((c) => c.slug === slug);
}

export function artigosDaCategoria(categoria: CategoriaEditorialSlug, hoje: string = todayISO(), lista: Artigo[] = todosArtigos): Artigo[] {
  return artigosPublicados(hoje, lista).filter((a) => a.categoria === categoria);
}

export function artigoPorSlug(categoria: string, slug: string, lista: Artigo[] = todosArtigos): Artigo | undefined {
  return lista.find((a) => a.categoria === categoria && a.slug === slug);
}

export const artigoHref = (a: Pick<Artigo, "categoria" | "slug">) => `/editorial/${a.categoria}/${a.slug}`;

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Confere os artigos antes da publicação: campos obrigatórios, endereço amigável, datas, resumo único e no
 * tamanho certo para os buscadores, imagens próprias com texto alternativo e relacionados que existem.
 * Devolve a lista de problemas (vazia = tudo certo). Rodado pelos testes (npm test).
 */
export function validarArtigos(lista: Artigo[] = todosArtigos): string[] {
  const erros: string[] = [];
  const vistos = new Set<string>();
  const titulos = new Set<string>();
  const resumos = new Set<string>();
  const marcas = new Set<string>(brandSlugs);
  const slugsColecoes = new Set(colecoes.map((c) => c.slug));
  const slugsArtigos = new Set(lista.map((a) => a.slug));

  for (const a of lista) {
    const q = `artigo "${a.slug}"`;
    if (!SLUG.test(a.slug)) erros.push(`${q}: endereço com letras minúsculas, números e hífens (sem acentos).`);
    const chave = `${a.categoria}/${a.slug}`;
    if (vistos.has(chave)) erros.push(`${q}: endereço repetido.`);
    vistos.add(chave);
    if (!categoriaEditorial(a.categoria)) erros.push(`${q}: categoria "${a.categoria}" não existe.`);
    if (!a.titulo.trim()) erros.push(`${q}: falta o título.`);
    if (a.titulo.length > 90) erros.push(`${q}: título longo demais (até 90 caracteres).`);
    if (titulos.has(a.titulo.trim().toLowerCase())) erros.push(`${q}: título repetido.`);
    titulos.add(a.titulo.trim().toLowerCase());
    if (a.resumo.length < 50 || a.resumo.length > 160) erros.push(`${q}: o resumo precisa ter entre 50 e 160 caracteres (tem ${a.resumo.length}).`);
    if (resumos.has(a.resumo.trim().toLowerCase())) erros.push(`${q}: resumo repetido (cada artigo precisa de uma descrição única).`);
    resumos.add(a.resumo.trim().toLowerCase());
    if (!DATA.test(a.data)) erros.push(`${q}: data de publicação no formato AAAA-MM-DD.`);
    if (a.atualizadoEm && (!DATA.test(a.atualizadoEm) || a.atualizadoEm < a.data)) erros.push(`${q}: data de atualização inválida.`);
    if (!a.autor.trim()) erros.push(`${q}: falta o autor.`);
    const imagens = [a.capa, ...a.blocos.flatMap((b) => (b.tipo === "imagem" ? [b.imagem] : []))];
    for (const img of imagens) {
      if (!img.src.startsWith("/media/")) erros.push(`${q}: imagem "${img.src}" precisa estar em public/media/ (foto própria ou licenciada).`);
      if (!img.alt.trim()) erros.push(`${q}: imagem "${img.src}" sem texto alternativo.`);
      if (!(img.width > 0 && img.height > 0)) erros.push(`${q}: imagem "${img.src}" sem largura e altura.`);
    }
    if (!a.blocos.length) erros.push(`${q}: sem texto.`);
    if (a.blocos[0]?.tipo !== "paragrafo") erros.push(`${q}: o texto começa com um parágrafo de abertura.`);
    for (const b of a.blocos) {
      if ((b.tipo === "paragrafo" || b.tipo === "subtitulo" || b.tipo === "citacao") && !b.texto.trim()) erros.push(`${q}: bloco "${b.tipo}" vazio.`);
      if (b.tipo === "lista" && !b.itens.length) erros.push(`${q}: lista vazia.`);
    }
    for (const m of a.relacionados?.marcas ?? []) if (!marcas.has(m)) erros.push(`${q}: marca relacionada "${m}" não existe.`);
    for (const c of a.relacionados?.colecoes ?? []) if (!slugsColecoes.has(c)) erros.push(`${q}: coleção relacionada "${c}" não existe.`);
    for (const r of a.relacionados?.artigos ?? []) if (!slugsArtigos.has(r) || r === a.slug) erros.push(`${q}: artigo relacionado "${r}" não existe.`);
  }
  return erros;
}

/** Tempo de leitura aproximado (200 palavras por minuto), para o cabeçalho do artigo. */
export function minutosDeLeitura(a: Pick<Artigo, "blocos">): number {
  const palavras = a.blocos
    .flatMap((b) => (b.tipo === "lista" ? b.itens : b.tipo === "imagem" ? [b.legenda ?? ""] : [b.texto]))
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(palavras / 200));
}
