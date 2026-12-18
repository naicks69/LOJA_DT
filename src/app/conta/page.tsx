import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { AccountView } from "@/components/account/AccountView";
import { contaTesteLigada, lerContaTeste, PainelContaTeste } from "@/components/conta/PainelContaTeste";

/**
 * Conta do cliente. Com o teste ligado (banco + e-mails liberados no Render), mostra o login de verdade das
 * lojas (pedido "Mostrar login de teste", 2026-12-18); sem ele, a tela de demonstração de antes, que não
 * envia nem guarda nada. Lê a sessão de quem abriu, então nunca vai para o cache.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Conta",
  robots: { index: false, follow: false },
};

export default async function ContaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { aba } = await searchParams;
  const conta = await lerContaTeste();
  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { label: "Conta" }]} title="Sua" accent="conta." />
      <div className="container-dt pb-24 md:pb-32">
        {contaTesteLigada(conta) ? <PainelContaTeste conta={conta} abaInicial={aba === "criar" ? "criar" : "entrar"} /> : <AccountView />}
      </div>
    </>
  );
}
