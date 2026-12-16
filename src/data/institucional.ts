/** Páginas institucionais (rodapé, navegação entre políticas). */
export const PAGINAS_INSTITUCIONAIS = [
  { href: "/politica-de-privacidade", titulo: "Política de Privacidade" },
  { href: "/termos-de-uso", titulo: "Termos de Uso" },
  { href: "/politica-de-cookies", titulo: "Política de Cookies" },
  { href: "/trocas-e-devolucoes", titulo: "Trocas e Devoluções" },
  { href: "/politica-de-entrega", titulo: "Política de Entrega" },
  { href: "/garantia", titulo: "Garantia" },
  { href: "/atendimento", titulo: "Atendimento e contato" },
  { href: "/perguntas-frequentes", titulo: "Perguntas frequentes" },
] as const;

export type PaginaInstitucional = (typeof PAGINAS_INSTITUCIONAIS)[number]["href"];

/**
 * Situação dos textos. Enquanto `preliminar` for true, cada página mostra o aviso de versão preliminar e
 * fica fora dos buscadores (noindex). Depois do preenchimento e da revisão jurídica: `preliminar: false`,
 * nova `versao` e a data em INFO.dataPublicacao (src/data/empresa.ts).
 */
export const TEXTOS = { versao: "0.1", preliminar: true };
