/**
 * Lê os dois formatos de relatório de violação da CSP que os navegadores enviam:
 *  - report-uri (antigo): { "csp-report": { "document-uri", "violated-directive", "blocked-uri", ... } }
 *  - Reporting API (novo): [{ "type": "csp-violation", "body": { "documentURL", "effectiveDirective", ... } }]
 * Devolve só o necessário para diagnóstico, sem o texto depois de "?" nos endereços (pode conter dados
 * pessoais) e com tamanhos limitados. No máximo 10 relatos por requisição.
 */

export interface Relato {
  diretiva: string;
  bloqueado: string;
  pagina: string;
  arquivo: string;
  linha: number | null;
  disposicao: "enforce" | "report" | null;
}

const MAX_RELATOS = 10;

/** Para endereços http(s), só origem + caminho; palavras como "inline" e "eval" ficam como estão. */
export function semConsulta(v: unknown): string {
  if (typeof v !== "string" || !v) return "";
  const t = v.slice(0, 500);
  try {
    const u = new URL(t);
    if (u.protocol === "http:" || u.protocol === "https:") return `${u.origin}${u.pathname}`.slice(0, 200);
    return `${u.protocol}`; // data:, blob:, chrome-extension: — o resto não interessa
  } catch {
    return t.replace(/[^\w.:/' -]/g, "").slice(0, 40);
  }
}

const texto = (v: unknown, max = 60) => (typeof v === "string" ? v.replace(/[^\w.:' -]/g, "").slice(0, max) : "");

function relato(b: Record<string, unknown>): Relato | null {
  const diretiva = texto(b["effective-directive"] ?? b.effectiveDirective ?? b["violated-directive"] ?? b.violatedDirective);
  if (!diretiva) return null;
  const linhaBruta = b["line-number"] ?? b.lineNumber;
  const disp = b.disposition;
  return {
    diretiva,
    bloqueado: semConsulta(b["blocked-uri"] ?? b.blockedURL),
    pagina: semConsulta(b["document-uri"] ?? b.documentURL),
    arquivo: semConsulta(b["source-file"] ?? b.sourceFile),
    linha: typeof linhaBruta === "number" && Number.isInteger(linhaBruta) && linhaBruta >= 0 ? linhaBruta : null,
    disposicao: disp === "enforce" || disp === "report" ? disp : null,
  };
}

const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export function extrairRelatos(dados: unknown): Relato[] {
  const saida: Relato[] = [];
  if (objeto(dados) && objeto(dados["csp-report"])) {
    const r = relato(dados["csp-report"]);
    if (r) saida.push(r);
  } else if (Array.isArray(dados)) {
    for (const item of dados.slice(0, MAX_RELATOS)) {
      if (objeto(item) && item.type === "csp-violation" && objeto(item.body)) {
        const r = relato(item.body);
        if (r) saida.push(r);
      }
    }
  }
  return saida;
}
