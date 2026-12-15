/**
 * Configuração do consentimento de cookies.
 *
 * VERSAO_POLITICA: aumente quando a Política de Cookies mudar de forma relevante (nova ferramenta, nova
 * finalidade). Quem escolheu numa versão anterior vê o aviso de novo, e nenhuma ferramenta opcional roda
 * até a nova escolha.
 */
export const VERSAO_POLITICA = 1;

/** Depois desse prazo o aviso aparece de novo (as escolhas antigas deixam de valer). */
export const VALIDADE_DIAS = 365;

/** Chave do registro no armazenamento local do navegador. */
export const CHAVE_REGISTRO = "dt-consentimento";

/**
 * Script curto do <head> (src/app/layout.tsx): o aviso de cookies vem pronto no HTML, para aparecer
 * junto com a página em vez de esperar o JavaScript; quem já respondeu (registro desta versão e dentro
 * do prazo) ganha a classe "consentimento-respondido" no <html> antes do primeiro desenho, e o aviso
 * nem chega a aparecer. É só para evitar o "pisca": quem decide de verdade continua sendo o registro
 * completo (lerRegistro/precisaPerguntar), lido pelo React logo depois.
 */
export const SCRIPT_AVISO_RESPONDIDO =
  `try{var r=JSON.parse(localStorage.getItem(${JSON.stringify(CHAVE_REGISTRO)})||"null");` +
  `if(r&&r.formato===1&&r.versaoPolitica===${VERSAO_POLITICA}&&typeof r.atualizadoEm==="string"&&` +
  `Date.now()-Date.parse(r.atualizadoEm)<=${VALIDADE_DIAS}*864e5)` +
  `document.documentElement.classList.add("consentimento-respondido")}catch(e){}`;

/** Quantas mudanças de escolha ficam no histórico local (comprovante para a própria pessoa). */
export const HISTORICO_MAX = 20;

export type CategoriaOpcional = "analise" | "marketing";
export type Categoria = "necessarios" | CategoriaOpcional;

export const CATEGORIAS: { id: Categoria; titulo: string; descricao: string; obrigatoria: boolean }[] = [
  {
    id: "necessarios",
    titulo: "Estritamente necessários",
    descricao:
      "Fazem o site funcionar: guardam a sacola, os favoritos e estas escolhas. Não dependem de autorização, mas você pode apagá-los nas configurações do navegador.",
    obrigatoria: true,
  },
  {
    id: "analise",
    titulo: "Desempenho e análise",
    descricao: "Mostram, de forma estatística, como o site é usado (páginas mais vistas, tempo de carregamento, erros) para melhorá-lo.",
    obrigatoria: false,
  },
  {
    id: "marketing",
    titulo: "Publicidade e marketing",
    descricao: "Medem o resultado de campanhas e permitem mostrar anúncios da DT Log em outros sites e redes sociais.",
    obrigatoria: false,
  },
];

/**
 * Registro opcional no servidor. Defina NEXT_PUBLIC_CONSENTIMENTO_LOG_URL quando existir um serviço próprio
 * para guardar os registros (só id anônimo, versão, data, método e escolhas — nenhum dado pessoal).
 * Sem a variável, o registro fica apenas no navegador da pessoa.
 */
export const LOG_URL = process.env.NEXT_PUBLIC_CONSENTIMENTO_LOG_URL || null;
