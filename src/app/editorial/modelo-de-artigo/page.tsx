import type { Metadata } from "next";
import { ArtigoView } from "@/components/conteudo/Artigo";
import type { Artigo } from "@/data/editorial";
import { imagemDaMarca } from "@/data/imagens-conteudo";
import { pageMetadata } from "@/lib/seo";

/**
 * Prévia do modelo de artigo (para a DT Log ver como um artigo vai ficar antes de escrever o primeiro).
 * Os textos descrevem o que vai em cada parte; não é um artigo. Fica sempre fora dos buscadores, do
 * sitemap e dos menus.
 */
export const metadata: Metadata = pageMetadata({
  title: "Modelo de artigo (prévia)",
  description: "Prévia do formato dos artigos editoriais da DT Log.",
  path: "/editorial/modelo-de-artigo",
  noindex: true,
});

const capa = imagemDaMarca("vdt-plus")!;

const modelo: Artigo = {
  slug: "modelo-de-artigo",
  categoria: "cuidados-com-armacoes",
  titulo: "Título do artigo, aprovado pela DT Log",
  resumo: "Resumo de uma ou duas frases (50 a 160 caracteres). Também é a descrição que aparece nos buscadores.",
  data: "2000-01-01",
  autor: "Nome de quem escreveu",
  revisadoPor: "Nome de quem revisou",
  capa: { ...capa, alt: `Imagem de exemplo do acervo DT Log: ${capa.alt.charAt(0).toLowerCase()}${capa.alt.slice(1)}` },
  creditoCapa: "Crédito da foto (no artigo real: foto própria da DT Log ou licenciada).",
  blocos: [
    { tipo: "paragrafo", texto: "Parágrafo de abertura: apresenta o assunto em duas ou três frases e diz o que a pessoa vai encontrar no artigo." },
    { tipo: "subtitulo", texto: "Intertítulo de uma parte do artigo" },
    { tipo: "paragrafo", texto: "Texto da parte. Cada informação técnica (material, lente, tratamento) precisa vir da DT Log ou do fabricante." },
    { tipo: "lista", itens: ["Item de uma lista curta.", "Outro item da lista.", "Mais um item, se precisar."] },
    { tipo: "citacao", texto: "Frase de destaque de alguém da equipe, com o nome logo abaixo.", autor: "Nome e função" },
    { tipo: "subtitulo", texto: "Outra parte do artigo" },
    { tipo: "paragrafo", texto: "Fechamento: retoma a ideia principal e, quando fizer sentido, indica as marcas ou a coleção relacionadas." },
  ],
  relacionados: { marcas: ["vdt-plus"], colecoes: ["fotossensivel"] },
};

export default function ModeloDeArtigoPage() {
  return (
    <>
      <div className="container-dt pt-24 md:pt-28">
        <div role="note" className="rounded-[18px] border border-dashed border-signal/60 bg-signal/[0.04] p-4 text-[14px] leading-relaxed text-graphite md:p-5">
          <strong className="font-[600] text-ink">Modelo de artigo (prévia).</strong> Os textos abaixo explicam o que vai em cada parte; nada aqui é
          um artigo publicado. Esta página não aparece nos menus nem nos buscadores. Para publicar, veja src/data/editorial.ts e
          docs/CONTEUDO-E-SEO.md.
        </div>
      </div>
      <div className="-mt-20 md:-mt-24">
        <ArtigoView artigo={modelo} modelo />
      </div>
    </>
  );
}
