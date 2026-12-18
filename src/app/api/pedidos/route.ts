import { lerLojaDaSessao } from "@/lib/conta/loja";
import { escreverLog } from "@/lib/observabilidade/log";
import { criarPedido } from "@/lib/pedidos/banco";
import { pecasDoCatalogo } from "@/lib/pedidos/catalogo";
import { lerPedidoRecebido, montarPedido } from "@/lib/pedidos/montar";
import { respostaDaFalha, respostaJson } from "@/lib/pedidos/respostas";
import { analisarJson, ErroEntrada, exigirTipo, lerCorpoLimitado } from "@/lib/seguranca/entrada";
import { tabelaDePrecos } from "@/lib/tray/precos";

/**
 * Cria o pedido de teste da loja com login (pedido da DT Log, 2026-12-18). Confere de novo tudo o que a
 * tela já mostrou: sessão, CNPJ (o administrador compra sem), peças do catálogo, preço e disponibilidade
 * na Tray agora, e a trava do pedido mínimo (20 peças na primeira compra). O pedido nasce "aguardando
 * pagamento": o boleto é da DT Log, fora do site, e nenhuma cobrança acontece aqui.
 * Limite de pedidos por IP e conferência de origem: src/proxy.ts (política "checkout").
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let dados: unknown;
  try {
    exigirTipo(request.headers.get("content-type"), ["application/json"]);
    dados = analisarJson(await lerCorpoLimitado(request, 32_000));
  } catch (e) {
    if (e instanceof ErroEntrada) return respostaJson({ erro: e.message, codigo: "FORMATO" }, e.status);
    throw e;
  }

  const leitura = await lerLojaDaSessao(request.headers);
  if (leitura.estado === "falhou") return respostaJson({ erro: "A conta não respondeu agora. Nenhum pedido foi criado.", codigo: "CONTA_FORA" }, 503);
  if (leitura.estado !== "logado") return respostaJson({ erro: "Entre na conta da loja para comprar.", codigo: "SEM_LOGIN" }, 401);

  const lido = lerPedidoRecebido(dados);
  if (!lido.ok) return respostaDaFalha(lido);

  const { loja, pool } = leitura;
  const precos = await tabelaDePrecos();
  try {
    const r = await criarPedido(pool, { usuarioId: loja.id, loja: loja.loja, cnpj: loja.cnpj, admin: loja.admin }, lido.pedido, (pedidos) =>
      montarPedido(lido.pedido.itens, { admin: loja.admin, cnpj: loja.cnpj, clienteAtual: false, pedidos }, pecasDoCatalogo(), precos),
    );
    if (!r.ok) {
      escreverLog("servidor", "info", {}, Date.now(), { tipo: "pedido_recusado", codigo: r.codigo });
      return respostaDaFalha(r);
    }
    escreverLog("servidor", "info", {}, Date.now(), { tipo: "pedido_criado", numero: r.numero, pecas: r.pecas, administrador: loja.admin });
    return respostaJson({ numero: r.numero, status: "aguardando-pagamento", pecas: r.pecas, subtotalCentavos: r.subtotalCentavos }, 201);
  } catch {
    escreverLog("servidor", "erro", {}, Date.now(), { tipo: "pedido_falhou" });
    return respostaJson({ erro: "Não deu para criar o pedido agora. Nenhum pedido foi criado; tente de novo.", codigo: "FALHA" }, 500);
  }
}
