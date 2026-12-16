import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { AvisoPrevia, LeituraComIndice, MosaicoDeFotos, ListaTopicos, TextoOficial, type SecaoConteudoDef } from "@/components/conteudo/Blocos";
import { FrameMeasures } from "@/components/product/FrameMeasures";
import { CONTEUDO, faltamParaPagina, paginaPronta } from "@/data/conteudo";
import { colecoes } from "@/data/colecoes";
import { imagemDaMarca } from "@/data/imagens-conteudo";
import { colecaoHref } from "@/lib/colecoes";
import { pageMetadata } from "@/lib/seo";

const pronta = paginaPronta("/materiais");

export const metadata: Metadata = pageMetadata({
  title: "Materiais e características",
  description:
    "Materiais das armações, lentes e tratamentos, como ler as medidas de uma armação e como cuidar dos óculos, com as informações oficiais da DT Log e dos fabricantes.",
  path: "/materiais",
  // Fora dos buscadores até chegarem os materiais oficiais (src/data/conteudo.ts).
  noindex: !pronta,
});

const fotossensivel = colecoes.find((c) => c.slug === "fotossensivel");

const secoes: SecaoConteudoDef[] = [
  {
    id: "armacoes",
    titulo: "Materiais das armações",
    conteudo: <ListaTopicos bloco={CONTEUDO.materiais} />,
  },
  {
    id: "lentes",
    titulo: "Lentes e tratamentos",
    conteudo: (
      <>
        {fotossensivel && (
          <div className="not-prose rounded-[22px] bg-ink p-6 text-paper md:p-8">
            <p className="label text-paper/60">Lentes fotocromáticas · {fotossensivel.nome}</p>
            {/* Informado pela DT Log em 2026-12-10 (src/data/media.ts). */}
            <p className="mt-4 max-w-[52ch] text-[17px] leading-relaxed">
              Escurecem com os raios UV e clareiam de volta em ambientes fechados ou sem UV.
            </p>
            <Link href={colecaoHref(fotossensivel)} data-btn="" className="link-line mt-5 inline-block text-[14px] font-[560] text-paper">
              Ver a coleção e o teste virtual da lente
            </Link>
          </div>
        )}
        <ListaTopicos bloco={CONTEUDO.lentes} />
      </>
    ),
  },
  {
    id: "medidas",
    titulo: "Medidas da armação",
    conteudo: (
      <>
        <p>
          Na página de cada modelo, a seção Medidas mostra estes quatro números, em milímetros, quando eles são informados no cadastro do
          produto. O desenho é um esquema neutro e não representa o formato de nenhum modelo.
        </p>
        <div className="not-prose !mt-8 rounded-[22px] border border-ink/10 p-5 md:p-8">
          <FrameMeasures explicacao />
        </div>
      </>
    ),
  },
  {
    id: "cuidados",
    titulo: "Cuidados e conservação",
    conteudo: <TextoOficial bloco={CONTEUDO.cuidados} />,
  },
];

export default function MateriaisPage() {
  const fotos = ["vdt-titanio", "icon", "vdt"].map((m) => imagemDaMarca(m, "tile")).filter((x) => !!x);
  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { label: "Materiais e características" }]} eyebrow="Produto" title="Materiais e" accent="características" size="md">
        <p className="mt-6 max-w-[58ch] text-[18px] leading-relaxed text-graphite">
          Do que são feitas as armações, as lentes e os tratamentos, como ler as medidas e como cuidar dos óculos.
        </p>
      </PageHeader>

      <div className="container-dt pb-14 md:pb-24">
        <MosaicoDeFotos imagens={fotos} priority legenda="Armações VDT TITANIO, ICON e VDT, de perto. Fotografias reais." />
      </div>

      <LeituraComIndice secoes={secoes} aviso={!pronta && <AvisoPrevia faltam={faltamParaPagina("/materiais")} />} />
    </>
  );
}
