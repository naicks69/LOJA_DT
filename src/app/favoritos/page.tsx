import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { FavoritesView } from "@/components/account/FavoritesView";

export const metadata: Metadata = {
  title: "Favoritos",
  robots: { index: false },
};

export default function FavoritosPage() {
  return (
    <>
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { label: "Favoritos" }]} title="Seus" accent="favoritos." />
      <div className="container-dt pb-24 md:pb-32">
        <FavoritesView />
      </div>
    </>
  );
}
