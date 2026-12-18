import { estadoDoBanco, resumoPublico } from "@/lib/banco/verificar";
import { exigirBearer, SEM_CACHE } from "@/lib/observabilidade/rotas";
import { acompanharAlertas, resumoDeSaude } from "@/lib/observabilidade/saude";

/**
 * Indicadores e alertas do servidor, para a rotina "Saúde do site" (GitHub Actions). Exige
 * "Authorization: Bearer <PAINEL_TECNICO_TOKEN>". Sem dados de clientes: só contadores e locais técnicos.
 */
export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  const recusa = exigirBearer(request);
  if (recusa) return recusa;
  const r = resumoDeSaude();
  acompanharAlertas(r.alertas);
  return Response.json({ ...r, banco: resumoPublico(estadoDoBanco()) }, { headers: SEM_CACHE });
}
