import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalPage, type Secao } from "@/components/legal/InstitutionalPage";
import { Campo } from "@/components/legal/Campo";
import { CookiePreferencesButton } from "@/components/consent/CookiePreferencesButton";
import { LEI, LOJA } from "@/data/empresa";
import { TEXTOS } from "@/data/institucional";
import { pageMetadata } from "@/lib/seo";

const DESCRICAO = "Como a DT Log trata dados pessoais no site: o que é coletado, para quê, com quem é compartilhado e como exercer seus direitos (LGPD).";

export const metadata: Metadata = pageMetadata({ title: "Política de Privacidade", description: DESCRICAO, path: "/politica-de-privacidade", noindex: TEXTOS.preliminar });

// Fase de teste (2026-12-18): só as contas liberadas pela DT Log (CONTA_TESTE_EMAILS e CONTA_ADMIN_EMAILS) entram e fazem pedido.
const hojeNada =
  "Hoje só as lojas com conta de teste liberada pela DT Log entram: o nome, o nome da loja, o CNPJ, o e-mail e a senha (guardada só como código embaralhado) ficam no banco de dados do site. Para os outros visitantes, o formulário só confere os dados na tela e nada é enviado nem guardado.";
const hojeNadaCheckout =
  "Hoje só as lojas com conta de teste liberada pela DT Log enviam pedido: o nome de contato, o telefone, o endereço de entrega e as peças ficam no banco de dados do site (sem CPF: a loja compra pelo CNPJ da conta). Para os outros visitantes, o formulário só confere os dados na tela e nada é enviado; o que foi digitado (menos o CPF) fica só nesta aba do navegador e some quando ela é fechada.";

const secoes: Secao[] = [
  {
    id: "controlador",
    titulo: "Quem é responsável pelos seus dados",
    conteudo: (
      <>
        <p>
          A responsável pelo tratamento dos dados pessoais neste site (controladora, na linguagem da LGPD) é a DT Log: razão social{" "}
          <Campo id="razaoSocial" rotulo="razão social" />, CNPJ <Campo id="cnpj" />, endereço <Campo id="endereco" rotulo="endereço" />.
        </p>
        <p>
          Encarregado pelo tratamento de dados (LGPD, art. 41): <Campo id="encarregado" rotulo="nome e contato do encarregado" />.
        </p>
        <p>
          Canal para assuntos de privacidade: <Campo id="canalPrivacidade" rotulo="e-mail ou formulário de privacidade" />.
        </p>
      </>
    ),
  },
  {
    id: "dados",
    titulo: "Quais dados o site trata hoje",
    conteudo: (
      <>
        <p>Levantamento feito sobre o funcionamento atual do site, em 14 de dezembro de 2026 (relatos técnicos de falha incluídos em 15 de dezembro de 2026).</p>
        <div className="tabela empilhar">
          <table>
            <thead>
              <tr>
                <th scope="col">Situação</th>
                <th scope="col">Dados</th>
                <th scope="col">Onde ficam</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Navegação</td>
                <td data-label="Dados">Endereço IP, data e hora, páginas acessadas, navegador e sistema (registros técnicos de acesso).</td>
                <td data-label="Onde ficam">No serviço de hospedagem do site, para o site funcionar e para segurança.</td>
              </tr>
              <tr>
                <td>Sacola e favoritos</td>
                <td data-label="Dados">Produtos, cores, quantidades e preços exibidos.</td>
                <td data-label="Onde ficam">Só no seu navegador. Não são enviados à DT Log.</td>
              </tr>
              <tr>
                <td>Escolha de cookies</td>
                <td data-label="Dados">Data, versão da política e categorias permitidas, com um código aleatório que não identifica você.</td>
                <td data-label="Onde ficam">Só no seu navegador.</td>
              </tr>
              <tr>
                <td>Conta do cliente</td>
                <td data-label="Dados">Nome, e-mail e senha.</td>
                <td data-label="Onde ficam">
                  {LOJA.contaAtiva ? "Na plataforma da loja: " : `${hojeNada} Quando a conta for ativada, os dados ficarão na plataforma da loja: `}
                  <Campo id="plataforma" rotulo="plataforma da loja" />.
                </td>
              </tr>
              <tr>
                <td>Checkout</td>
                <td data-label="Dados">Nome, e-mail, telefone, CPF (para a nota fiscal) e endereço de entrega.</td>
                <td data-label="Onde ficam">
                  {LOJA.pagamentosAtivos ? "" : `${hojeNadaCheckout} `}Com a compra ativada: plataforma da loja e empresa de pagamento (
                  <Campo id="gateway" rotulo="gateway de pagamento" />
                  ). Os dados do cartão são digitados no ambiente da empresa de pagamento e não passam pela DT Log.
                </td>
              </tr>
              <tr>
                <td>Relatos técnicos de falha</td>
                <td data-label="Dados">
                  Quando algo falha ou fica lento no site: tipo da falha, página (sem o que vem depois de “?”), horário, tipo de aparelho
                  (celular, tablet ou computador) e tempos de carregamento. Não inclui nome, e-mail, CPF, o que você digitou nem endereço IP.
                </td>
                <td data-label="Onde ficam">Nos registros do serviço de hospedagem do site, para encontrar e corrigir falhas.</td>
              </tr>
              <tr>
                <td>Atendimento</td>
                <td data-label="Dados">O que você enviar por telefone, WhatsApp ou e-mail.</td>
                <td data-label="Onde ficam">Nos canais de atendimento. O WhatsApp é um serviço da Meta, com política de privacidade própria.</td>
              </tr>
              <tr>
                <td>Análise e publicidade</td>
                <td data-label="Dados">Nenhum dado: não há ferramentas de análise, pixels ou publicidade ativos.</td>
                <td data-label="Onde ficam">
                  Se forem adotadas, só funcionam com a sua permissão (veja a <Link href="/politica-de-cookies">Política de Cookies</Link>).
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          <strong>Só o necessário.</strong> O site pede apenas os dados usados para entregar o pedido, emitir a nota fiscal e falar com você.
          Não pede dados sensíveis (como saúde, religião, origem racial ou biometria).
        </p>
        <p>
          Receitas de óculos (grau) são dados de saúde, considerados sensíveis pela LGPD (arts. 5º, II, e 11). O site não recebe receitas
          hoje; se isso mudar, esta política precisa ser atualizada antes.
        </p>
      </>
    ),
  },
  {
    id: "finalidades",
    titulo: "Para que os dados são usados",
    conteudo: (
      <>
        <div className="tabela empilhar">
          <table>
            <thead>
              <tr>
                <th scope="col">Finalidade</th>
                <th scope="col">Base legal (LGPD, art. 7º)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Manter a sacola e os favoritos e preparar a compra</td>
                <td data-label="Base legal (LGPD, art. 7º)">Procedimentos preliminares e execução de contrato, a seu pedido (inciso V)</td>
              </tr>
              <tr>
                <td>Processar pedidos, pagamento, entrega e atendimento</td>
                <td data-label="Base legal (LGPD, art. 7º)">Execução de contrato (inciso V)</td>
              </tr>
              <tr>
                <td>Emitir nota fiscal e cumprir obrigações legais</td>
                <td data-label="Base legal (LGPD, art. 7º)">Cumprimento de obrigação legal ou regulatória (inciso II)</td>
              </tr>
              <tr>
                <td>Encontrar e corrigir falhas e lentidão do site (relatos técnicos, sem dados de identificação)</td>
                <td data-label="Base legal (LGPD, art. 7º)">Legítimo interesse (inciso IX)</td>
              </tr>
              <tr>
                <td>Guardar registros de acesso e proteger o site contra fraudes e ataques</td>
                <td data-label="Base legal (LGPD, art. 7º)">Obrigação legal (Marco Civil da Internet, art. 15) e legítimo interesse (inciso IX)</td>
              </tr>
              <tr>
                <td>Estatísticas de uso e publicidade, se adotadas</td>
                <td data-label="Base legal (LGPD, art. 7º)">Consentimento (inciso I), dado na escolha de cookies</td>
              </tr>
              <tr>
                <td>Comunicações de marketing</td>
                <td data-label="Base legal (LGPD, art. 7º)">
                  <Campo id="comunicacoes" rotulo="se haverá e-mail/WhatsApp de marketing e a base legal" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>As bases legais acima devem ser confirmadas na revisão jurídica.</p>
      </>
    ),
  },
  {
    id: "compartilhamento",
    titulo: "Com quem os dados são compartilhados",
    conteudo: (
      <>
        <p>Somente com quem precisa deles para o site e a compra funcionarem:</p>
        <ul>
          <li>Serviço de hospedagem do site (registros técnicos de acesso e relatos técnicos de falha).</li>
          <li>
            Plataforma da loja, que guardará cadastros e pedidos: <Campo id="plataforma" rotulo="plataforma da loja" />.
          </li>
          <li>
            Empresa de pagamento: <Campo id="gateway" rotulo="gateway de pagamento" />.
          </li>
          <li>
            Transportadoras, para a entrega (nome, telefone e endereço): <Campo id="transportadorasDados" rotulo="transportadoras" />.
          </li>
          <li>Autoridades públicas, quando a lei ou uma ordem judicial exigir.</li>
        </ul>
      </>
    ),
  },
  {
    id: "internacional",
    titulo: "Transferência para outros países",
    conteudo: (
      <p>
        Alguns fornecedores de tecnologia podem guardar dados em servidores fora do Brasil. Países ou regiões:{" "}
        <Campo id="servidores" rotulo="local dos servidores" />. Nesses casos, a transferência segue as regras do art. 33 da LGPD.
      </p>
    ),
  },
  {
    id: "retencao",
    titulo: "Por quanto tempo os dados são guardados",
    conteudo: (
      <ul>
        <li>
          Registros de acesso ao site: pelo menos {LEI.registrosAcessoMeses} meses, como exige o Marco Civil da Internet (art. 15).
        </li>
        <li>
          Pedidos e notas fiscais: <Campo id="retencaoPedidos" rotulo="prazo de guarda de pedidos e notas" />.
        </li>
        <li>
          Cadastro de clientes sem compras: <Campo id="retencaoCadastro" rotulo="prazo de guarda do cadastro" />.
        </li>
        <li>
          Sacola, favoritos e escolha de cookies: no seu navegador, até você apagar (a escolha de cookies vale por 12 meses).
        </li>
      </ul>
    ),
  },
  {
    id: "direitos",
    titulo: "Seus direitos",
    conteudo: (
      <>
        <p>Pela LGPD (art. 18), você pode pedir a qualquer momento:</p>
        <ul>
          <li>confirmação de que a DT Log trata dados seus e acesso a eles;</li>
          <li>correção de dados incompletos, errados ou desatualizados;</li>
          <li>anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desacordo com a lei;</li>
          <li>portabilidade dos dados a outro fornecedor;</li>
          <li>eliminação dos dados tratados com base no seu consentimento;</li>
          <li>informação sobre com quem os dados foram compartilhados;</li>
          <li>informação sobre a possibilidade de não consentir e o que acontece se você não consentir;</li>
          <li>revogação do consentimento.</li>
        </ul>
        <p>Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>
      </>
    ),
  },
  {
    id: "como-pedir",
    titulo: "Como exercer seus direitos",
    conteudo: (
      <>
        <p>
          Envie o pedido pelo canal de privacidade: <Campo id="canalPrivacidade" rotulo="e-mail ou formulário de privacidade" />. A
          resposta completa é enviada em até {LEI.respostaTitularDias} dias (LGPD, art. 19, II). Para proteger seus dados, pode ser
          necessário confirmar sua identidade antes de atender o pedido.
        </p>
        <p>
          Cookies e ferramentas opcionais você controla sozinho, a qualquer momento:{" "}
          <CookiePreferencesButton className="font-[560] text-ink underline underline-offset-4 hover:text-signal">
            abrir preferências de cookies
          </CookiePreferencesButton>
          .
        </p>
      </>
    ),
  },
  {
    id: "seguranca",
    titulo: "Segurança",
    conteudo: (
      <>
        <ul>
          <li>O site usa conexão criptografada (HTTPS).</li>
          <li>Os dados do cartão serão digitados no ambiente da empresa de pagamento, sem passar pela DT Log.</li>
          <li>Sacola, favoritos e escolha de cookies ficam no seu aparelho e não são enviados à DT Log.</li>
          <li>
            Medidas internas: <Campo id="segurancaInterna" rotulo="medidas internas de segurança" />.
          </li>
        </ul>
        <p>
          Incidentes de segurança que possam causar risco ou dano relevante aos titulares devem ser comunicados à ANPD e às pessoas
          afetadas, como exige a LGPD (art. 48).
        </p>
      </>
    ),
  },
  {
    id: "criancas",
    titulo: "Crianças e adolescentes",
    conteudo: (
      <p>
        O catálogo tem linhas infantis. Idade mínima para criar conta e comprar: <Campo id="idadeMinima" rotulo="idade mínima" />. Dados
        de crianças e adolescentes só podem ser tratados no melhor interesse deles e, no caso de crianças, com o consentimento de um dos
        pais ou responsável (LGPD, art. 14).
      </p>
    ),
  },
  {
    id: "alteracoes",
    titulo: "Mudanças nesta política",
    conteudo: (
      <p>
        Quando esta política mudar, a data de atualização no topo da página muda junto. Se a mudança envolver novas ferramentas de
        cookies, o aviso de cookies aparece de novo para você escolher. Dúvidas: <Link href="/atendimento">Atendimento</Link>.
      </p>
    ),
  },
];

export default function Page() {
  return (
    <InstitutionalPage
      href="/politica-de-privacidade"
      titulo="Política de Privacidade"
      resumo="Como a DT Log trata dados pessoais neste site: o que é coletado hoje, para quê, com quem é compartilhado e como você exerce seus direitos pela Lei Geral de Proteção de Dados (Lei 13.709/2018)."
      secoes={secoes}
    />
  );
}
