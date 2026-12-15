/**
 * Leitura segura do corpo das requisições nas rotas /api: tipo de conteúdo esperado, tamanho máximo
 * (conferido também durante a leitura, porque o cabeçalho Content-Length pode faltar ou mentir), texto
 * UTF-8 válido e JSON bem formado. Em caso de erro, a resposta é curta e não revela detalhes internos.
 */

export class ErroEntrada extends Error {
  constructor(
    readonly status: 400 | 413 | 415,
    readonly codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

/** Compara só o tipo (antes do ";"), sem diferenciar maiúsculas. */
export function tipoAceito(contentType: string | null, aceitos: readonly string[]): boolean {
  if (!contentType) return false;
  const tipo = contentType.split(";")[0].trim().toLowerCase();
  return aceitos.includes(tipo);
}

export function exigirTipo(contentType: string | null, aceitos: readonly string[]): void {
  if (!tipoAceito(contentType, aceitos)) throw new ErroEntrada(415, "tipo", "Tipo de conteúdo não aceito.");
}

export async function lerCorpoLimitado(req: Request, maxBytes: number): Promise<string> {
  const declarado = req.headers.get("content-length");
  if (declarado !== null && (!/^\d{1,12}$/.test(declarado) || Number(declarado) > maxBytes)) {
    throw new ErroEntrada(413, "tamanho", "Conteúdo grande demais.");
  }
  if (!req.body) return "";
  const leitor = req.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await leitor.cancel().catch(() => {});
      throw new ErroEntrada(413, "tamanho", "Conteúdo grande demais.");
    }
    partes.push(value);
  }
  const junto = new Uint8Array(total);
  let pos = 0;
  for (const p of partes) {
    junto.set(p, pos);
    pos += p.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(junto);
  } catch {
    throw new ErroEntrada(400, "codificacao", "Conteúdo inválido.");
  }
}

export function analisarJson(texto: string): unknown {
  if (!texto.trim()) throw new ErroEntrada(400, "vazio", "Conteúdo vazio.");
  try {
    return JSON.parse(texto);
  } catch {
    throw new ErroEntrada(400, "json", "JSON inválido.");
  }
}

export type Esquema = Record<string, { max: number; obrigatorio?: boolean }>;

/**
 * Aceita só os campos de texto previstos no esquema (campos a mais são recusados, para ninguém conseguir
 * gravar o que não deveria — ex.: "preco" ou "admin"), confere tamanho e tira caracteres de controle.
 * A validação de conteúdo de cada campo fica em src/lib/formularios.ts.
 */
export function camposPermitidos(dados: unknown, esquema: Esquema): Record<string, string> {
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) throw new ErroEntrada(400, "formato", "Formato inválido.");
  const entrada = dados as Record<string, unknown>;
  const extras = Object.keys(entrada).filter((k) => !Object.hasOwn(esquema, k));
  if (extras.length) throw new ErroEntrada(400, "campos", "Campos não aceitos.");
  const saida: Record<string, string> = {};
  for (const [campo, regra] of Object.entries(esquema)) {
    const v = entrada[campo];
    if (v === undefined || v === null || v === "") {
      if (regra.obrigatorio) throw new ErroEntrada(400, "obrigatorio", "Preencha os campos obrigatórios.");
      continue;
    }
    if (typeof v !== "string") throw new ErroEntrada(400, "tipo-campo", "Formato inválido.");
    if (v.length > regra.max) throw new ErroEntrada(400, "tamanho-campo", "Campo longo demais.");
    saida[campo] = v.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim();
  }
  return saida;
}

/** Resposta de erro curta, sem cache e sem detalhes do servidor. */
export function respostaErro(status: number, mensagem: string, extras: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ erro: mensagem }), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extras },
  });
}
