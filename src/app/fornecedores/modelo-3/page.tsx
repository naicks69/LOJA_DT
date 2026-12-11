import type { Metadata } from "next";
import { ShowcaseExample } from "@/components/suppliers/exemplos/ShowcaseExample";
import { ExampleSwitcher } from "@/components/suppliers/exemplos/ExampleSwitcher";

/** Modelo 3 (Vitrine) da aba Fornecedores, em avaliação pelo cliente. Fora do menu, do sitemap e da busca. */
export const metadata: Metadata = {
  title: "Fornecedores — modelo 3 (Vitrine)",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <ShowcaseExample />
      <ExampleSwitcher current="/fornecedores/modelo-3" />
    </>
  );
}
