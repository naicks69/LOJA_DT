import Link from "next/link";
import type { ReactNode } from "react";
import { Campo } from "./Campo";
import { LEI, LOJA } from "@/data/empresa";
import { cn } from "@/lib/cn";

/**
 * Blocos de transparência comercial. Cada um diz o que já está definido, o que vem da lei e marca com
 * "A preencher" o que depende da DT Log (src/data/empresa.ts). Os avisos "hoje" saem de `LOJA`, para
 * nunca afirmar que pagamento ou frete funcionam antes de funcionarem.
 */

const Hoje = ({ children }: { children: ReactNode }) => (
  <span className="mt-1 block text-[12px] text-steel">
    <span className="font-[600] text-graphite">Hoje:</span> {children}
  </span>
);

export function PrecoInfo() {
  return (
    <>
      Preços em reais (R$), por unidade. A entrega não está incluída: o valor aparece separado antes de finalizar. O preço das peças
      aparece só para a loja que entrou com o login dela; sem login, a peça mostra “Preço para lojistas” e não pode ser comprada.
    </>
  );
}

/** Quem compra e o pedido mínimo da primeira compra (decisão da DT Log, 2026-12-18). */
export function PedidoMinimoInfo() {
  return (
    <>
      Venda para <Campo id="publico" rotulo="quem compra" />. Pedido mínimo: <Campo id="pedidoMinimo" rotulo="pedido mínimo" />.
    </>
  );
}

export function PagamentoInfo({ curto = false }: { curto?: boolean }) {
  return (
    <>
      <Campo id="formasPagamento" />. Parcelamento: <Campo id="parcelamento" rotulo={curto ? "parcelas e juros" : undefined} />.
      {!curto && (
        <>
          {" "}
          Boleto: <Campo id="boleto" />.
        </>
      )}
      {!LOJA.pagamentosAtivos && <Hoje>os pagamentos ainda não estão ativos; nenhum pedido é criado e nenhuma cobrança é feita.</Hoje>}
    </>
  );
}

export function EntregaInfo({ curto = false }: { curto?: boolean }) {
  return (
    <>
      Prazo total = preparação do pedido (<Campo id="prazoPostagem" rotulo={curto ? "prazo de envio" : undefined} />) + transporte,
      calculado pelo CEP no checkout. Regiões atendidas: <Campo id="areaEntrega" rotulo={curto ? "regiões" : undefined} />.
      {!LOJA.freteAtivo && <Hoje>o frete ainda não é calculado no site.</Hoje>}
    </>
  );
}

export function CancelamentoInfo({ curto = false }: { curto?: boolean }) {
  return (
    <>
      Você pode desistir da compra em até {LEI.arrependimentoDias} dias depois de receber o produto (Código de Defesa do Consumidor, art.
      49). Cancelar antes do envio: <Campo id="cancelamentoPedido" rotulo={curto ? "como cancelar" : undefined} />.
    </>
  );
}

export function ReembolsoInfo({ curto = false }: { curto?: boolean }) {
  return (
    <>
      Na desistência, os valores pagos são devolvidos (CDC, art. 49, parágrafo único). Forma:{" "}
      <Campo id="formaReembolso" rotulo={curto ? "forma de reembolso" : undefined} />. Prazo:{" "}
      <Campo id="prazoReembolso" rotulo={curto ? "prazo" : undefined} />.
    </>
  );
}

export function TrocaDevolucaoInfo({ curto = false }: { curto?: boolean }) {
  return (
    <>
      Desistência em até {LEI.arrependimentoDias} dias após receber; defeito coberto pela garantia legal de {LEI.garantiaLegalDuraveisDias}{" "}
      dias (CDC, art. 26). Outras trocas: <Campo id="trocaOutrosMotivos" rotulo={curto ? "regra da DT Log" : undefined} />.
    </>
  );
}

/**
 * Renovação de serviço contratado. A DT Log vende produtos, sem assinatura: com `LOJA.assinaturas = false`
 * este bloco não aparece em lugar nenhum. Fica pronto para o caso de a loja passar a vender um serviço
 * recorrente, que exige mostrar valor, periodicidade e como cancelar antes da contratação.
 */
export function RenovacaoInfo({ valor, periodicidade, cancelamento }: { valor: string; periodicidade: string; cancelamento: ReactNode }) {
  if (!LOJA.assinaturas) return null;
  return (
    <>
      Renovação automática: {valor} a cada {periodicidade}. Cancelamento: {cancelamento}
    </>
  );
}

const LINHAS: { id: string; titulo: string; href: string; link: string; conteudo: (curto: boolean) => ReactNode }[] = [
  { id: "precos", titulo: "Preços", href: "/termos-de-uso#precos", link: "Termos de Uso", conteudo: () => <PrecoInfo /> },
  { id: "pedido-minimo", titulo: "Quem compra e pedido mínimo", href: "/termos-de-uso#pedido-minimo", link: "Termos de Uso", conteudo: () => <PedidoMinimoInfo /> },
  { id: "pagamento", titulo: "Pagamento", href: "/termos-de-uso#pagamento", link: "Termos de Uso", conteudo: (c) => <PagamentoInfo curto={c} /> },
  { id: "entrega", titulo: "Entrega", href: "/politica-de-entrega", link: "Política de Entrega", conteudo: (c) => <EntregaInfo curto={c} /> },
  { id: "cancelamento", titulo: "Cancelamento", href: "/trocas-e-devolucoes#cancelamento", link: "Trocas e Devoluções", conteudo: (c) => <CancelamentoInfo curto={c} /> },
  { id: "reembolso", titulo: "Reembolso", href: "/trocas-e-devolucoes#reembolso", link: "Trocas e Devoluções", conteudo: (c) => <ReembolsoInfo curto={c} /> },
  { id: "trocas", titulo: "Trocas e devoluções", href: "/trocas-e-devolucoes", link: "Trocas e Devoluções", conteudo: (c) => <TrocaDevolucaoInfo curto={c} /> },
];

/**
 * Condições de compra em lista. "compacta" no produto e no checkout (textos curtos); "completa" na página de
 * Atendimento. Renovação só entra se a loja tiver assinaturas.
 */
export function CondicoesCompra({
  variante = "completa",
  className,
  onNavigate,
  novaAba = false,
}: {
  variante?: "compacta" | "completa";
  className?: string;
  onNavigate?: () => void;
  /** No checkout os links abrem em nova aba, para não perder o que já foi preenchido. */
  novaAba?: boolean;
}) {
  const curto = variante === "compacta";
  return (
    <dl className={cn("divide-y divide-ink/10", className)}>
      {LINHAS.map((l) => (
        <div key={l.id} className={cn("grid gap-1", curto ? "py-3.5" : "py-5 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-6")}>
          <dt className={cn("font-[600] text-ink", curto ? "text-[13px]" : "text-[15px]")}>{l.titulo}</dt>
          <dd className={cn("leading-relaxed text-graphite", curto ? "text-[13px]" : "text-[15px]")}>
            {l.conteudo(curto)}{" "}
            <Link
              href={l.href}
              onClick={onNavigate}
              {...(novaAba ? { target: "_blank", rel: "noopener" } : {})}
              className="whitespace-nowrap font-[560] text-ink underline underline-offset-4 hover:text-signal"
            >
              {l.link}
              {novaAba && <span className="sr-only"> (abre em nova aba)</span>}
            </Link>
          </dd>
        </div>
      ))}
    </dl>
  );
}
