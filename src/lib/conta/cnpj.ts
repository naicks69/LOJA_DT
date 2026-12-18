/**
 * CNPJ da loja (decisão de 2026-12-18: só compra loja com CNPJ). Aceita o formato numérico e o
 * alfanumérico, que a Receita Federal passou a emitir em julho de 2026 (12 letras ou números e 2 dígitos
 * verificadores). O cálculo é o mesmo nos dois: cada caractere vale o código ASCII menos 48 (os números
 * continuam valendo o próprio número), com pesos 2 a 9 da direita para a esquerda e módulo 11.
 */

const FORMATO = /^[A-Z0-9]{12}\d{2}$/;

/** Tira pontos, barra, traço e espaços e põe as letras em maiúsculas. */
export function normalizarCnpj(valor: string): string {
  return valor.replace(/[.\-/\s]/g, "").toUpperCase();
}

function digito(base: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = base.length - 1; i >= 0; i--) {
    soma += (base.charCodeAt(i) - 48) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

/** CNPJ válido (com ou sem pontuação). Recusa sequências repetidas como 00.000.000/0000-00. */
export function cnpjValido(valor: unknown): boolean {
  if (typeof valor !== "string" || valor.length > 20) return false;
  const c = normalizarCnpj(valor);
  if (!FORMATO.test(c) || /^(.)\1+$/.test(c)) return false;
  const primeiro = digito(c.slice(0, 12));
  const segundo = digito(c.slice(0, 12) + primeiro);
  return c.endsWith(`${primeiro}${segundo}`);
}

/** 12345678000195 → 12.345.678/0001-95 (só para mostrar). */
export function formatarCnpj(valor: string): string {
  const c = normalizarCnpj(valor);
  if (c.length !== 14) return valor;
  return `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}`;
}

/** Máscara enquanto a pessoa digita (aceita letras, que o CNPJ alfanumérico usa). */
export function mascararCnpj(valor: string): string {
  const c = normalizarCnpj(valor).replace(/[^A-Z0-9]/g, "").slice(0, 14);
  const partes = [c.slice(0, 2), c.slice(2, 5), c.slice(5, 8), c.slice(8, 12), c.slice(12, 14)];
  let s = partes[0];
  if (partes[1]) s += `.${partes[1]}`;
  if (partes[2]) s += `.${partes[2]}`;
  if (partes[3]) s += `/${partes[3]}`;
  if (partes[4]) s += `-${partes[4]}`;
  return s;
}
