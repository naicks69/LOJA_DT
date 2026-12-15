import { HORA, MINUTO, type Regra } from "./limite.ts";

/**
 * Limites por tipo de rota, proporcionais ao risco. Cada política tem um limite por cliente (endereço
 * IP) e um teto geral (todos os clientes somados). O teto geral segura ataques espalhados por muitos
 * endereços ou com cabeçalho de IP forjado, sem depender de identificar ninguém.
 *
 * Os números consideram que muitas pessoas no Brasil saem para a internet pelo mesmo IP (CGNAT das
 * operadoras móveis): o limite por IP precisa caber várias pessoas reais ao mesmo tempo.
 *
 * Hoje a loja não tem login, cadastro, recuperação de senha, envio de formulários, busca no servidor
 * nem checkout no servidor — tudo isso ainda roda só no navegador e não envia nada. As políticas já
 * valem para os endereços onde essas rotas vão existir, para nascerem protegidas. Quando forem criadas,
 * a rota de login também precisa limitar por CONTA (e-mail), além do IP: use LimitadorJanela direto
 * na rota com a chave da conta (veja docs/SEGURANCA.md).
 */

export interface Politica {
  nome: string;
  porIp: Regra;
  geral: Regra;
  /** Bloqueia sempre (404), até existir autenticação de administrador. */
  bloquear?: boolean;
  /** Não exige mesma origem (relatórios que o próprio navegador envia). */
  semChecagemDeOrigem?: boolean;
}

const r = (limite: number, janelaMs: number): Regra => ({ limite, janelaMs });

export const POLITICAS: { padrao: RegExp; politica: Politica }[] = [
  {
    padrao: /^\/(api\/)?admin(\/|$)/,
    politica: { nome: "admin", porIp: r(10, 10 * MINUTO), geral: r(200, 10 * MINUTO), bloquear: true },
  },
  {
    padrao: /^\/api\/(conta|auth)\/(entrar|login|sessao)\/?$/,
    politica: { nome: "login", porIp: r(20, 15 * MINUTO), geral: r(600, 15 * MINUTO) },
  },
  {
    padrao: /^\/api\/(conta|auth)\/(cadastro|criar|registrar)\/?$/,
    politica: { nome: "cadastro", porIp: r(5, HORA), geral: r(120, HORA) },
  },
  {
    padrao: /^\/api\/(conta|auth)\/(recuperar-senha|redefinir-senha|esqueci-senha)\/?$/,
    politica: { nome: "recuperacao", porIp: r(5, HORA), geral: r(60, HORA) },
  },
  {
    padrao: /^\/api\/(formularios|contato|newsletter)(\/|$)/,
    politica: { nome: "formulario", porIp: r(10, 10 * MINUTO), geral: r(300, 10 * MINUTO) },
  },
  {
    padrao: /^\/api\/busca(\/|$)/,
    politica: { nome: "busca", porIp: r(60, MINUTO), geral: r(1200, MINUTO) },
  },
  {
    padrao: /^\/api\/(checkout|pedidos?|frete|pagamentos?|carrinho)(\/|$)/,
    politica: { nome: "checkout", porIp: r(30, 10 * MINUTO), geral: r(600, 10 * MINUTO) },
  },
  {
    padrao: /^\/api\/seguranca\/csp\/?$/,
    politica: { nome: "csp", porIp: r(30, MINUTO), geral: r(600, MINUTO), semChecagemDeOrigem: true },
  },
  {
    // Relatos de falha do próprio site (src/lib/monitoramento). Uma página manda no máximo 20; o limite
    // por IP cobre várias abas e a rede compartilhada (CGNAT), e o geral impede inundar os registros.
    padrao: /^\/api\/monitoramento\/?$/,
    politica: { nome: "monitoramento", porIp: r(60, MINUTO), geral: r(1200, MINUTO) },
  },
  {
    padrao: /^\/api\/conta(\/|$)/,
    politica: { nome: "conta", porIp: r(30, MINUTO), geral: r(1200, MINUTO) },
  },
];

/**
 * Pedidos de "Server Action" (cabeçalho Next-Action) a páginas. A loja não usa Server Actions; sem esta
 * barreira, cada pedido falso fazia o Next.js gravar um rastro de erro de ~10 linhas no log — um jeito
 * barato de inundar os registros. Se um dia o site usar Server Actions, tire o bloqueio em src/proxy.ts
 * (o limite pode ficar).
 */
export const POLITICA_ACAO_SERVIDOR: Politica = { nome: "acao-servidor", porIp: r(30, MINUTO), geral: r(600, MINUTO) };

/** Qualquer outra rota /api. */
export const POLITICA_API: Politica = { nome: "api", porIp: r(120, MINUTO), geral: r(3000, MINUTO) };

/**
 * Caminho em forma única para comparar com as políticas: decodificado (%61dmin = admin), minúsculo,
 * sem barras repetidas — para nenhuma variação de escrita escapar da regra.
 */
export function normalizarCaminho(caminho: string): string {
  let c = caminho.split("?")[0];
  for (let i = 0; i < 3 && /%[0-9a-f]{2}/i.test(c); i++) {
    try {
      c = decodeURIComponent(c);
    } catch {
      break;
    }
  }
  c = c.replace(/\\/g, "/").replace(/\/{2,}/g, "/").toLowerCase();
  return c.startsWith("/") ? c : `/${c}`;
}

export function politicaPara(caminho: string): Politica {
  const c = normalizarCaminho(caminho);
  for (const { padrao, politica } of POLITICAS) if (padrao.test(c)) return politica;
  return POLITICA_API;
}
