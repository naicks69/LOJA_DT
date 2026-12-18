import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalPage, type Secao } from "@/components/legal/InstitutionalPage";
import { Campo } from "@/components/legal/Campo";
import { PagamentoInfo, PrecoInfo } from "@/components/legal/Condicoes";
import { LOJA } from "@/data/empresa";
import { TEXTOS } from "@/data/institucional";
import { pageMetadata } from "@/lib/seo";

const DESCRICAO = "Regras para usar o site da DT Log e comprar nele: preços, pagamento, pedidos, conteúdo e lei aplicável.";

export const metadata: Metadata = pageMetadata({ title: "Termos de Uso", description: DESCRICAO, path: "/termos-de-uso", noindex: TEXTOS.preliminar });

const secoes: Secao[] = [
  {
    id: "empresa",
    titulo: "Quem somos",
    conteudo: (
      <p>
        Este site é da DT Log: razão social <Campo id="razaoSocial" rotulo="razão social" />, CNPJ <Campo id="cnpj" />, endereço{" "}
        <Campo id="endereco" rotulo="endereço" />. Atendimento: telefone e WhatsApp <Campo id="telefone" />, e-mail <Campo id="email" />,{" "}
        <Campo id="horario" className="lowercase" />.
      </p>
    ),
  },
  {
    id: "aceitacao",
    titulo: "Uso destes termos",
    conteudo: (
      <>
        <p>
          Ao usar o site, você concorda com estes termos. Na compra, o aceite é pedido no checkout, antes de finalizar, junto com o resumo
          das condições do pedido.
        </p>
        <p>
          Quem pode comprar: <Campo id="publico" rotulo="consumidor final, revenda ou os dois" />. Idade mínima para criar conta e comprar:{" "}
          <Campo id="idadeMinima" rotulo="idade mínima" />.
        </p>
        <p id="pedido-minimo">
          Pedido mínimo: <Campo id="pedidoMinimo" rotulo="pedido mínimo" />.
        </p>
      </>
    ),
  },
  {
    id: "uso",
    titulo: "Uso do site",
    conteudo: (
      <>
        <p>O site serve para conhecer os produtos da DT Log e comprar. Não é permitido:</p>
        <ul>
          <li>tentar acessar áreas, sistemas ou dados sem autorização;</li>
          <li>atrapalhar o funcionamento do site, por exemplo com acessos automatizados em volume excessivo;</li>
          <li>usar o site ou o conteúdo dele para fins ilegais.</li>
        </ul>
      </>
    ),
  },
  {
    id: "conta",
    titulo: "Conta do cliente",
    conteudo: (
      <p>
        {LOJA.contaAtiva ? "" : "A conta do cliente ainda não está ativa. "}Com a conta ativa, você é responsável por informar dados
        verdadeiros e por manter a sua senha em sigilo. Se suspeitar de uso indevido, avise o <Link href="/atendimento">Atendimento</Link>.
      </p>
    ),
  },
  {
    id: "produtos",
    titulo: "Produtos e fotos",
    conteudo: (
      <ul>
        <li>As fotos mostram os produtos reais. A cor pode variar um pouco de acordo com a tela do aparelho.</li>
        <li>As medidas da armação aparecem na página do produto quando foram informadas.</li>
        <li>Itens marcados como “Demonstração” servem só para testar o site e não podem ser comprados.</li>
      </ul>
    ),
  },
  {
    id: "precos",
    titulo: "Preços",
    conteudo: (
      <>
        <p>
          <PrecoInfo />
        </p>
        <p>
          Erro evidente de preço ou falta de estoque: <Campo id="precoErro" rotulo="regra para erro de preço ou estoque" />.
        </p>
      </>
    ),
  },
  {
    id: "pagamento",
    titulo: "Pagamento",
    conteudo: (
      <p>
        <PagamentoInfo />
      </p>
    ),
  },
  {
    id: "pedido",
    titulo: "Pedido e confirmação",
    conteudo: (
      <p>
        Antes de finalizar, o checkout mostra um resumo do pedido: produtos, valores, entrega, forma de pagamento e as condições de
        desistência e troca (Decreto 7.962/2013, art. 4º). Depois da compra, a confirmação é enviada por{" "}
        <Campo id="confirmacaoPedido" rotulo="meio de confirmação do pedido" />.
        {!LOJA.pagamentosAtivos && " Hoje o site está em teste: só as contas liberadas pela DT Log fazem pedido, e o site não faz nenhuma cobrança (o boleto é da DT Log)."}
      </p>
    ),
  },
  {
    id: "entrega-trocas-garantia",
    titulo: "Entrega, trocas e garantia",
    conteudo: (
      <ul>
        <li>
          Prazos, valores e regiões: <Link href="/politica-de-entrega">Política de Entrega</Link>.
        </li>
        <li>
          Desistência, trocas, devoluções e reembolso: <Link href="/trocas-e-devolucoes">Trocas e Devoluções</Link>.
        </li>
        <li>
          Defeitos: <Link href="/garantia">Garantia</Link>.
        </li>
      </ul>
    ),
  },
  {
    id: "conteudo",
    titulo: "Conteúdo e marcas",
    conteudo: (
      <p>
        Fotos, vídeos e textos do site são do acervo da DT Log e não podem ser copiados para uso comercial sem autorização. As marcas dos
        produtos pertencem aos seus titulares.
      </p>
    ),
  },
  {
    id: "links",
    titulo: "Links para outros serviços",
    conteudo: (
      <p>
        Alguns botões levam a serviços de terceiros, como o WhatsApp. Ao usá-los, valem os termos e a política de privacidade desses
        serviços.
      </p>
    ),
  },
  {
    id: "disponibilidade",
    titulo: "Disponibilidade do site",
    conteudo: <p>O site pode ficar fora do ar por manutenção ou falhas técnicas.</p>,
  },
  {
    id: "privacidade",
    titulo: "Privacidade e cookies",
    conteudo: (
      <p>
        O tratamento de dados pessoais está na <Link href="/politica-de-privacidade">Política de Privacidade</Link>, e o uso de cookies, na{" "}
        <Link href="/politica-de-cookies">Política de Cookies</Link>.
      </p>
    ),
  },
  {
    id: "lei",
    titulo: "Lei aplicável e foro",
    conteudo: (
      <p>
        Vale a lei brasileira. O consumidor pode entrar com ação no foro do seu próprio domicílio (Código de Defesa do Consumidor, art. 101,
        I). Nos demais casos: foro de <Campo id="foro" rotulo="cidade e UF do foro" />.
      </p>
    ),
  },
];

export default function Page() {
  return (
    <InstitutionalPage
      href="/termos-de-uso"
      titulo="Termos de Uso"
      resumo="Regras para usar o site da DT Log e comprar nele."
      secoes={secoes}
    />
  );
}
