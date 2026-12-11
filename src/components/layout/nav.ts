/** `mobileOnly`: só no menu do celular — no computador o logo já leva ao início e o espaço do menu é curto. */
export const mainNav = [
  { href: "/", label: "Início", mobileOnly: true },
  { href: "/armacoes", label: "Armações" },
  { href: "/marcas", label: "Marcas", mega: true },
  { href: "/lancamentos", label: "Lançamentos" },
  { href: "/colecao-fotossensivel", label: "Fotossensível" },
  { href: "/fornecedores", label: "Fornecedores" },
] as const;
