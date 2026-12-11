import type { Metadata } from "next";
import { FinderExample } from "@/components/suppliers/exemplos/FinderExample";
import { ExampleSwitcher } from "@/components/suppliers/exemplos/ExampleSwitcher";

/** Modelo 1 (Busca) da aba Fornecedores, em avaliação pelo cliente. Fora do menu, do sitemap e da busca. */
export const metadata: Metadata = {
  title: "Fornecedores — modelo 1 (Busca)",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <FinderExample />
      <ExampleSwitcher current="/fornecedores/modelo-1" />
    </>
  );
}
