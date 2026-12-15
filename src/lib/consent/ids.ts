/**
 * Formato dos IDs das ferramentas opcionais. Os IDs entram em código inline e na política de segurança
 * de conteúdo (CSP): aceitar só o formato esperado evita injeção por configuração errada.
 * Sem imports, para poder ser usado também pelo next.config.ts.
 */
export const idGa4 = (v: string | undefined | null): string | null => (/^G-[A-Z0-9]{4,20}$/.test(v ?? "") ? v! : null);
export const idMetaPixel = (v: string | undefined | null): string | null => (/^\d{6,20}$/.test(v ?? "") ? v! : null);
