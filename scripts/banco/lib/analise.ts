/**
 * Leitura de um arquivo de migração SQL à procura de comandos que apagam dados ou quebram a
 * versão do site que ainda está no ar. Não substitui a revisão de uma pessoa; serve de trava.
 */

export interface Achado {
  linha: number;
  gravidade: "perda-de-dados" | "compatibilidade";
  comando: string;
  explicacao: string;
}

const REGRAS: { re: RegExp; gravidade: Achado["gravidade"]; explicacao: string }[] = [
  { re: /^drop\s+(table|schema|database|materialized\s+view|sequence|type)\b/, gravidade: "perda-de-dados", explicacao: "apaga a estrutura e todos os dados dela" },
  { re: /^alter\s+table\b.*\bdrop\s+(?!constraint\b|default\b|not\s+null\b|identity\b|expression\b)(column\s+)?(if\s+exists\s+)?[\w"]+/, gravidade: "perda-de-dados", explicacao: "apaga uma coluna e os dados dela" },
  { re: /^truncate\b/, gravidade: "perda-de-dados", explicacao: "esvazia a tabela" },
  { re: /^delete\s+from\b(?!.*\bwhere\b)/, gravidade: "perda-de-dados", explicacao: "DELETE sem WHERE apaga todas as linhas" },
  { re: /^update\b(?!.*\bwhere\b).*\bset\b/, gravidade: "perda-de-dados", explicacao: "UPDATE sem WHERE altera todas as linhas" },
  { re: /^alter\s+table\b.*\balter\s+(column\s+)?\S+\s+(set\s+data\s+)?type\b/, gravidade: "perda-de-dados", explicacao: "mudar o tipo pode cortar ou converter valores" },
  { re: /^alter\s+table\b.*\brename\b/, gravidade: "compatibilidade", explicacao: "renomear quebra a versão do site que ainda usa o nome antigo" },
  { re: /^alter\s+table\b.*\bset\s+not\s+null\b/, gravidade: "compatibilidade", explicacao: "falha se houver linhas vazias e trava a tabela enquanto confere" },
  { re: /^(?!.*\bdefault\b)alter\s+table\b.*\badd\s+(column\s+)?(?!constraint\b)\S+\s+.*\bnot\s+null\b/, gravidade: "compatibilidade", explicacao: "coluna obrigatória sem valor padrão falha em tabela com dados" },
];

/** Tira comentários e o conteúdo de textos entre aspas, mantendo as quebras de linha. */
function limpar(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/--[^\n]*/g, "")
    .replace(/\$(\w*)\$[\s\S]*?\$\1\$/g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/'(?:[^']|'')*'/g, (m) => m.replace(/[^\n]/g, " "));
}

export function analisarSql(sql: string): Achado[] {
  const texto = limpar(sql);
  const achados: Achado[] = [];
  let inicio = 0;
  for (const parte of texto.split(";")) {
    const comando = parte.replace(/\s+/g, " ").trim().toLowerCase();
    const linha = texto.slice(0, inicio).split("\n").length + (parte.match(/^\s*/)?.[0].split("\n").length ?? 1) - 1;
    inicio += parte.length + 1;
    if (!comando) continue;
    for (const r of REGRAS) {
      if (r.re.test(comando)) {
        achados.push({ linha, gravidade: r.gravidade, comando: comando.slice(0, 120), explicacao: r.explicacao });
        break;
      }
    }
  }
  return achados;
}
