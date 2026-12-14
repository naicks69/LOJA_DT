import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalPage, type Secao } from "@/components/legal/InstitutionalPage";
import { ConsentStatus } from "@/components/consent/ConsentStatus";
import { CATEGORIAS, LOG_URL, VALIDADE_DIAS, VERSAO_POLITICA } from "@/lib/consent/config";
import { ARMAZENAMENTO_ESSENCIAL } from "@/lib/consent/armazenamento";
import { INTEGRACOES } from "@/lib/consent/integracoes";
import { TEXTOS } from "@/data/institucional";
import { pageMetadata } from "@/lib/seo";

const DESCRICAO = "Quais cookies e armazenamentos o site da DT Log usa, para quê, por quanto tempo e como mudar ou revogar suas escolhas.";

export const metadata: Metadata = pageMetadata({ title: "Política de Cookies", description: DESCRICAO, path: "/politica-de-cookies", noindex: TEXTOS.preliminar });

const ROTULO_CATEGORIA = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.titulo]));
const meses = VALIDADE_DIAS === 365 ? "12 meses" : `${VALIDADE_DIAS} dias`;

const secoes: Secao[] = [
  {
    id: "sua-escolha",
    titulo: "Sua escolha",
    conteudo: <ConsentStatus />,
  },
  {
    id: "o-que-sao",
    titulo: "O que são cookies",
    conteudo: (
      <p>
        Cookies são pequenos arquivos que um site grava no seu navegador. O armazenamento local funciona de forma parecida e também é
        tratado aqui. Eles podem ser essenciais (sem eles o site não funciona direito) ou opcionais (estatísticas e publicidade).
      </p>
    ),
  },
  {
    id: "categorias",
    titulo: "Categorias",
    conteudo: (
      <>
        <ul>
          {CATEGORIAS.map((c) => (
            <li key={c.id}>
              <strong>{c.titulo}</strong>
              {c.obrigatoria ? " (sempre ativos)" : " (só com a sua permissão)"}: {c.descricao}
            </li>
          ))}
        </ul>
        <p>As categorias opcionais começam desligadas. Enquanto você não escolhe, nada opcional roda.</p>
      </>
    ),
  },
  {
    id: "em-uso",
    titulo: "O que o site usa hoje",
    conteudo: (
      <>
        <div className="tabela empilhar">
          <table>
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Categoria</th>
                <th scope="col">Para que serve</th>
                <th scope="col">Duração</th>
              </tr>
            </thead>
            <tbody>
              {ARMAZENAMENTO_ESSENCIAL.map((i) => (
                <tr key={i.nome}>
                  <td>
                    <code>{i.nome}</code>
                    <span className="mt-1 block text-[12px] font-[400] text-steel">{i.tipo} · DT Log</span>
                  </td>
                  <td data-label="Categoria">{ROTULO_CATEGORIA.necessarios}</td>
                  <td data-label="Para que serve">{i.finalidade}</td>
                  <td data-label="Duração">{i.duracao}</td>
                </tr>
              ))}
              {INTEGRACOES.flatMap((f) =>
                f.cookies.map((c) => (
                  <tr key={`${f.id}-${c.nome}`}>
                    <td>
                      <code>{c.nome}</code>
                      <span className="mt-1 block text-[12px] font-[400] text-steel">Cookie · {f.nome} ({f.fornecedor})</span>
                    </td>
                    <td data-label="Categoria">{ROTULO_CATEGORIA[f.categoria]}</td>
                    <td data-label="Para que serve">{f.finalidade}</td>
                    <td data-label="Duração">{c.duracao}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
        {INTEGRACOES.length === 0 && <p>Nenhuma ferramenta de análise ou de publicidade está ativa no site hoje.</p>}
      </>
    ),
  },
  {
    id: "terceiros",
    titulo: "Ferramentas de terceiros",
    conteudo: INTEGRACOES.length ? (
      <ul>
        {INTEGRACOES.map((f) => (
          <li key={f.id}>
            <strong>{f.nome}</strong> ({f.fornecedor}) — {ROTULO_CATEGORIA[f.categoria].toLowerCase()}. {f.finalidade}{" "}
            <a href={f.politica} target="_blank" rel="noopener noreferrer">
              Política de privacidade do fornecedor
            </a>
            .
          </li>
        ))}
      </ul>
    ) : (
      <p>
        Hoje não há nenhuma. Se a DT Log adotar ferramentas como estatísticas de visitas ou pixels de redes sociais, elas aparecem nesta
        página com fornecedor, finalidade, cookies e duração, e o aviso de cookies volta a aparecer para você decidir.
      </p>
    ),
  },
  {
    id: "validade",
    titulo: "Validade, mudança e revogação",
    conteudo: (
      <ul>
        <li>Sua escolha vale por {meses}. Depois disso, o aviso aparece de novo.</li>
        <li>Se esta política mudar de forma relevante (por exemplo, uma ferramenta nova), o aviso também volta.</li>
        <li>
          Retirar o consentimento é tão simples quanto dar: use “Preferências de cookies” no rodapé de qualquer página ou os botões em{" "}
          <a href="#sua-escolha">Sua escolha</a>. Ao revogar, os cookies das ferramentas afetadas são apagados e a página é recarregada.
        </li>
      </ul>
    ),
  },
  {
    id: "navegador",
    titulo: "Pelo navegador",
    conteudo: (
      <p>
        Você também pode apagar ou bloquear cookies nas configurações do navegador. Bloquear os essenciais pode fazer a sacola e os
        favoritos pararem de funcionar.
      </p>
    ),
  },
  {
    id: "registro",
    titulo: "Registro da sua escolha",
    conteudo: (
      <p>
        Sua escolha fica registrada no seu navegador com data e hora, versão desta política (atual: {VERSAO_POLITICA}) e histórico de
        alterações. O registro não contém dados pessoais: só um código aleatório.{" "}
        {LOG_URL
          ? "Uma cópia desse registro (sem dados pessoais) é enviada à DT Log como comprovante."
          : "Hoje o registro fica apenas no seu navegador."}{" "}
        Mais sobre dados pessoais na <Link href="/politica-de-privacidade">Política de Privacidade</Link>.
      </p>
    ),
  },
];

export default function Page() {
  return (
    <InstitutionalPage
      href="/politica-de-cookies"
      titulo="Política de Cookies"
      resumo="Quais cookies e armazenamentos o site usa, para quê, por quanto tempo e como você muda ou revoga suas escolhas."
      secoes={secoes}
    />
  );
}
