import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { InstitutionalPage, type Secao } from "@/components/legal/InstitutionalPage";
import { Campo } from "@/components/legal/Campo";
import { CondicoesCompra } from "@/components/legal/Condicoes";
import { CookiePreferencesButton } from "@/components/consent/CookiePreferencesButton";
import { IconArrowUpRight, IconChat, IconClock, IconMail, IconPhone } from "@/components/icons/Icons";
import { PAGINAS_INSTITUCIONAIS, TEXTOS } from "@/data/institucional";
import { CONTACT } from "@/lib/site";
import { pageMetadata } from "@/lib/seo";

const DESCRICAO = "Telefone, WhatsApp, e-mail e horário de atendimento da DT Log, dados da empresa e condições de compra.";

export const metadata: Metadata = pageMetadata({ title: "Atendimento e contato", description: DESCRICAO, path: "/atendimento", noindex: TEXTOS.preliminar });

function Canal({ icon, rotulo, valor, href, externo }: { icon: ReactNode; rotulo: string; valor: string; href?: string; externo?: boolean }) {
  const corpo = (
    <>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-paper text-ink">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[12px] text-steel">{rotulo}</span>
        <span className="block break-words text-[16px] font-[600] text-ink">{valor}</span>
      </span>
    </>
  );
  const cls = "flex items-center gap-4 rounded-[18px] bg-mist p-4";
  return href ? (
    <a href={href} data-btn="" className={`${cls} transition-colors hover:bg-fog`} {...(externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {corpo}
      {externo && <span className="sr-only">(abre em nova aba)</span>}
    </a>
  ) : (
    <div className={cls}>{corpo}</div>
  );
}

const secoes: Secao[] = [
  {
    id: "canais",
    titulo: "Canais de atendimento",
    conteudo: (
      <>
        <div className="grid gap-3 sm:grid-cols-2">
          <Canal icon={<IconPhone size={18} />} rotulo="Telefone" valor={CONTACT.phone} href={CONTACT.phoneHref} />
          <Canal icon={<IconChat size={18} />} rotulo="WhatsApp" valor={CONTACT.whatsapp} href={CONTACT.whatsappHref} externo />
          <Canal icon={<IconMail size={18} />} rotulo="E-mail" valor={CONTACT.email} href={`mailto:${CONTACT.email}`} />
          <Canal icon={<IconClock size={18} />} rotulo="Horário" valor={CONTACT.hours} />
        </div>
        <p>
          Prazo de resposta: <Campo id="prazoResposta" rotulo="prazo de resposta" />.
        </p>
        <p>
          <a href={CONTACT.whatsappHref} target="_blank" rel="noopener noreferrer" data-btn="" className="inline-flex items-center gap-2.5 rounded-full bg-ink py-3 pl-5 pr-4 text-[14px] font-[560] text-paper transition-colors hover:bg-graphite">
            <IconChat size={18} /> Chamar no WhatsApp <IconArrowUpRight size={16} />
            <span className="sr-only">(abre em nova aba)</span>
          </a>
        </p>
      </>
    ),
  },
  {
    id: "empresa",
    titulo: "Dados da empresa",
    conteudo: (
      <div className="tabela">
        <table>
          <tbody>
            <tr>
              <td>Nome da loja</td>
              <td>
                <Campo id="nomeLoja" />
              </td>
            </tr>
            <tr>
              <td>Razão social</td>
              <td>
                <Campo id="razaoSocial" rotulo="razão social" />
              </td>
            </tr>
            <tr>
              <td>CNPJ</td>
              <td>
                <Campo id="cnpj" />
              </td>
            </tr>
            <tr>
              <td>Endereço</td>
              <td>
                <Campo id="endereco" rotulo="endereço completo" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    ),
  },
  {
    id: "privacidade",
    titulo: "Privacidade e dados pessoais",
    conteudo: (
      <>
        <p>
          Encarregado pelo tratamento de dados: <Campo id="encarregado" rotulo="nome e contato do encarregado" />. Pedidos sobre seus dados:{" "}
          <Campo id="canalPrivacidade" rotulo="canal de privacidade" />.
        </p>
        <p>
          Leia a <Link href="/politica-de-privacidade">Política de Privacidade</Link> ou{" "}
          <CookiePreferencesButton className="font-[560] text-ink underline underline-offset-4 hover:text-signal">
            altere suas preferências de cookies
          </CookiePreferencesButton>
          .
        </p>
      </>
    ),
  },
  {
    id: "condicoes-de-compra",
    titulo: "Condições de compra",
    conteudo: (
      <>
        <p>Resumo do que vale para cada compra. Os detalhes estão nas políticas indicadas em cada linha.</p>
        <CondicoesCompra variante="completa" />
      </>
    ),
  },
  {
    id: "politicas",
    titulo: "Políticas",
    conteudo: (
      <ul className="!pl-0 grid gap-2 sm:grid-cols-2 [&>li]:!pl-0 [&>li]:before:!hidden">
        {PAGINAS_INSTITUCIONAIS.filter((p) => p.href !== "/atendimento").map((p) => (
          <li key={p.href} className="!mt-0">
            <Link href={p.href} data-btn="" className="flex min-h-14 items-center justify-between gap-3 rounded-[16px] border border-ink/10 px-4 font-[560] text-ink hover:border-ink">
              {p.titulo}
              <IconArrowUpRight size={16} className="shrink-0 rotate-45" />
            </Link>
          </li>
        ))}
      </ul>
    ),
  },
];

export default function Page() {
  return (
    <InstitutionalPage
      href="/atendimento"
      titulo="Atendimento e contato"
      resumo="Fale com a DT Log, veja os dados da empresa e as condições de compra em um só lugar."
      secoes={secoes}
    />
  );
}
