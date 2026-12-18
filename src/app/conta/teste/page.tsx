import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { BotaoSair, FormularioContaTeste } from "@/components/conta/FormularioContaTeste";
import { IconLock } from "@/components/icons/Icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { emailLiberado, emailsDeTeste } from "@/lib/conta/acesso-teste";
import { obterAuth } from "@/lib/conta/auth";

/**
 * Conta de teste (fase de testes, 2026-12-18). Página fora dos menus e do Google: só quem está na lista
 * CONTA_TESTE_EMAILS do Render cria conta e entra. Mostra com clareza o que ainda não existe (pedidos).
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Conta de teste",
  robots: { index: false, follow: false },
};

type Sessao = { user: { name: string; email: string; loja?: string | null; createdAt: Date | string } };

async function lerSessao(): Promise<{ sessao: Sessao | null; falhou: boolean }> {
  const auth = obterAuth();
  if (!auth) return { sessao: null, falhou: false };
  try {
    const s = (await auth.api.getSession({ headers: await headers() })) as Sessao | null;
    return { sessao: s && emailLiberado(s.user.email) ? s : null, falhou: false };
  } catch {
    return { sessao: null, falhou: true };
  }
}

function Aviso({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div role="status" className="flex max-w-xl gap-3 rounded-[18px] bg-mist p-5 text-[14px] leading-relaxed text-graphite">
      <IconLock size={18} className="mt-1 shrink-0" />
      <div>
        <p className="text-[15px] font-[600] text-ink">{titulo}</p>
        <div className="mt-1">{children}</div>
      </div>
    </div>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="grid gap-1 border-b border-ink/10 py-4 sm:grid-cols-[10rem_1fr]">
      <dt className="text-[13px] text-steel">{rotulo}</dt>
      <dd className="text-[15px] text-ink [overflow-wrap:anywhere]">{valor}</dd>
    </div>
  );
}

export default async function ContaTestePage() {
  const auth = obterAuth();
  const aberto = emailsDeTeste().size > 0;
  const { sessao, falhou } = await lerSessao();

  let conteudo: ReactNode;
  if (!auth) {
    conteudo = (
      <Aviso titulo="O teste da conta ainda não está ligado.">
        <p>O site ainda não tem banco de dados configurado.</p>
      </Aviso>
    );
  } else if (falhou) {
    conteudo = (
      <Aviso titulo="O banco de dados não respondeu agora.">
        <p>Tente de novo em alguns instantes. Nenhum dado foi alterado.</p>
      </Aviso>
    );
  } else if (sessao) {
    const criada = new Date(sessao.user.createdAt);
    conteudo = (
      <div className="grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-16">
        <section aria-labelledby="conta-teste-dados" className="max-w-xl">
          <h2 id="conta-teste-dados" className="text-[22px] font-[600] tracking-[-0.01em]">
            Olá, {sessao.user.name.split(" ")[0]}.
          </h2>
          <p className="mt-2 text-[14px] text-steel">Você entrou na sua conta de teste.</p>
          <dl className="mt-6 border-t border-ink/10">
            <Linha rotulo="Nome" valor={sessao.user.name} />
            <Linha rotulo="Loja" valor={sessao.user.loja || "—"} />
            <Linha rotulo="E-mail" valor={sessao.user.email} />
            <Linha rotulo="Conta criada em" valor={Number.isNaN(criada.getTime()) ? "—" : criada.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} />
          </dl>
          <div className="mt-8">
            <BotaoSair />
          </div>
        </section>
        <aside aria-label="Pedidos" className="rounded-[18px] border border-dashed border-ink/15 p-5">
          <p className="text-[15px] font-[600]">Pedidos</p>
          <p className="mt-1 text-[13px] leading-relaxed text-steel">
            Nenhum pedido ainda. O teste de compra começa quando o catálogo tiver as peças reais da Tray, com fotos e preços de
            verdade: nenhuma peça é inventada para o teste. O pedido vai ficar &ldquo;aguardando pagamento&rdquo; até a DT Log
            confirmar o boleto.
          </p>
          <Link href="/armacoes" className="mt-4 inline-block text-[13px] font-[560] underline underline-offset-4 hover:text-signal">
            Ver o catálogo
          </Link>
        </aside>
      </div>
    );
  } else if (!aberto) {
    conteudo = (
      <Aviso titulo="O cadastro de teste está fechado.">
        <p>Para abrir, falta a lista de e-mails liberados no Render (item AY do formulário da DT Log).</p>
      </Aviso>
    );
  } else {
    conteudo = (
      <>
        <FormularioContaTeste />
        <p className="mt-8 max-w-xl text-[13px] leading-relaxed text-steel">
          Conta de teste da DT Log: só e-mails liberados entram. O nome, o nome da loja, o e-mail e a senha (guardada só como
          código embaralhado, que não dá para reverter) ficam no banco de dados do site.
        </p>
      </>
    );
  }

  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { href: "/conta", label: "Conta" }, { label: "Teste" }]} title="Conta de" accent="teste." />
      <div className="container-dt pb-24 md:pb-32">{conteudo}</div>
    </>
  );
}
