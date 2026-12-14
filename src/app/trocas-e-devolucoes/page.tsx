import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalPage, type Secao } from "@/components/legal/InstitutionalPage";
import { Campo } from "@/components/legal/Campo";
import { LEI } from "@/data/empresa";
import { TEXTOS } from "@/data/institucional";
import { pageMetadata } from "@/lib/seo";

const DESCRICAO = "Como desistir de uma compra, cancelar um pedido, trocar ou devolver um produto e receber o reembolso na DT Log.";

export const metadata: Metadata = pageMetadata({ title: "Trocas e Devoluções", description: DESCRICAO, path: "/trocas-e-devolucoes", noindex: TEXTOS.preliminar });

const secoes: Secao[] = [
  {
    id: "arrependimento",
    titulo: `Desistência em até ${LEI.arrependimentoDias} dias`,
    conteudo: (
      <>
        <p>
          Em compras feitas pela internet, você pode desistir em até {LEI.arrependimentoDias} dias, contados do recebimento do produto, sem
          precisar dizer o motivo. É o direito de arrependimento (Código de Defesa do Consumidor, art. 49).
        </p>
        <p>
          Esta regra protege o consumidor. Compras para revenda seguem o acordo comercial: quem compra na loja é{" "}
          <Campo id="publico" rotulo="consumidor final, revenda ou os dois" />.
        </p>
      </>
    ),
  },
  {
    id: "como-pedir",
    titulo: "Como pedir",
    conteudo: (
      <p>
        Canal e passo a passo para desistência, troca ou devolução: <Campo id="canalTrocas" rotulo="canal e passo a passo" />. Dúvidas:{" "}
        <Link href="/atendimento">Atendimento</Link>.
      </p>
    ),
  },
  {
    id: "envio",
    titulo: "Envio do produto de volta",
    conteudo: (
      <ul>
        <li>
          Como o produto volta e quem paga esse frete em cada caso: <Campo id="logisticaReversa" rotulo="logística reversa e custo do frete" />.
        </li>
        <li>
          Como o produto deve ser devolvido: <Campo id="condicaoProduto" rotulo="embalagem, acessórios e nota fiscal" />.
        </li>
      </ul>
    ),
  },
  {
    id: "defeito",
    titulo: "Produto com defeito",
    conteudo: (
      <p>
        Defeito é coberto pela garantia: você tem {LEI.garantiaLegalDuraveisDias} dias para reclamar (CDC, art. 26, II). Veja como funciona
        em <Link href="/garantia">Garantia</Link>.
      </p>
    ),
  },
  {
    id: "outras-trocas",
    titulo: "Troca por outro modelo, cor ou tamanho",
    conteudo: (
      <p>
        Fora do prazo de desistência e sem defeito, a troca depende da regra da DT Log:{" "}
        <Campo id="trocaOutrosMotivos" rotulo="se há troca por outros motivos e o prazo" />.
      </p>
    ),
  },
  {
    id: "cancelamento",
    titulo: "Cancelamento de pedido",
    conteudo: (
      <>
        <p>
          Antes do envio: <Campo id="cancelamentoPedido" rotulo="como cancelar antes do envio" />.
        </p>
        <p>Depois do envio, vale a desistência em até {LEI.arrependimentoDias} dias após o recebimento.</p>
      </>
    ),
  },
  {
    id: "reembolso",
    titulo: "Reembolso",
    conteudo: (
      <>
        <p>
          Na desistência, os valores pagos, a qualquer título, são devolvidos de imediato e com atualização monetária (CDC, art. 49,
          parágrafo único). Em compras no cartão, a desistência deve ser comunicada à administradora do cartão para que a cobrança não seja
          lançada na fatura ou seja estornada (Decreto 7.962/2013, art. 5º, §3º).
        </p>
        <ul>
          <li>
            Forma de reembolso: <Campo id="formaReembolso" rotulo="forma de reembolso por meio de pagamento" />.
          </li>
          <li>
            Prazo: <Campo id="prazoReembolso" rotulo="prazo do reembolso" />.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "personalizados",
    titulo: "Produtos personalizados",
    conteudo: (
      <p>
        <Campo id="personalizados" rotulo="se haverá produtos personalizados (ex.: com lentes de grau) e as regras" />.
      </p>
    ),
  },
];

export default function Page() {
  return (
    <InstitutionalPage
      href="/trocas-e-devolucoes"
      titulo="Trocas e Devoluções"
      resumo="Como desistir de uma compra, cancelar um pedido, trocar ou devolver um produto e receber o reembolso."
      secoes={secoes}
    />
  );
}
