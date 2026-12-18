import type { Pool, PoolClient } from "pg";
import type { StatusDoPedido } from "../../types/pedido.ts";
import { podeMudarStatus, ROTULO_STATUS } from "./regras.ts";
import { numeroDoPedido, type Falha, type PedidoMontado, type PedidoRecebido } from "./montar.ts";

/**
 * Pedidos de teste no banco (pedido da DT Log, 2026-12-18). As tabelas são criadas na partida do servidor
 * (src/lib/conta/tabelas.ts), só com "create ... if not exists": nada existente é apagado ou alterado.
 * Nenhuma função daqui apaga pedido; mudar a situação segue os caminhos de src/lib/pedidos/regras.ts e fica
 * registrado em eventos_do_pedido.
 */

const STATUS = Object.keys(ROTULO_STATUS) as StatusDoPedido[];
const LISTA_STATUS = STATUS.map((s) => `'${s}'`).join(",");

export const SQL_TABELAS_DE_PEDIDOS = [
  `create table if not exists pedidos (
    id bigserial primary key,
    usuario_id text not null references usuarios(id),
    status text not null default 'aguardando-pagamento' check (status in (${LISTA_STATUS})),
    loja text not null,
    cnpj text,
    administrador boolean not null default false,
    teste boolean not null default true,
    pecas integer not null check (pecas > 0),
    subtotal_centavos bigint not null check (subtotal_centavos >= 0),
    minimo_exigido integer not null default 0,
    contato_nome text not null,
    contato_telefone text not null,
    endereco jsonb not null,
    criado_em timestamptz not null default now(),
    atualizado_em timestamptz not null default now()
  )`,
  `create index if not exists pedidos_por_usuario on pedidos (usuario_id, criado_em desc)`,
  `create table if not exists itens_do_pedido (
    id bigserial primary key,
    pedido_id bigint not null references pedidos(id),
    produto text not null,
    slug text not null,
    nome text not null,
    marca text not null,
    quantidade integer not null check (quantidade between 1 and 999),
    preco_centavos bigint not null check (preco_centavos >= 0)
  )`,
  `create index if not exists itens_por_pedido on itens_do_pedido (pedido_id)`,
  `create table if not exists eventos_do_pedido (
    id bigserial primary key,
    pedido_id bigint not null references pedidos(id),
    status text not null check (status in (${LISTA_STATUS})),
    por_usuario text references usuarios(id),
    em timestamptz not null default now()
  )`,
  `create index if not exists eventos_por_pedido on eventos_do_pedido (pedido_id, em)`,
];

/** Cria as tabelas que faltam (chamada dentro da trava de migração de src/lib/conta/tabelas.ts). */
export async function criarTabelasDePedidos(cliente: Pick<PoolClient, "query">): Promise<void> {
  for (const sql of SQL_TABELAS_DE_PEDIDOS) await cliente.query(sql);
}

/** Status dos pedidos da loja (para saber se é a primeira compra). */
export async function statusDosPedidos(banco: Pick<PoolClient, "query">, usuarioId: string): Promise<StatusDoPedido[]> {
  const { rows } = await banco.query<{ status: StatusDoPedido }>("select status from pedidos where usuario_id = $1", [usuarioId]);
  return rows.map((r) => r.status);
}

export interface DadosDoComprador {
  usuarioId: string;
  loja: string;
  cnpj: string | null;
  admin: boolean;
}

/**
 * Cria o pedido numa transação. A conta da loja fica travada enquanto isso (pg_advisory_xact_lock): dois
 * cliques ao mesmo tempo não viram duas "primeiras compras" fugindo do mínimo. `montar` recebe os pedidos
 * que a loja já tem e decide (src/lib/pedidos/montar.ts); se recusar, nada é gravado.
 */
export async function criarPedido(
  pool: Pool,
  comprador: DadosDoComprador,
  recebido: PedidoRecebido,
  montar: (pedidosAnteriores: StatusDoPedido[]) => PedidoMontado | Falha,
): Promise<{ ok: true; numero: string; pecas: number; subtotalCentavos: number } | Falha> {
  const cliente = await pool.connect();
  try {
    await cliente.query("begin");
    await cliente.query("select pg_advisory_xact_lock(hashtextextended($1, 7270002))", [comprador.usuarioId]);
    const anteriores = await statusDosPedidos(cliente, comprador.usuarioId);
    const montado = montar(anteriores);
    if (!montado.ok) {
      await cliente.query("rollback");
      return montado;
    }
    const { rows } = await cliente.query<{ id: string }>(
      `insert into pedidos (usuario_id, loja, cnpj, administrador, pecas, subtotal_centavos, minimo_exigido, contato_nome, contato_telefone, endereco)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
      [
        comprador.usuarioId,
        comprador.loja,
        comprador.cnpj,
        comprador.admin,
        montado.pecas,
        montado.subtotalCentavos,
        montado.minimo.minimo,
        recebido.contato.nome,
        recebido.contato.telefone,
        JSON.stringify(recebido.endereco),
      ],
    );
    const id = Number(rows[0].id);
    for (const l of montado.linhas) {
      await cliente.query(
        "insert into itens_do_pedido (pedido_id, produto, slug, nome, marca, quantidade, preco_centavos) values ($1, $2, $3, $4, $5, $6, $7)",
        [id, l.produto, l.slug, l.nome, l.marca, l.quantidade, l.precoCentavos],
      );
    }
    await cliente.query("insert into eventos_do_pedido (pedido_id, status, por_usuario) values ($1, 'aguardando-pagamento', $2)", [id, comprador.usuarioId]);
    await cliente.query("commit");
    return { ok: true, numero: numeroDoPedido(id), pecas: montado.pecas, subtotalCentavos: montado.subtotalCentavos };
  } catch (e) {
    await cliente.query("rollback").catch(() => {});
    throw e;
  } finally {
    cliente.release();
  }
}

export interface PedidoListado {
  id: number;
  numero: string;
  status: StatusDoPedido;
  loja: string;
  cnpj: string | null;
  administrador: boolean;
  pecas: number;
  subtotalCentavos: number;
  minimoExigido: number;
  contatoNome: string;
  contatoTelefone: string;
  endereco: Record<string, string>;
  criadoEm: string;
  itens: { nome: string; slug: string; quantidade: number; precoCentavos: number }[];
}

/** Pedidos da loja (usuarioId) ou de todas as lojas (administrador), do mais novo para o mais antigo. */
export async function listarPedidos(pool: Pool, filtro: { usuarioId?: string; limite?: number } = {}): Promise<PedidoListado[]> {
  const limite = Math.min(Math.max(1, filtro.limite ?? 50), 200);
  const { rows } = await pool.query<{
    id: string;
    status: StatusDoPedido;
    loja: string;
    cnpj: string | null;
    administrador: boolean;
    pecas: number;
    subtotal_centavos: string;
    minimo_exigido: number;
    contato_nome: string;
    contato_telefone: string;
    endereco: Record<string, string>;
    criado_em: Date;
  }>(
    `select id, status, loja, cnpj, administrador, pecas, subtotal_centavos, minimo_exigido, contato_nome, contato_telefone, endereco, criado_em
       from pedidos ${filtro.usuarioId ? "where usuario_id = $2" : ""} order by criado_em desc, id desc limit $1`,
    filtro.usuarioId ? [limite, filtro.usuarioId] : [limite],
  );
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const itens = await pool.query<{ pedido_id: string; nome: string; slug: string; quantidade: number; preco_centavos: string }>(
    "select pedido_id, nome, slug, quantidade, preco_centavos from itens_do_pedido where pedido_id = any($1::bigint[]) order by id",
    [ids],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    numero: numeroDoPedido(Number(r.id)),
    status: r.status,
    loja: r.loja,
    cnpj: r.cnpj,
    administrador: r.administrador,
    pecas: r.pecas,
    subtotalCentavos: Number(r.subtotal_centavos),
    minimoExigido: r.minimo_exigido,
    contatoNome: r.contato_nome,
    contatoTelefone: r.contato_telefone,
    endereco: r.endereco ?? {},
    criadoEm: new Date(r.criado_em).toISOString(),
    itens: itens.rows
      .filter((i) => i.pedido_id === r.id)
      .map((i) => ({ nome: i.nome, slug: i.slug, quantidade: i.quantidade, precoCentavos: Number(i.preco_centavos) })),
  }));
}

/** O administrador muda a situação de um pedido, só pelos caminhos permitidos. Fica no histórico. */
export async function mudarStatus(pool: Pool, id: number, para: StatusDoPedido, porUsuario: string): Promise<{ ok: true } | Falha> {
  if (!STATUS.includes(para)) return { ok: false, codigo: "STATUS", mensagem: "Situação desconhecida." };
  const cliente = await pool.connect();
  try {
    await cliente.query("begin");
    const { rows } = await cliente.query<{ status: StatusDoPedido }>("select status from pedidos where id = $1 for update", [id]);
    if (!rows.length) {
      await cliente.query("rollback");
      return { ok: false, codigo: "NAO_ENCONTRADO", mensagem: "Pedido não encontrado." };
    }
    if (!podeMudarStatus(rows[0].status, para)) {
      await cliente.query("rollback");
      return { ok: false, codigo: "CAMINHO", mensagem: `Um pedido "${ROTULO_STATUS[rows[0].status]}" não pode passar para "${ROTULO_STATUS[para]}".` };
    }
    await cliente.query("update pedidos set status = $2, atualizado_em = now() where id = $1", [id, para]);
    await cliente.query("insert into eventos_do_pedido (pedido_id, status, por_usuario) values ($1, $2, $3)", [id, para, porUsuario]);
    await cliente.query("commit");
    return { ok: true };
  } catch (e) {
    await cliente.query("rollback").catch(() => {});
    throw e;
  } finally {
    cliente.release();
  }
}
