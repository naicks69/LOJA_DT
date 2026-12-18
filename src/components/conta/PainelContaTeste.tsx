import { headers } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { AtalhosDaConta } from "@/components/account/AtalhosDaConta";
import { BotaoSair, FormularioContaTeste } from "@/components/conta/FormularioContaTeste";
import { IconLock } from "@/components/icons/Icons";
import { emailLiberado, emailsDeTeste } from "@/lib/conta/acesso-teste";
import { obterAuth } from "@/lib/conta/auth";

/**
 * Conta de teste das lojas (fase de testes, 2026-12-18). Desde o pedido "Mostrar login de teste" (2026-12-18),
 * fica na própria página /conta (ícone de pessoa do topo) sempre que o teste está ligado: banco configurado e
 * lista CONTA_TESTE_EMAILS preenchida no Render. Só quem está na lista cria conta e entra.
 */
type Sessao = { user: { name: string; email: string; loja?: string | null; createdAt: Date | string } };

export type ContaTeste =
  | { estado: "sem-banco" }
  | { estado: "fechado" }
  | { estado: "falhou" }
  | { estado: "aberto" }
  | { estado: "logado"; sessao: Sessao };

/** Lê o estado do teste e a sessão de quem abriu a página (só no servidor). */
export async function lerContaTeste(): Promise<ContaTeste> {
  const auth = obterAuth();
  if (!auth) return { estado: "sem-banco" };
  const aberto = emailsDeTeste().size > 0;
  try {
    const s = (await auth.api.getSession({ headers: await headers() })) as Sessao | null;
    if (s && emailLiberado(s.user.email)) return { estado: "logado", sessao: s };
  } catch {
    return aberto ? { estado: "falhou" } : { estado: "fechado" };
  }
  return aberto ? { estado: "aberto" } : { estado: "fechado" };
}

/** O teste está ligado para esta visita: mostra o login de verdade em vez da tela de demonstração. */
export const contaTesteLigada = (c: ContaTeste) => c.estado === "aberto" || c.estado === "logado" || c.estado === "falhou";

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

function Pedidos({ logado }: { logado: boolean }) {
  return (
    <div className="rounded-[18px] border border-dashed border-ink/15 p-5">
      <p className="text-[15px] font-[600]">Pedidos</p>
      <p className="mt-1 text-[12px] leading-relaxed text-steel">
        {logado ? "Nenhum pedido ainda. " : ""}
        As peças reais da Tray já estão no catálogo. O preço para a loja com login e o pedido de teste são o próximo passo: o
        pedido vai ficar &ldquo;aguardando pagamento&rdquo; até a DT Log confirmar o boleto.
      </p>
      <Link href="/armacoes" className="mt-3 inline-block text-[13px] font-[560] underline underline-offset-4 hover:text-signal">
        Ver o catálogo
      </Link>
    </div>
  );
}

export function PainelContaTeste({ conta, abaInicial }: { conta: ContaTeste; abaInicial?: "entrar" | "criar" }) {
  if (conta.estado === "sem-banco") {
    return (
      <Aviso titulo="O teste da conta ainda não está ligado.">
        <p>O site ainda não tem banco de dados configurado.</p>
      </Aviso>
    );
  }
  if (conta.estado === "fechado") {
    return (
      <Aviso titulo="O cadastro de teste está fechado.">
        <p>Para abrir, falta a lista de e-mails liberados no Render (item AY do formulário da DT Log).</p>
      </Aviso>
    );
  }

  let principal: ReactNode;
  if (conta.estado === "falhou") {
    principal = (
      <Aviso titulo="O banco de dados não respondeu agora.">
        <p>Tente de novo em alguns instantes. Nenhum dado foi alterado.</p>
      </Aviso>
    );
  } else if (conta.estado === "logado") {
    const { user } = conta.sessao;
    const criada = new Date(user.createdAt);
    principal = (
      <section aria-labelledby="conta-teste-dados" className="max-w-xl">
        <h2 id="conta-teste-dados" className="text-[22px] font-[600] tracking-[-0.01em]">
          Olá, {user.name.split(" ")[0]}.
        </h2>
        <p className="mt-2 text-[14px] text-steel">Você entrou na sua conta de teste.</p>
        <dl className="mt-6 border-t border-ink/10">
          <Linha rotulo="Nome" valor={user.name} />
          <Linha rotulo="Loja" valor={user.loja || "—"} />
          <Linha rotulo="E-mail" valor={user.email} />
          <Linha rotulo="Conta criada em" valor={Number.isNaN(criada.getTime()) ? "—" : criada.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} />
        </dl>
        <div className="mt-8">
          <BotaoSair />
        </div>
      </section>
    );
  } else {
    principal = (
      <div className="max-w-xl">
        <FormularioContaTeste abaInicial={abaInicial} />
        <p className="mt-8 text-[13px] leading-relaxed text-steel">
          Conta de teste da DT Log: só e-mails liberados entram. O nome, o nome da loja, o e-mail e a senha (guardada só como
          código embaralhado, que não dá para reverter) ficam no banco de dados do site.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-16">
      {principal}
      <AtalhosDaConta>
        <Pedidos logado={conta.estado === "logado"} />
      </AtalhosDaConta>
    </div>
  );
}
