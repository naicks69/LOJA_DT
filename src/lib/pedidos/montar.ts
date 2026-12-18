import type { StatusDoPedido } from "../../types/pedido.ts";
import { digits, isValidPhone } from "../masks.ts";
import { limparTexto, validarEndereco, type DadosEndereco } from "../formularios.ts";
import type { TabelaDePrecos } from "../tray/precos.ts";
import { conferirMinimo, type ConferenciaDoMinimo } from "./minimo.ts";

/**
 * Pedido de teste das lojas (pedido da DT Log, 2026-12-18): a loja com login manda os itens da sacola, e o
 * servidor confere tudo de novo antes de gravar. Regras puras, sem banco e sem rede (testadas em
 * montar.test.ts); a rota é src/app/api/pedidos/route.ts.
 *
 * - O navegador manda só a peça e a quantidade. O preço vem da Tray, lido no servidor na hora.
 * - Só loja com CNPJ compra; o administrador (CONTA_ADMIN_EMAILS) compra sem CNPJ.
 * - Trava do pedido mínimo: na primeira compra, a loja nova leva pelo menos 20 peças (src/lib/pedidos/minimo.ts).
 *   Vale também para o administrador, para ele conseguir testar a trava.
 * - Pagamento: boleto da DT Log, fora do site. O pedido nasce "aguardando pagamento".
 */

export const MAX_UNIDADES_POR_PECA = 99;
export const MAX_LINHAS = 100;

export interface ItemRecebido {
  produto: string;
  quantidade: number;
}

export interface PedidoRecebido {
  itens: ItemRecebido[];
  contato: { nome: string; telefone: string };
  endereco: DadosEndereco;
}

export type Falha = { ok: false; codigo: string; mensagem: string; minimo?: ConferenciaDoMinimo };

const falha = (codigo: string, mensagem: string): Falha => ({ ok: false, codigo, mensagem });
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const so = (o: Record<string, unknown>, campos: string[]) => Object.keys(o).every((k) => campos.includes(k));
const texto = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? limparTexto(v) : null);

const CAMPOS_ENDERECO = ["cep", "rua", "numero", "complemento", "bairro", "cidade", "uf"];

/** Confere o formato do que o navegador mandou. Campo a mais, tipo errado ou valor fora do limite = recusa. */
export function lerPedidoRecebido(dados: unknown): { ok: true; pedido: PedidoRecebido } | Falha {
  if (!objeto(dados) || !so(dados, ["itens", "contato", "endereco"])) return falha("FORMATO", "Pedido em formato inválido.");
  const { itens, contato, endereco } = dados;
  if (!Array.isArray(itens) || !itens.length) return falha("SACOLA_VAZIA", "A sacola está vazia.");
  if (itens.length > MAX_LINHAS) return falha("FORMATO", "Itens demais num pedido só.");

  const juntos = new Map<string, number>();
  for (const i of itens) {
    if (!objeto(i) || !so(i, ["produto", "quantidade"])) return falha("FORMATO", "Pedido em formato inválido.");
    if (typeof i.produto !== "string" || !/^tray-\d{1,12}$/.test(i.produto)) return falha("PECA_DESCONHECIDA", "Há uma peça que não está no catálogo.");
    if (!Number.isInteger(i.quantidade) || (i.quantidade as number) < 1 || (i.quantidade as number) > MAX_UNIDADES_POR_PECA) {
      return falha("QUANTIDADE", `A quantidade de cada peça vai de 1 a ${MAX_UNIDADES_POR_PECA}.`);
    }
    const soma = (juntos.get(i.produto) ?? 0) + (i.quantidade as number);
    if (soma > MAX_UNIDADES_POR_PECA) return falha("QUANTIDADE", `A quantidade de cada peça vai de 1 a ${MAX_UNIDADES_POR_PECA}.`);
    juntos.set(i.produto, soma);
  }

  if (!objeto(contato) || !so(contato, ["nome", "telefone"])) return falha("FORMATO", "Pedido em formato inválido.");
  const nome = texto(contato.nome, 120);
  const telefone = texto(contato.telefone, 16);
  if (!nome || nome.length < 2) return falha("CONTATO", "Informe o nome de quem recebe o contato do pedido.");
  if (!telefone || !isValidPhone(telefone) || digits(telefone).length > 11) return falha("CONTATO", "Informe um telefone com DDD.");

  if (!objeto(endereco) || !so(endereco, CAMPOS_ENDERECO)) return falha("FORMATO", "Pedido em formato inválido.");
  const e: Record<string, string> = {};
  for (const k of CAMPOS_ENDERECO) {
    const v = endereco[k] ?? "";
    if (typeof v !== "string" || v.length > 200) return falha("FORMATO", "Pedido em formato inválido.");
    e[k] = k === "uf" ? v.trim() : limparTexto(v);
  }
  const end = e as DadosEndereco;
  if (Object.keys(validarEndereco(end)).length) return falha("ENDERECO", "Confira o endereço de entrega.");

  return {
    ok: true,
    pedido: {
      itens: [...juntos].map(([produto, quantidade]) => ({ produto, quantidade })),
      contato: { nome, telefone },
      endereco: { ...end, cep: digits(end.cep) },
    },
  };
}

export interface PecaDoCatalogo {
  id: string;
  slug: string;
  nome: string;
  marca: string;
}

export interface LinhaDoPedido {
  produto: string;
  slug: string;
  nome: string;
  marca: string;
  quantidade: number;
  precoCentavos: number;
}

export interface Comprador {
  admin: boolean;
  cnpj: string | null;
  /** Já é cliente da DT Log fora do site (lista do item BB do formulário; ainda não existe). */
  clienteAtual: boolean;
  /** Status dos pedidos que a loja já fez no site. */
  pedidos: readonly StatusDoPedido[];
}

export type PedidoMontado = { ok: true; linhas: LinhaDoPedido[]; pecas: number; subtotalCentavos: number; minimo: ConferenciaDoMinimo };

/** Confere quem compra, as peças, os preços da Tray e o pedido mínimo. Não grava nada. */
export function montarPedido(
  itens: readonly ItemRecebido[],
  comprador: Comprador,
  catalogo: ReadonlyMap<string, PecaDoCatalogo>,
  precos: TabelaDePrecos | null,
): PedidoMontado | Falha {
  if (!comprador.admin && !comprador.cnpj) return falha("CNPJ_FALTANDO", "Falta o CNPJ da loja no cadastro. Só loja com CNPJ compra.");
  if (!itens.length) return falha("SACOLA_VAZIA", "A sacola está vazia.");
  if (!precos) return falha("PRECOS_FORA", "Os preços da Tray não carregaram agora. Nenhum pedido foi criado; tente de novo em alguns minutos.");

  const linhas: LinhaDoPedido[] = [];
  for (const i of itens) {
    const peca = catalogo.get(i.produto);
    if (!peca) return falha("PECA_DESCONHECIDA", "Há uma peça que não está no catálogo.");
    const preco = precos.get(i.produto);
    if (!preco || !preco.disponivel) return falha("PECA_INDISPONIVEL", `${peca.nome} não está disponível na Tray agora. Tire da sacola para seguir.`);
    if (preco.centavos == null) return falha("SEM_PRECO", `${peca.nome} está sem preço na Tray. Tire da sacola para seguir.`);
    linhas.push({ produto: peca.id, slug: peca.slug, nome: peca.nome, marca: peca.marca, quantidade: i.quantidade, precoCentavos: preco.centavos });
  }

  const minimo = conferirMinimo(
    linhas.map((l) => ({ qty: l.quantidade })),
    { clienteAtual: comprador.clienteAtual, pedidos: comprador.pedidos },
  );
  if (!minimo.ok) {
    return {
      ok: false,
      codigo: "MINIMO",
      mensagem: `A primeira compra precisa de no mínimo ${minimo.minimo} peças, somando as unidades. Na sacola: ${minimo.pecas} (faltam ${minimo.faltam}).`,
      minimo,
    };
  }
  const subtotalCentavos = linhas.reduce((s, l) => s + l.quantidade * l.precoCentavos, 0);
  return { ok: true, linhas, pecas: minimo.pecas, subtotalCentavos, minimo };
}

/** Número do pedido mostrado à loja: DT-000001. */
export const numeroDoPedido = (id: number) => `DT-${String(id).padStart(6, "0")}`;
