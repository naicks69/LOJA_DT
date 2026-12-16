import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { AvisoPrevia, CartaoDestino, ImagemAmpla, LeituraComIndice, ListaTopicos, TextoOficial, type SecaoConteudoDef } from "@/components/conteudo/Blocos";
import { IconArrowUpRight, IconChat } from "@/components/icons/Icons";
import { CONTEUDO, faltamParaPagina, paginaPronta } from "@/data/conteudo";
import { brands } from "@/data/brands";
import { suppliers } from "@/data/suppliers";
import { colecoes } from "@/data/colecoes";
import { IMAGENS_CONTEUDO, imagemDaMarca } from "@/data/imagens-conteudo";
import { CONTACT } from "@/lib/site";
import { pageMetadata } from "@/lib/seo";
import { colecaoHref } from "@/lib/colecoes";

const pronta = paginaPronta("/sobre");

/** Descrição para os buscadores: o primeiro parágrafo do posicionamento, quando a DT Log enviar. */
const posicionamento = CONTEUDO.posicionamento.valor?.[0];
const DESCRICAO =
  posicionamento && posicionamento.length <= 160
    ? posicionamento
    : `Quem é a DT Log: armações de grau, óculos de sol e clip-on de ${brands.length} marcas, a Coleção Fotossensível, os lançamentos com a Tina e os fornecedores homologados.`;

export const metadata: Metadata = pageMetadata({
  title: "Sobre a DT Log",
  description: DESCRICAO,
  path: "/sobre",
  // Fora dos buscadores até chegarem a história e o posicionamento oficiais (src/data/conteudo.ts).
  noindex: !pronta,
});

const fotossensivel = colecoes.find((c) => c.slug === "fotossensivel");

const secoes: SecaoConteudoDef[] = [
  {
    id: "historia",
    titulo: "História",
    conteudo: <TextoOficial bloco={CONTEUDO.historia} />,
  },
  {
    id: "identidade",
    titulo: "Identidade e posicionamento",
    conteudo: (
      <>
        <TextoOficial bloco={CONTEUDO.identidade} />
        <TextoOficial bloco={CONTEUDO.posicionamento} />
      </>
    ),
  },
  {
    id: "diferenciais",
    titulo: "Diferenciais",
    conteudo: <ListaTopicos bloco={CONTEUDO.diferenciais} />,
  },
  {
    id: "o-que-encontrar",
    titulo: "O que você encontra na DT Log",
    conteudo: (
      <>
        <p>
          Armações de grau, óculos de sol e clip-on de {brands.length} marcas, cada uma com fotografias reais de uma armação da linha. Os
          modelos entram no catálogo com fotos, cores e preços reais à medida que são cadastrados.
        </p>
        <ul className="not-prose !mt-8 grid gap-x-5 gap-y-10 sm:grid-cols-2">
          <li>
            <CartaoDestino
              href="/marcas"
              titulo={`As ${brands.length} marcas`}
              texto="Uma página para cada linha, com fotografias reais de uma armação."
              imagem={imagemDaMarca("vdt-gold")!}
            />
          </li>
          {fotossensivel && (
            <li>
              <CartaoDestino href={colecaoHref(fotossensivel)} titulo={fotossensivel.nome} texto={fotossensivel.resumo} imagem={fotossensivel.capa} />
            </li>
          )}
          <li>
            <CartaoDestino
              href="/lancamentos"
              titulo="Lançamentos com a Tina"
              texto="A embaixadora digital da DT Log apresenta os lançamentos, as notícias e as promoções."
              imagem={IMAGENS_CONTEUDO.tina}
              contain
            />
          </li>
          <li>
            <CartaoDestino
              href="/fornecedores"
              titulo="Fornecedores homologados"
              texto={`${suppliers.length} fornecedores para a sua ótica: grifes, como pedir, pedido mínimo e pagamento.`}
              imagem={IMAGENS_CONTEUDO.fornecedores}
            />
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "atendimento",
    titulo: "Atendimento",
    conteudo: (
      <>
        <p>
          Telefone e WhatsApp {CONTACT.phone}. {CONTACT.hours}.
        </p>
        <p>
          Dúvidas comuns estão em <Link href="/perguntas-frequentes">Perguntas frequentes</Link>; todos os canais e os dados da empresa, em{" "}
          <Link href="/atendimento">Atendimento e contato</Link>.
        </p>
        <p>
          <a
            href={CONTACT.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            data-btn=""
            className="inline-flex items-center gap-2.5 rounded-full bg-ink py-3 pl-5 pr-4 text-[14px] font-[560] text-paper transition-colors hover:bg-graphite"
          >
            <IconChat size={18} /> Chamar no WhatsApp <IconArrowUpRight size={16} />
            <span className="sr-only">(abre em nova aba)</span>
          </a>
        </p>
      </>
    ),
  },
];

export default function SobrePage() {
  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { label: "Sobre a DT Log" }]} eyebrow="Sobre" title="Sobre a" accent="DT Log">
        <p className="mt-6 max-w-[58ch] text-[18px] leading-relaxed text-graphite">
          Armações de grau, óculos de sol e clip-on de {brands.length} marcas, com os lançamentos e as novidades apresentados pela Tina, a
          embaixadora digital da DT Log.
        </p>
      </PageHeader>

      <div className="container-dt pb-14 md:pb-20">
        <ImagemAmpla imagem={IMAGENS_CONTEUDO.abertura} priority proporcao="aspect-[4/3] sm:aspect-[16/9] lg:aspect-[21/9]" legenda="Armação ICON, em quadro do filme de abertura da DT Log." />
      </div>

      <LeituraComIndice secoes={secoes} aviso={!pronta && <AvisoPrevia faltam={faltamParaPagina("/sobre")} />} />
    </>
  );
}
