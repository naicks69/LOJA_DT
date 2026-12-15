import { digits, isValidCEP, isValidCPF, isValidEmail, isValidPhone, UFS } from "./masks.ts";

/**
 * Regras dos formulários (conta e checkout) num só lugar, para valerem igual no navegador e, quando os
 * envios existirem, no servidor. O navegador usa estas funções para orientar quem preenche; o servidor
 * precisa chamá-las de novo, porque a validação da tela pode ser contornada.
 *
 * Hoje nenhum desses formulários envia dados: eles só conferem o preenchimento (veja AccountView e
 * CheckoutView).
 */

/** Tamanho máximo de cada campo (o campo da tela não aceita mais do que isso). */
export const LIMITES = {
  nome: 120,
  email: 254,
  senhaMin: 8,
  senhaMax: 128,
  telefone: 16,
  cpf: 14,
  cep: 9,
  rua: 120,
  numero: 10,
  complemento: 60,
  bairro: 60,
  cidade: 60,
  busca: 80,
} as const;

export type Erros = Partial<Record<string, string>>;

export type DadosConta = { nome?: string; email: string; senha: string };
export type DadosContato = { nome: string; email: string; telefone: string; cpf: string };
export type DadosEndereco = { cep: string; rua: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string };

// Caracteres de controle (quebras de linha, tabulação, nulo...) não têm uso nesses campos de uma linha.
const CONTROLE = /[\u0000-\u001f\u007f-\u009f]/g;

/** Tira caracteres de controle e espaços das pontas. Não altera acentos nem pontuação. */
export function limparTexto(v: string): string {
  return v.replace(CONTROLE, "").trim();
}

const longo = (max: number) => `Use no máximo ${max} caracteres.`;

function nomeCompleto(v: string, e: Erros) {
  const nome = limparTexto(v);
  if (nome.length > LIMITES.nome) e.nome = longo(LIMITES.nome);
  else if (nome.split(/\s+/).filter(Boolean).length < 2) e.nome = "Informe nome e sobrenome.";
}

function email(v: string, e: Erros) {
  const t = v.trim();
  // O tamanho é conferido antes da expressão regular, para nenhum texto enorme chegar a ela.
  if (t.length > LIMITES.email) e.email = longo(LIMITES.email);
  else if (!isValidEmail(t)) e.email = "Informe um e-mail válido.";
}

export function validarConta(d: DadosConta, aba: "entrar" | "criar"): Erros {
  const e: Erros = {};
  if (aba === "criar") nomeCompleto(d.nome ?? "", e);
  email(d.email, e);
  if (d.senha.length > LIMITES.senhaMax) e.senha = longo(LIMITES.senhaMax);
  else if (d.senha.length < LIMITES.senhaMin) e.senha = `A senha precisa ter pelo menos ${LIMITES.senhaMin} caracteres.`;
  return e;
}

export function validarContato(c: DadosContato): Erros {
  const e: Erros = {};
  nomeCompleto(c.nome, e);
  email(c.email, e);
  if (c.telefone.length > LIMITES.telefone || !isValidPhone(c.telefone) || digits(c.telefone).length > 11) e.telefone = "Informe um telefone com DDD.";
  if (c.cpf.length > LIMITES.cpf || !isValidCPF(c.cpf)) e.cpf = "CPF inválido.";
  return e;
}

export function validarEndereco(a: DadosEndereco): Erros {
  const e: Erros = {};
  if (a.cep.length > LIMITES.cep || !isValidCEP(a.cep)) e.cep = "CEP deve ter 8 dígitos.";
  const rua = limparTexto(a.rua);
  if (rua.length > LIMITES.rua) e.rua = longo(LIMITES.rua);
  else if (rua.length < 3) e.rua = "Informe o endereço.";
  const numero = limparTexto(a.numero);
  if (numero.length > LIMITES.numero) e.numero = longo(LIMITES.numero);
  else if (!numero) e.numero = "Informe o número (ou S/N).";
  if (limparTexto(a.complemento).length > LIMITES.complemento) e.complemento = longo(LIMITES.complemento);
  const bairro = limparTexto(a.bairro);
  if (bairro.length > LIMITES.bairro) e.bairro = longo(LIMITES.bairro);
  else if (bairro.length < 2) e.bairro = "Informe o bairro.";
  const cidade = limparTexto(a.cidade);
  if (cidade.length > LIMITES.cidade) e.cidade = longo(LIMITES.cidade);
  else if (cidade.length < 2) e.cidade = "Informe a cidade.";
  if (!a.uf) e.uf = "Selecione o estado.";
  else if (!(UFS as readonly string[]).includes(a.uf)) e.uf = "Estado inválido.";
  return e;
}
