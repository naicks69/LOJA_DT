/**
 * Retrato do banco para o manifesto: cada tabela com o número de linhas e uma impressão digital
 * (checksum) do conteúdo, as sequências e a contagem de objetos (índices, restrições…).
 *
 * O checksum de uma tabela é o md5 da lista ordenada dos md5 de cada linha. Não depende da
 * ordem física das linhas, então o banco restaurado precisa dar exatamente o mesmo valor.
 * Tabelas particionadas entram partição por partição (é onde os dados ficam de fato).
 * O manifesto guarda só nomes, números e checksums: nenhum dado de cliente.
 */
import type { SessaoPsql } from "./executar.ts";

export interface EstatTabela {
  tabela: string;
  linhas: number;
  checksum: string;
}

export interface Estatisticas {
  tabelas: EstatTabela[];
  sequencias: { sequencia: string; valor: string | null }[];
  objetos: Record<string, number>;
}

/** Configuração da sessão para o texto das linhas sair igual em qualquer servidor. */
export const SQL_SESSAO_ESTAVEL = `SET TimeZone = 'UTC'; SET DateStyle = 'ISO, YMD'; SET IntervalStyle = 'postgres';
SET extra_float_digits = 1; SET bytea_output = 'hex'; SET search_path = pg_catalog`;

const ESQUEMAS_USUARIO = `n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg\\_toast%' AND n.nspname NOT LIKE 'pg\\_temp%'`;

const SQL_TABELAS = `SELECT quote_ident(n.nspname) || '.' || quote_ident(c.relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind = 'r' AND ${ESQUEMAS_USUARIO}
  AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e')
ORDER BY 1`;

const SQL_SEQUENCIAS = `SELECT quote_ident(schemaname) || '.' || quote_ident(sequencename), last_value::text
FROM pg_sequences WHERE schemaname NOT IN ('pg_catalog', 'information_schema') ORDER BY 1`;

const naoExtensao = (classe: string, col = "oid") =>
  `NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = '${classe}'::regclass AND d.objid = x.${col} AND d.deptype = 'e')`;

const SQL_OBJETOS = `SELECT 'tabelas', count(*) FROM pg_class x JOIN pg_namespace n ON n.oid = x.relnamespace WHERE x.relkind IN ('r','p') AND ${ESQUEMAS_USUARIO} AND ${naoExtensao("pg_class")}
UNION ALL SELECT 'indices', count(*) FROM pg_class x JOIN pg_namespace n ON n.oid = x.relnamespace WHERE x.relkind IN ('i','I') AND ${ESQUEMAS_USUARIO} AND ${naoExtensao("pg_class")}
UNION ALL SELECT 'visoes', count(*) FROM pg_class x JOIN pg_namespace n ON n.oid = x.relnamespace WHERE x.relkind IN ('v','m') AND ${ESQUEMAS_USUARIO} AND ${naoExtensao("pg_class")}
UNION ALL SELECT 'sequencias', count(*) FROM pg_class x JOIN pg_namespace n ON n.oid = x.relnamespace WHERE x.relkind = 'S' AND ${ESQUEMAS_USUARIO} AND ${naoExtensao("pg_class")}
UNION ALL SELECT 'restricoes', count(*) FROM pg_constraint x JOIN pg_namespace n ON n.oid = x.connamespace WHERE ${ESQUEMAS_USUARIO}
UNION ALL SELECT 'funcoes', count(*) FROM pg_proc x JOIN pg_namespace n ON n.oid = x.pronamespace WHERE ${ESQUEMAS_USUARIO} AND ${naoExtensao("pg_proc")}
UNION ALL SELECT 'gatilhos', count(*) FROM pg_trigger x JOIN pg_class c ON c.oid = x.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE NOT x.tgisinternal AND ${ESQUEMAS_USUARIO}
UNION ALL SELECT 'tipos', count(*) FROM pg_type x JOIN pg_namespace n ON n.oid = x.typnamespace WHERE x.typtype IN ('e','d') AND ${ESQUEMAS_USUARIO} AND ${naoExtensao("pg_type")}
UNION ALL SELECT 'extensoes', count(*) FROM pg_extension x WHERE x.extname <> 'plpgsql'`;

/** Coleta tudo na sessão aberta (que pode estar dentro da transação do snapshot). */
export async function coletar(s: SessaoPsql, opcoes: { checksums?: boolean } = {}): Promise<Estatisticas> {
  await s.consulta(SQL_SESSAO_ESTAVEL);
  const nomes = (await s.consulta(SQL_TABELAS)).map((l) => l[0]);
  const tabelas: EstatTabela[] = [];
  for (const t of nomes) {
    const sql =
      opcoes.checksums === false
        ? `SELECT count(*), '' FROM ${t}`
        : `SELECT count(*), md5(coalesce(string_agg(h, '' ORDER BY h), '')) FROM (SELECT md5(x::text) AS h FROM ${t} x) s`;
    const [[linhas, checksum]] = await s.consulta(sql);
    tabelas.push({ tabela: t, linhas: Number(linhas), checksum });
  }
  const sequencias = (await s.consulta(SQL_SEQUENCIAS)).map(([sequencia, valor]) => ({
    sequencia,
    valor: valor === "" ? null : valor,
  }));
  const objetos: Record<string, number> = {};
  for (const [k, v] of await s.consulta(SQL_OBJETOS)) objetos[k] = Number(v);
  return { tabelas, sequencias, objetos };
}

export interface Diferenca {
  item: string;
  esperado: string;
  encontrado: string;
}

/** Compara o retrato do banco restaurado com o do manifesto. Vazio = idêntico. */
export function comparar(esperado: Estatisticas, encontrado: Estatisticas): Diferenca[] {
  const dif: Diferenca[] = [];
  const mapa = new Map(encontrado.tabelas.map((t) => [t.tabela, t]));
  for (const t of esperado.tabelas) {
    const r = mapa.get(t.tabela);
    if (!r) {
      dif.push({ item: `tabela ${t.tabela}`, esperado: "existe", encontrado: "não existe" });
      continue;
    }
    mapa.delete(t.tabela);
    if (r.linhas !== t.linhas) dif.push({ item: `linhas de ${t.tabela}`, esperado: String(t.linhas), encontrado: String(r.linhas) });
    if (t.checksum && r.checksum !== t.checksum)
      dif.push({ item: `conteúdo de ${t.tabela}`, esperado: t.checksum, encontrado: r.checksum });
  }
  for (const extra of mapa.keys()) dif.push({ item: `tabela ${extra}`, esperado: "não existe", encontrado: "existe" });

  const seq = new Map(encontrado.sequencias.map((s) => [s.sequencia, s.valor]));
  for (const s of esperado.sequencias) {
    const v = seq.get(s.sequencia);
    if (v === undefined) dif.push({ item: `sequência ${s.sequencia}`, esperado: "existe", encontrado: "não existe" });
    else if (v !== s.valor) dif.push({ item: `sequência ${s.sequencia}`, esperado: String(s.valor), encontrado: String(v) });
  }
  for (const [k, v] of Object.entries(esperado.objetos)) {
    const r = encontrado.objetos[k] ?? 0;
    if (r !== v) dif.push({ item: `quantidade de ${k}`, esperado: String(v), encontrado: String(r) });
  }
  return dif;
}

export interface Suspeita {
  tabela: string;
  antes: number;
  agora: number | null;
}

/**
 * Operações suspeitas entre dois backups seguidos: tabela que sumiu, ou que perdeu mais que
 * `limite` (fração) das linhas. Tabelas pequenas (menos de `minimo` linhas) não contam.
 */
export function suspeitas(anterior: Estatisticas, atual: Estatisticas, limite: number, minimo = 50): Suspeita[] {
  const agora = new Map(atual.tabelas.map((t) => [t.tabela, t.linhas]));
  const out: Suspeita[] = [];
  for (const t of anterior.tabelas) {
    const n = agora.get(t.tabela);
    if (n === undefined) out.push({ tabela: t.tabela, antes: t.linhas, agora: null });
    else if (t.linhas >= minimo && n < t.linhas * (1 - limite)) out.push({ tabela: t.tabela, antes: t.linhas, agora: n });
  }
  return out;
}
