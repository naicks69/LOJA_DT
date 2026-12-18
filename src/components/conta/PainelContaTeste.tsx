import { headers } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { AtalhosDaConta } from "@/components/account/AtalhosDaConta";
import { BotaoSair, FormularioContaTeste } from "@/components/conta/FormularioContaTeste";
import { IconLock } from "@/components/icons/Icons";
import { BotoesDoPedido } from "@/components/conta/BotoesDoPedido";
import { ehAdmin, emailLiberado, emailsLiberados } from "@/lib/conta/acesso-teste";
import { obterAuth } from "@/lib/conta/auth";
import { formatarCnpj } from "@/lib/conta/cnpj";
import { listarPedidos, type PedidoListado } from "@/lib/pedidos/banco";
import { ROTULO_STATUS } from "@/lib/pedidos/regras";
import { formatPrice } from "@/lib/format";
import type { Pool } from "pg";

/**
 * Conta de teste das lojas (fase de testes, 2026-12-18). Desde o pedido "Mostrar login de teste" (2026-12-18),
 * fica na própria página /conta (ícone de pessoa do topo) sempre que o teste está ligado: banco configurado e
 * lista CONTA_TESTE_EMAILS preenchida no Render. Só quem está na lista cria conta e entra.
 */
type Sessao = { user: { id: string; name: string; email: string; loja?: string | null; cnpj?: string | null; createdAt: Date | string } };

export type ContaTeste =
  | { estado: "sem-banco" }
  | { estado: "fechado" }
  | { estado: "falhou" }
  | { estado: "aberto" }
  | { estado: "logado"; sessao: Sessao; admin: boolean; pedidos: PedidoListado[] | null };

/** Lê o estado do teste e a sessão de quem abriu a página (só no servidor). */
export async function lerContaTeste(): Promise<ContaTeste> {
  const auth = obterAuth();
  if (!auth) return { estado: "sem-banco" };
  const aberto = emailsLiberados().size > 0;
  try {
    const s = (await auth.api.getSession({ headers: await headers() })) as Sessao | null;
    if (s && emailLiberado(s.user.email)) {
      // Pedidos da loja; o administrador vê os de todas as lojas. Se o banco falhar aqui, a conta abre sem a lista.
      const admin = ehAdmin(s.user.email);
      const pedidos = await listarPedidos(auth.options.database as Pool, admin ? {} : { usuarioId: s.user.id }).catch(() => null);
      return { estado: "logado", sessao: s, admin, pedidos };
    }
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

const dataCurta = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });

/** Pedidos de teste da loja (ou de todas as lojas, para o administrador). */
function ListaDePedidos({ pedidos, admin }: { pedidos: PedidoListado[] | null; admin: boolean }) {
  return (
    <section aria-labelledby="conta-pedidos" className="mt-12">
      <h2 id="conta-pedidos" className="text-[18px] font-[600]">
        {admin ? "Pedidos de todas as lojas" : "Seus pedidos"}
      </h2>
      {admin && (
        <p className="mt-1 text-[12px] leading-relaxed text-steel">
          Como administrador, você vê os pedidos de todas as lojas e muda a situação de cada um (por exemplo, quando o boleto for pago). Nada é apagado.
        </p>
      )}
      {pedidos === null ? (
        <p role="status" className="mt-4 text-[14px] text-steel">Os pedidos não carregaram agora. Atualize a página em instantes.</p>
      ) : !pedidos.length ? (
        <div className="mt-4 rounded-[18px] border border-dashed border-ink/15 p-5 text-[14px] text-steel">
          Nenhum pedido ainda.{" "}
          <Link href="/armacoes" className="font-[560] text-ink underline underline-offset-4 hover:text-signal">
            Ver o catálogo
          </Link>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-ink/10 border-y border-ink/10">
          {pedidos.map((p) => (
            <li key={p.id} className="py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[15px] font-[600]">
                  {p.numero} <span className="text-[12px] font-[400] text-steel">· {dataCurta(p.criadoEm)} · pedido de teste</span>
                </p>
                <span className="rounded-full bg-mist px-3 py-1 text-[12px] font-[560]">{ROTULO_STATUS[p.status]}</span>
              </div>
              {admin && (
                <p className="mt-1 text-[13px] text-graphite [overflow-wrap:anywhere]">
                  {p.loja}
                  {p.cnpj ? ` · CNPJ ${formatarCnpj(p.cnpj)}` : p.administrador ? " · administrador, sem CNPJ" : ""} · {p.contatoNome} · {p.contatoTelefone}
                </p>
              )}
              <p className="mt-1 text-[13px] text-graphite">
                {p.pecas} {p.pecas === 1 ? "peça" : "peças"} · {formatPrice(p.subtotalCentavos / 100)} sem a entrega
                {p.minimoExigido > 0 ? ` · primeira compra (mínimo de ${p.minimoExigido})` : ""}
              </p>
              <details className="mt-2 text-[13px]">
                <summary className="cursor-pointer text-steel hover:text-ink">Peças e entrega</summary>
                <ul className="mt-2 space-y-1 text-graphite">
                  {p.itens.map((i, n) => (
                    <li key={n}>
                      {i.quantidade} × <Link href={`/produto/${i.slug}`} className="underline underline-offset-4 hover:text-signal">{i.nome}</Link> ·{" "}
                      {formatPrice(i.precoCentavos / 100)} a unidade
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-steel [overflow-wrap:anywhere]">
                  Entrega: {[p.endereco.rua, p.endereco.numero, p.endereco.complemento, p.endereco.bairro, `${p.endereco.cidade}/${p.endereco.uf}`, p.endereco.cep].filter(Boolean).join(", ")}
                </p>
              </details>
              {admin && <BotoesDoPedido id={p.id} numero={p.numero} status={p.status} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function NotaDosPedidos() {
  return (
    <div className="rounded-[18px] border border-dashed border-ink/15 p-5">
      <p className="text-[15px] font-[600]">Pedidos</p>
      <p className="mt-1 text-[12px] leading-relaxed text-steel">
        A loja que entrou na conta vê o preço das peças e faz o pedido de teste. O pedido fica &ldquo;aguardando pagamento&rdquo; até a DT Log
        confirmar o boleto. Na primeira compra, a loja nova leva no mínimo 20 peças.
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
        <p className="mt-2 text-[14px] text-steel">
          {conta.admin ? "Você entrou como administrador: compra sem CNPJ e vê os pedidos de todas as lojas." : "Você entrou na sua conta de teste."}
        </p>
        <dl className="mt-6 border-t border-ink/10">
          <Linha rotulo="Nome" valor={user.name} />
          <Linha rotulo="Loja" valor={user.loja || "—"} />
          <Linha rotulo="CNPJ" valor={user.cnpj ? formatarCnpj(user.cnpj) : conta.admin ? "— (administrador compra sem CNPJ)" : "— (falta para comprar)"} />
          <Linha rotulo="E-mail" valor={user.email} />
          {conta.admin && <Linha rotulo="Perfil" valor="Administrador" />}
          <Linha rotulo="Conta criada em" valor={Number.isNaN(criada.getTime()) ? "—" : criada.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} />
        </dl>
        <div className="mt-8">
          <BotaoSair />
        </div>
        <ListaDePedidos pedidos={conta.pedidos} admin={conta.admin} />
      </section>
    );
  } else {
    principal = (
      <div className="max-w-xl">
        <FormularioContaTeste abaInicial={abaInicial} />
        <p className="mt-8 text-[13px] leading-relaxed text-steel">
          Conta de teste da DT Log: só e-mails liberados entram. O nome, o nome da loja, o CNPJ, o e-mail e a senha (guardada só
          como código embaralhado, que não dá para reverter) ficam no banco de dados do site.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-16">
      {principal}
      <AtalhosDaConta>
        <NotaDosPedidos />
      </AtalhosDaConta>
    </div>
  );
}
