import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { CartPageView } from "@/components/cart/CartPageView";

export const metadata: Metadata = {
  title: "Sacola",
  alternates: { canonical: "/sacola" },
  robots: { index: false },
};

export default function SacolaPage() {
  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { label: "Sacola" }]} title="Sua" accent="sacola." />
      <div className="container-dt pb-24 md:pb-32">
        <CartPageView />
      </div>
    </>
  );
}
