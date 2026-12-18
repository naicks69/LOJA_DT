import { permanentRedirect } from "next/navigation";

/** Endereço antigo da conta de teste: desde 2026-12-18 o login fica na própria página /conta. */
export default function ContaTestePage() {
  permanentRedirect("/conta");
}
