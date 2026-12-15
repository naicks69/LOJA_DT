import { acessoBasic, DESAFIO_BASIC } from "@/lib/observabilidade/acesso";
import { htmlDoPainel } from "@/lib/observabilidade/painel";
import { acompanharAlertas, resumoDeSaude } from "@/lib/observabilidade/saude";
import { respostaErro } from "@/lib/seguranca/entrada";

/**
 * Painel técnico restrito (ver docs/OBSERVABILIDADE.md). Fora da loja: página própria, sem cabeçalho,
 * sacola nem links a partir do site. O proxy (src/proxy.ts) já confere a senha e limita tentativas;
 * aqui ela é conferida de novo (uma camada não depende da outra).
 */
export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  const acesso = acessoBasic(request.headers.get("authorization"));
  if (acesso === "desligado") return respostaErro(404, "Não encontrado.");
  if (acesso !== "liberado") return respostaErro(401, "Acesso restrito.", { "www-authenticate": DESAFIO_BASIC });
  const r = resumoDeSaude();
  acompanharAlertas(r.alertas);
  return new Response(htmlDoPainel(r), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "no-referrer",
    },
  });
}
