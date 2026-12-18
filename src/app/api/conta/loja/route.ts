import { lerLojaDaSessao } from "@/lib/conta/loja";
import { minimoDePecas } from "@/lib/pedidos/minimo";
import { statusDosPedidos } from "@/lib/pedidos/banco";
import { respostaJson } from "@/lib/pedidos/respostas";
import { tabelaDePrecos } from "@/lib/tray/precos";
import type { RespostaDaLoja } from "@/store/loja";

/**
 * A loja da sessão, para as telas do navegador: se entrou, se é administradora, se tem CNPJ, quantas peças
 * a próxima compra exige e o preço das peças (da Tray, lido no servidor). Visitante recebe só
 * { logado: false }: o preço nunca sai daqui sem sessão, e a Tray nem é consultada.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const leitura = await lerLojaDaSessao(request.headers);
  if (leitura.estado === "falhou") return respostaJson({ erro: "A conta não respondeu agora." }, 503);
  if (leitura.estado !== "logado") return respostaJson({ logado: false } satisfies RespostaDaLoja);

  const { loja, pool } = leitura;
  const [pedidos, tabela] = await Promise.all([statusDosPedidos(pool, loja.id).catch(() => null), tabelaDePrecos()]);
  const precos: Record<string, number> = {};
  if (tabela) for (const [id, p] of tabela) if (p.disponivel && p.centavos != null) precos[id] = p.centavos;

  const corpo: RespostaDaLoja = {
    logado: true,
    nome: loja.nome,
    loja: loja.loja,
    admin: loja.admin,
    temCnpj: !!loja.cnpj,
    // Sem conseguir ler os pedidos, vale a regra mais rígida (primeira compra): o servidor confere de novo.
    minimo: minimoDePecas({ clienteAtual: false, pedidos: pedidos ?? [] }),
    precos: tabela ? precos : null,
  };
  return respostaJson(corpo);
}
