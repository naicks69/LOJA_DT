import { CHAVE_REGISTRO, VALIDADE_DIAS } from "./config.ts";
import { CHAVE_RASCUNHO } from "../rascunho.ts";

/**
 * Tudo o que o próprio site grava no navegador hoje (auditoria de 2026-12-14). São itens estritamente
 * necessários: guardam o que a pessoa fez de propósito (sacola, favoritos, escolha de cookies). Nada disso
 * é enviado à DT Log. Se o site passar a gravar outra coisa, inclua aqui: a Política de Cookies usa esta lista.
 */
export interface ItemArmazenado {
  nome: string;
  tipo: string;
  finalidade: string;
  duracao: string;
}

export const ARMAZENAMENTO_ESSENCIAL: ItemArmazenado[] = [
  {
    nome: "dt-carrinho",
    tipo: "Armazenamento local do navegador",
    finalidade: "Guarda os itens da sacola (produto, cor, quantidade e preço exibido) entre uma visita e outra.",
    duracao: "Até você esvaziar a sacola ou apagar os dados do navegador.",
  },
  {
    nome: "dt-favoritos",
    tipo: "Armazenamento local do navegador",
    finalidade: "Guarda os produtos que você marcou como favoritos.",
    duracao: "Até você remover os favoritos ou apagar os dados do navegador.",
  },
  {
    nome: CHAVE_RASCUNHO,
    tipo: "Armazenamento da aba do navegador (sessão)",
    finalidade:
      "Guarda o que você digitou no checkout (nome, e-mail, telefone e endereço; nunca o CPF) para não se perder se a página for atualizada.",
    duracao: "Até você fechar a aba, tocar em “Limpar dados digitados” ou passarem 2 horas.",
  },
  {
    nome: CHAVE_REGISTRO,
    tipo: "Armazenamento local do navegador",
    finalidade: "Guarda suas escolhas de cookies, com data, versão da política e histórico de alterações.",
    duracao: `${VALIDADE_DIAS / 365 === 1 ? "12 meses" : `${VALIDADE_DIAS} dias`}; depois disso o aviso aparece de novo.`,
  },
];
