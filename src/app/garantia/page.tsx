import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalPage, type Secao } from "@/components/legal/InstitutionalPage";
import { Campo } from "@/components/legal/Campo";
import { LEI } from "@/data/empresa";
import { TEXTOS } from "@/data/institucional";
import { pageMetadata } from "@/lib/seo";

const DESCRICAO = "Garantia legal e garantia adicional dos produtos da DT Log: prazos, cobertura e como acionar.";

export const metadata: Metadata = pageMetadata({ title: "Garantia", description: DESCRICAO, path: "/garantia", noindex: TEXTOS.preliminar });

const secoes: Secao[] = [
  {
    id: "legal",
    titulo: "Garantia legal",
    conteudo: (
      <>
        <p>
          Todo produto tem garantia legal, que não depende de termo escrito (Código de Defesa do Consumidor, art. 24). Para produtos
          duráveis, como armações e óculos, o prazo para reclamar de um defeito é de {LEI.garantiaLegalDuraveisDias} dias (art. 26, II):
        </p>
        <ul>
          <li>defeito aparente: o prazo conta a partir da entrega;</li>
          <li>defeito que só aparece com o uso (oculto): o prazo conta a partir de quando ele aparece (art. 26, §3º).</li>
        </ul>
        <p>
          Se o defeito não for resolvido em até 30 dias, você escolhe entre: troca por outro produto em perfeitas condições, devolução do
          valor pago com atualização ou abatimento proporcional do preço (art. 18, §1º).
        </p>
      </>
    ),
  },
  {
    id: "adicional",
    titulo: "Garantia adicional",
    conteudo: (
      <p>
        Prazo e quem oferece: <Campo id="garantiaContratual" rotulo="garantia além da legal, prazo e quem oferece" />. A garantia adicional
        soma-se à legal, nunca a substitui (CDC, art. 50).
      </p>
    ),
  },
  {
    id: "cobertura",
    titulo: "O que é coberto",
    conteudo: (
      <p>
        <Campo id="coberturaGarantia" rotulo="o que a garantia cobre e o que não cobre" />.
      </p>
    ),
  },
  {
    id: "como-acionar",
    titulo: "Como acionar",
    conteudo: (
      <p>
        <Campo id="acionarGarantia" rotulo="como acionar e documentos" />. Dúvidas: <Link href="/atendimento">Atendimento</Link>.
      </p>
    ),
  },
];

export default function Page() {
  return (
    <InstitutionalPage href="/garantia" titulo="Garantia" resumo="Prazos, cobertura e como acionar a garantia dos produtos." secoes={secoes} />
  );
}
