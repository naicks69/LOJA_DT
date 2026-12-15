import { analisarJson, ErroEntrada, exigirTipo, lerCorpoLimitado, respostaErro } from "@/lib/seguranca/entrada";
import { registrarEvento } from "@/lib/seguranca/registro";
import { ipDoCliente } from "@/lib/seguranca/ip";
import { extrairRelatos } from "@/lib/seguranca/relatorio-csp";

/**
 * Recebe os relatórios que o navegador envia quando a política de segurança de conteúdo (CSP) bloqueia
 * algo — sinal de erro de configuração ou de tentativa de injetar script. Grava um resumo no registro de
 * segurança (sem endereço completo das páginas, só o caminho) e responde 204 sem conteúdo.
 *
 * O limite de requisições desta rota fica no proxy (src/proxy.ts). Aqui: tipo, tamanho e formato.
 */

const TIPOS = ["application/csp-report", "application/reports+json", "application/json"] as const;
const MAX_BYTES = 16 * 1024;

// O mesmo bloqueio repetido em várias visitas gera um evento só a cada 10 minutos.
const vistos = new Map<string, number>();
const REPETICAO_MS = 10 * 60_000;
const MAX_VISTOS = 500;

function novo(chave: string): boolean {
  const agora = Date.now();
  const antes = vistos.get(chave);
  if (antes !== undefined && agora - antes < REPETICAO_MS) return false;
  vistos.delete(chave);
  vistos.set(chave, agora);
  while (vistos.size > MAX_VISTOS) vistos.delete(vistos.keys().next().value!);
  return true;
}

export async function POST(request: Request): Promise<Response> {
  const caminho = new URL(request.url).pathname;
  const { ip, fonte } = ipDoCliente(request.headers);
  const quem = { ip, fonteIp: fonte };
  try {
    exigirTipo(request.headers.get("content-type"), TIPOS);
    const texto = await lerCorpoLimitado(request, MAX_BYTES);
    const relatos = extrairRelatos(analisarJson(texto));
    if (!relatos.length) throw new ErroEntrada(400, "relatorio", "Relatório inválido.");
    for (const r of relatos) {
      if (novo(`${r.diretiva}|${r.bloqueado}|${r.pagina}`)) registrarEvento("csp_violacao", { caminho, ...quem, ...r });
    }
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof ErroEntrada) {
      registrarEvento("entrada_invalida", { caminho, ...quem, metodo: "POST", status: e.status, codigo: e.codigo });
      return respostaErro(e.status, e.message);
    }
    registrarEvento("entrada_invalida", { caminho, ...quem, metodo: "POST", status: 500, codigo: "interno" });
    return respostaErro(500, "Não foi possível processar.");
  }
}
