import type { Metadata } from "next";
import { ChaptersExample } from "@/components/suppliers/exemplos/ChaptersExample";
import { ExampleSwitcher } from "@/components/suppliers/exemplos/ExampleSwitcher";

/** Modelo 2 (Capítulos) da aba Fornecedores, em avaliação pelo cliente. Fora do menu, do sitemap e da busca. */
export const metadata: Metadata = {
  title: "Fornecedores — modelo 2 (Capítulos)",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <ChaptersExample />
      <ExampleSwitcher current="/fornecedores/modelo-2" />
    </>
  );
}
