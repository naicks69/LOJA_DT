import { analisarJson, ErroEntrada, exigirTipo, lerCorpoLimitado, respostaErro } from "@/lib/seguranca/entrada";
import { registrarEvento } from "@/lib/seguranca/registro";
import { ipDoCliente } from "@/lib/seguranca/ip";
import { conferirLote, MAX_BYTES_LOTE } from "@/lib/monitoramento/eventos";
import { registrarFalha } from "@/lib/monitoramento/registro";

/**
 * Recebe os relatos de falha do próprio site (erros de tela, recursos que não carregaram, lentidão,
 * falhas de API e de navegação) e grava cada um no registro do servidor. Ver docs/ESTABILIDADE.md.
 *
 * O limite de requisições e a conferência de origem ficam no proxy (src/proxy.ts). Aqui: tipo, tamanho,
 * formato e a lista fechada de campos (conferirLote) — campo desconhecido nunca chega ao registro.
 * Responde 204 sem conteúdo; o navegador não espera nada de volta.
 */

const TIPOS = ["application/json", "text/plain"] as const;

export async function POST(request: Request): Promise<Response> {
  const caminho = new URL(request.url).pathname;
  try {
    exigirTipo(request.headers.get("content-type"), TIPOS);
    const texto = await lerCorpoLimitado(request, MAX_BYTES_LOTE);
    const eventos = conferirLote(analisarJson(texto));
    if (!eventos) throw new ErroEntrada(400, "relato", "Relato inválido.");
    for (const e of eventos) registrarFalha(e);
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  } catch (e) {
    const { ip, fonte } = ipDoCliente(request.headers);
    const status = e instanceof ErroEntrada ? e.status : 500;
    // Erro nosso (não do pedido): conta como erro do servidor em rota de API, igual a um erro não tratado.
    if (!(e instanceof ErroEntrada)) registrarFalha({ tipo: "erro_servidor", rota: caminho, detalhe: "route", nome: e instanceof Error ? e.name : "Erro", metodo: "POST", versao: process.env.NEXT_PUBLIC_VERSAO });
    registrarEvento("entrada_invalida", { caminho, ip, fonteIp: fonte, metodo: "POST", status, codigo: e instanceof ErroEntrada ? e.codigo : "interno" });
    return e instanceof ErroEntrada ? respostaErro(e.status, e.message) : respostaErro(500, "Não foi possível processar.");
  }
}
