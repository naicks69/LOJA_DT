import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { AccountView } from "@/components/account/AccountView";

export const metadata: Metadata = {
  title: "Conta",
  robots: { index: false },
};

export default function ContaPage() {
  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { label: "Conta" }]} title="Sua" accent="conta." />
      <div className="container-dt pb-24 md:pb-32">
        <AccountView />
      </div>
    </>
  );
}
