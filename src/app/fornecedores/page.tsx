import type { Metadata } from "next";
import { ogImage, pageMetadata } from "@/lib/seo";
import { SupplierChapters } from "@/components/suppliers/SupplierChapters";
import { JsonLd } from "@/components/seo/JsonLd";
import { trilhaJsonLd } from "@/lib/dados-estruturados";

export const metadata: Metadata = pageMetadata({
  title: "Fornecedores homologados",
  description:
    "Os 6 fornecedores homologados da DT Log — Luxottica, RobSol, Marchon, HB, GO Eyewear e Safilo: grifes, como pedir, pedido mínimo, pagamento e acesso aos catálogos.",
  path: "/fornecedores",
  image: ogImage("fornecedores", "Fornecedores homologados DT Log: armação bordô no estúdio"),
});

export default function FornecedoresPage() {
  return (
    <>
      <JsonLd dados={trilhaJsonLd([{ href: "/", label: "Início" }, { label: "Fornecedores" }])} />
      <SupplierChapters />
    </>
  );
}
