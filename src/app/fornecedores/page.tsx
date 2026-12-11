import type { Metadata } from "next";
import { SupplierChapters } from "@/components/suppliers/SupplierChapters";

export const metadata: Metadata = {
  title: "Fornecedores homologados",
  description:
    "Os 6 fornecedores homologados da DT Log — Luxottica, RobSol, Marchon, HB, GO Eyewear e Safilo: grifes, como pedir, pedido mínimo, pagamento e acesso aos catálogos.",
  alternates: { canonical: "/fornecedores" },
};

export default function FornecedoresPage() {
  return <SupplierChapters />;
}
