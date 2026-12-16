import { jsonLdSeguro } from "@/lib/seguranca/cabecalhos";

/** <script type="application/ld+json"> com o texto escapado (um "</script>" num nome não fecha a tag). */
export function JsonLd({ dados }: { dados: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(dados) }} />;
}
