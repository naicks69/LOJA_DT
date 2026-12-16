import { brands } from "@/data/brands";
import { paginaPronta } from "@/data/conteudo";
import { CATEGORIAS_EDITORIAIS } from "@/data/editorial";
import { PAGINAS_INSTITUCIONAIS, TEXTOS } from "@/data/institucional";
import { getAllProducts } from "@/lib/catalog";
import { colecoesNoModeloComum, colecoesPublicadas } from "@/lib/colecoes";
import { artigoHref, artigosDaCategoria, artigosPublicados } from "@/lib/editorial";
import { getPublishedNews } from "@/lib/news";

/**
 * Só entram páginas que podem aparecer nos buscadores: as que ainda esperam texto oficial (Sobre,
 * Materiais, Editorial sem artigo, políticas preliminares) ficam de fora até ficarem prontas — a mesma
 * regra do noindex de cada página (docs/CONTEUDO-E-SEO.md).
 */
export function enderecosDoSitemap(hoje?: string): { path: string; prioridade: number; data?: string }[] {
  const fixas = ["", "/armacoes", "/marcas", "/lancamentos", "/colecoes", "/colecao-fotossensivel", "/novidades", "/fornecedores", "/perguntas-frequentes"];
  const lista: { path: string; prioridade: number; data?: string }[] = fixas.map((p) => ({ path: p, prioridade: p === "" ? 1 : 0.8 }));
  if (paginaPronta("/sobre")) lista.push({ path: "/sobre", prioridade: 0.7 });
  if (paginaPronta("/materiais")) lista.push({ path: "/materiais", prioridade: 0.6 });
  if (!TEXTOS.preliminar) for (const p of PAGINAS_INSTITUCIONAIS) if (!fixas.includes(p.href)) lista.push({ path: p.href, prioridade: 0.3 });
  for (const b of brands) lista.push({ path: `/marcas/${b.slug}`, prioridade: 0.7 });
  const modeloComum = new Set(colecoesNoModeloComum().map((c) => c.slug));
  for (const c of colecoesPublicadas(hoje)) if (modeloComum.has(c.slug)) lista.push({ path: `/colecoes/${c.slug}`, prioridade: 0.7 });
  for (const p of getAllProducts()) lista.push({ path: `/produto/${p.slug}`, prioridade: 0.6 });
  for (const n of getPublishedNews(hoje).filter((n) => n.body?.length)) lista.push({ path: `/novidades/${n.slug}`, prioridade: 0.6, data: n.date });
  const artigos = artigosPublicados(hoje);
  if (artigos.length) {
    lista.push({ path: "/editorial", prioridade: 0.6 });
    for (const c of CATEGORIAS_EDITORIAIS) if (artigosDaCategoria(c.slug, hoje).length) lista.push({ path: `/editorial/${c.slug}`, prioridade: 0.5 });
    for (const a of artigos) lista.push({ path: artigoHref(a), prioridade: 0.6, data: a.atualizadoEm ?? a.data });
  }
  return lista;
}
