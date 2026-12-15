import { LIMITES, type DadosContato, type DadosEndereco } from "./formularios.ts";

/**
 * Rascunho do checkout: o que a pessoa digitou fica guardado SÓ nesta aba do navegador
 * (sessionStorage), para não se perder se a página for atualizada, a conexão cair ou ela for ver
 * outra página e voltar. Some sozinho ao fechar a aba e vence em 2 horas.
 *
 * Por segurança, o CPF nunca é guardado (precisa ser digitado de novo) — nem senha ou dado de cartão,
 * que o checkout não pede. Nada disso é enviado à DT Log.
 */

export const CHAVE_RASCUNHO = "dt-checkout-rascunho";
export const VALIDADE_RASCUNHO_MS = 2 * 60 * 60 * 1000;

export type ContatoSalvo = Omit<DadosContato, "cpf">;

export interface Rascunho {
  v: 1;
  em: number;
  contato: ContatoSalvo;
  endereco: DadosEndereco;
}

const CAMPOS_CONTATO = ["nome", "email", "telefone"] as const;
const CAMPOS_ENDERECO = ["cep", "rua", "numero", "complemento", "bairro", "cidade", "uf"] as const;

const campo = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");

/** Monta o rascunho a partir do formulário, sem o CPF. */
export function montarRascunho(contato: DadosContato, endereco: DadosEndereco, agora = Date.now()): Rascunho {
  const c = {} as ContatoSalvo;
  for (const k of CAMPOS_CONTATO) c[k] = campo(contato[k], LIMITES[k]);
  const e = {} as DadosEndereco;
  for (const k of CAMPOS_ENDERECO) e[k] = campo(endereco[k], k === "uf" ? 2 : LIMITES[k]);
  return { v: 1, em: agora, contato: c, endereco: e };
}

/** Há algo digitado que valha guardar? */
export function temConteudo(r: Rascunho): boolean {
  return [...Object.values(r.contato), ...Object.values(r.endereco)].some((v) => v.trim() !== "");
}

/** Lê o rascunho guardado; formato estranho ou vencido = nada (e o formulário começa vazio). */
export function lerRascunho(texto: string | null, agora = Date.now()): Rascunho | null {
  if (!texto) return null;
  let dados: unknown;
  try {
    dados = JSON.parse(texto);
  } catch {
    return null;
  }
  if (!dados || typeof dados !== "object") return null;
  const o = dados as Record<string, unknown>;
  if (o.v !== 1 || typeof o.em !== "number" || !Number.isFinite(o.em)) return null;
  if (agora - o.em > VALIDADE_RASCUNHO_MS || o.em - agora > 60_000) return null;
  const contato = (o.contato && typeof o.contato === "object" ? o.contato : {}) as Record<string, unknown>;
  const endereco = (o.endereco && typeof o.endereco === "object" ? o.endereco : {}) as Record<string, unknown>;
  const r = montarRascunho(
    { nome: campo(contato.nome, LIMITES.nome), email: campo(contato.email, LIMITES.email), telefone: campo(contato.telefone, LIMITES.telefone), cpf: "" },
    {
      cep: campo(endereco.cep, LIMITES.cep),
      rua: campo(endereco.rua, LIMITES.rua),
      numero: campo(endereco.numero, LIMITES.numero),
      complemento: campo(endereco.complemento, LIMITES.complemento),
      bairro: campo(endereco.bairro, LIMITES.bairro),
      cidade: campo(endereco.cidade, LIMITES.cidade),
      uf: campo(endereco.uf, 2),
    },
    o.em,
  );
  return temConteudo(r) ? r : null;
}

/* Acesso ao armazenamento da aba: qualquer falha (navegação privada, armazenamento cheio ou bloqueado)
   só desliga o rascunho — o checkout continua funcionando. */

export function carregarRascunho(): Rascunho | null {
  try {
    return lerRascunho(window.sessionStorage.getItem(CHAVE_RASCUNHO));
  } catch {
    return null;
  }
}

export function guardarRascunho(r: Rascunho): void {
  try {
    if (temConteudo(r)) window.sessionStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(r));
    else window.sessionStorage.removeItem(CHAVE_RASCUNHO);
  } catch {
    /* sem armazenamento: o rascunho só não é guardado */
  }
}

export function apagarRascunho(): void {
  try {
    window.sessionStorage.removeItem(CHAVE_RASCUNHO);
  } catch {
    /* nada a apagar */
  }
}
