import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalPage, type Secao } from "@/components/legal/InstitutionalPage";
import { Campo } from "@/components/legal/Campo";
import { LOJA } from "@/data/empresa";
import { TEXTOS } from "@/data/institucional";
import { pageMetadata } from "@/lib/seo";

const DESCRICAO = "Prazos, valores, regiões atendidas, transportadoras e recebimento dos pedidos da DT Log.";

export const metadata: Metadata = pageMetadata({ title: "Política de Entrega", description: DESCRICAO, path: "/politica-de-entrega", noindex: TEXTOS.preliminar });

const secoes: Secao[] = [
  {
    id: "prazo",
    titulo: "Prazo de entrega",
    conteudo: (
      <>
        <p>O prazo total é a soma de duas partes:</p>
        <ul>
          <li>
            Preparação e envio do pedido: <Campo id="prazoPostagem" rotulo="dias úteis para separar e enviar" />.
          </li>
          <li>Transporte até o seu endereço: calculado pelo CEP no checkout e mostrado antes de você finalizar.</li>
        </ul>
        {!LOJA.freteAtivo && (
          <p>
            <strong>Hoje:</strong> o cálculo de frete e prazo ainda não está ativo no site.
          </p>
        )}
      </>
    ),
  },
  {
    id: "valor",
    titulo: "Valor do frete",
    conteudo: (
      <>
        <p>O frete é calculado pelo CEP e aparece separado do preço dos produtos, antes da finalização.</p>
        <p>
          Frete grátis: <Campo id="freteGratis" rotulo="se há frete grátis e a regra" />.
        </p>
      </>
    ),
  },
  {
    id: "regioes",
    titulo: "Regiões atendidas",
    conteudo: (
      <p>
        <Campo id="areaEntrega" rotulo="regiões atendidas" />.
      </p>
    ),
  },
  {
    id: "transporte",
    titulo: "Transportadoras e rastreamento",
    conteudo: (
      <ul>
        <li>
          Quem entrega: <Campo id="transportadoras" rotulo="transportadoras ou Correios" />.
        </li>
        <li>
          Como acompanhar: <Campo id="rastreamento" rotulo="forma de rastreamento" />.
        </li>
      </ul>
    ),
  },
  {
    id: "recebimento",
    titulo: "Recebimento",
    conteudo: (
      <ul>
        <li>Confira o endereço com atenção antes de finalizar a compra.</li>
        <li>
          Se ninguém puder receber ou o endereço estiver errado: <Campo id="ausencia" rotulo="regra de tentativas e reenvio" />.
        </li>
        <li>
          Embalagem violada ou produto danificado na chegada: <Campo id="avaria" rotulo="o que fazer em caso de avaria" />.
        </li>
      </ul>
    ),
  },
  {
    id: "retirada",
    titulo: "Retirada",
    conteudo: (
      <p>
        <Campo id="retirada" rotulo="se há retirada no local, endereço e horário" />.
      </p>
    ),
  },
  {
    id: "duvidas",
    titulo: "Atrasos e dúvidas",
    conteudo: (
      <p>
        Se a entrega passar do prazo informado ou houver qualquer problema, fale com o <Link href="/atendimento">Atendimento</Link>. Para
        desistir depois de receber, veja <Link href="/trocas-e-devolucoes">Trocas e Devoluções</Link>.
      </p>
    ),
  },
];

export default function Page() {
  return (
    <InstitutionalPage
      href="/politica-de-entrega"
      titulo="Política de Entrega"
      resumo="Prazos, valores, regiões atendidas, transportadoras e o que fazer no recebimento."
      secoes={secoes}
    />
  );
}
