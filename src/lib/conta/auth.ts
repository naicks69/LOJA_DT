import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { Pool } from "pg";
import { opcoesDeConexao } from "../banco/verificar.ts";
import { escreverLog, type Nivel } from "../observabilidade/log.ts";
import { cabecalhosConfiados } from "../seguranca/ip.ts";
import { LimitadorJanela, MINUTO } from "../seguranca/limite.ts";
import { chaveDoEmail, ehAdmin, emailLiberado, segredoDaSessao } from "./acesso-teste.ts";
import { cnpjValido, normalizarCnpj } from "./cnpj.ts";

/**
 * Login das lojas (fase de testes). Usa a Better Auth, biblioteca mantida e de código aberto, como pede
 * docs/SEGURANCA.md ("nunca um sistema feito do zero"): senha guardada só como resumo (scrypt), sessão
 * no banco, cookie HttpOnly e Secure, conferência de origem e limite de tentativas.
 *
 * Fase de testes (2026-12-18): só e-mails de CONTA_TESTE_EMAILS criam conta e entram. Sem e-mail de
 * confirmação nem recuperação de senha, porque a loja ainda não tem serviço de e-mail (item AR).
 * A coleta de uso da biblioteca fica desligada.
 */

export const ROTA_BASE = "/api/auth";
export const TAMANHO_MINIMO_SENHA = 10;

/** Caminhos da biblioteca que o site usa. O resto responde 404 (ver src/app/api/auth/[...all]/route.ts). */
export const CAMINHOS_LIBERADOS = new Set(["/sign-up/email", "/sign-in/email", "/sign-out", "/get-session"]);

/** 5 tentativas de login a cada 15 minutos por conta, além do limite por IP do proxy (docs/SEGURANCA.md). */
const porConta = new LimitadorJanela(5_000);
const REGRA_CONTA = { limite: 5, janelaMs: 15 * MINUTO };

function texto(v: unknown, min: number, max: number): boolean {
  return typeof v === "string" && v.trim().length >= min && v.trim().length <= max;
}

function criar(url: string, segredo: string) {
  const pool = new Pool({ ...opcoesDeConexao(url), max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 15_000 });
  pool.on("error", () => {
    /* conexão parada que caiu (o Neon dorme): a próxima consulta abre outra */
  });

  const base = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  return betterAuth({
    appName: "DT Log",
    baseURL: base,
    basePath: ROTA_BASE,
    secret: segredo,
    database: pool,
    trustedOrigins: [base],
    telemetry: { enabled: false },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: TAMANHO_MINIMO_SENHA,
      maxPasswordLength: 128,
      autoSignIn: true,
      requireEmailVerification: false,
    },
    user: {
      modelName: "usuarios",
      additionalFields: {
        loja: { type: "string", required: true, input: true },
        // CNPJ da loja (só loja com CNPJ compra, decisão de 2026-12-18). Obrigatório no cadastro, menos
        // para o administrador (CONTA_ADMIN_EMAILS). Guardado só com letras e números.
        cnpj: { type: "string", required: false, input: true },
      },
    },
    session: { modelName: "sessoes", expiresIn: 7 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
    account: { modelName: "contas_de_acesso" },
    verification: { modelName: "verificacoes" },
    rateLimit: { enabled: true, storage: "memory", window: 60, max: 30 },
    advanced: {
      cookiePrefix: "dtlog",
      ipAddress: { ipAddressHeaders: cabecalhosConfiados() },
    },
    logger: {
      level: "warn",
      log: (nivel, mensagem) => {
        const n: Nivel = nivel === "error" ? "erro" : nivel === "warn" ? "aviso" : "info";
        // Só a mensagem, limpa: e-mails e tokens são trocados por "[omitido]" (src/lib/seguranca/limpeza.ts).
        escreverLog("servidor", n, { tipo: "conta", detalhe: String(mensagem).slice(0, 300) });
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-up/email" && ctx.path !== "/sign-in/email") return;
        const corpo = (ctx.body ?? {}) as Record<string, unknown>;
        if (!emailLiberado(corpo.email)) {
          throw new APIError("FORBIDDEN", { code: "EMAIL_FORA_DO_TESTE", message: "Este e-mail não está liberado para o teste." });
        }
        if (ctx.path === "/sign-up/email") {
          if (!texto(corpo.name, 2, 120) || !texto(corpo.loja, 2, 120)) {
            throw new APIError("BAD_REQUEST", { code: "DADOS_INVALIDOS", message: "Preencha seu nome e o nome da loja." });
          }
          if (corpo.cnpj !== undefined && corpo.cnpj !== null && typeof corpo.cnpj !== "string") {
            throw new APIError("BAD_REQUEST", { code: "CNPJ_INVALIDO", message: "Confira o CNPJ." });
          }
          const cnpj = typeof corpo.cnpj === "string" ? corpo.cnpj.trim() : "";
          if (!cnpj && !ehAdmin(corpo.email)) {
            throw new APIError("BAD_REQUEST", { code: "CNPJ_OBRIGATORIO", message: "Informe o CNPJ da loja." });
          }
          if (cnpj && !cnpjValido(cnpj)) {
            throw new APIError("BAD_REQUEST", { code: "CNPJ_INVALIDO", message: "Confira o CNPJ." });
          }
          return;
        }
        const r = porConta.consumir([{ chave: chaveDoEmail(String(corpo.email)), regra: REGRA_CONTA }]);
        if (!r.permitido) {
          throw new APIError("TOO_MANY_REQUESTS", { code: "MUITAS_TENTATIVAS", message: "Muitas tentativas. Espere alguns minutos." });
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          // Segunda trava, no momento de gravar: nenhuma conta nasce fora da lista do teste.
          // O CNPJ é gravado só com letras e números (ou vazio, no caso do administrador).
          before: async (usuario) => {
            if (!emailLiberado(usuario.email)) return false;
            const bruto = (usuario as { cnpj?: unknown }).cnpj;
            const cnpj = typeof bruto === "string" && bruto.trim() ? normalizarCnpj(bruto) : null;
            if (cnpj && !cnpjValido(cnpj)) return false;
            return { data: { ...usuario, cnpj } };
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof criar>;
// Uma instância por processo, guardada no objeto global: o Next.js carrega rotas, páginas e o início do
// servidor em pacotes separados, e cada um abriria o próprio grupo de conexões com o banco.
const g = globalThis as typeof globalThis & { __dtLogAuth?: Auth };

/** O login, ou null se o site não tem banco (sem DATABASE_URL). */
export function obterAuth(): Auth | null {
  if (g.__dtLogAuth) return g.__dtLogAuth;
  const url = process.env.DATABASE_URL?.trim();
  const segredo = segredoDaSessao();
  if (!url || !segredo) return null;
  g.__dtLogAuth = criar(url, segredo);
  return g.__dtLogAuth;
}
