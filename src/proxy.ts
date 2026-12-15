import { NextResponse, type NextRequest } from "next/server";
import { LimitadorJanela } from "@/lib/seguranca/limite";
import { ipDoCliente } from "@/lib/seguranca/ip";
import { hostsDoSite, METODOS_SEGUROS, origemPermitida } from "@/lib/seguranca/origem";
import { normalizarCaminho, POLITICA_ACAO_SERVIDOR, politicaPara } from "@/lib/seguranca/politicas";
import { registrarEvento } from "@/lib/seguranca/registro";
import { respostaErro } from "@/lib/seguranca/entrada";
import { acessoBasic, DESAFIO_BASIC } from "@/lib/observabilidade/acesso";

/**
 * Guarda das rotas de API e da área administrativa (roda antes delas, no servidor):
 *  1. limite de requisições por cliente e teto geral, conforme o tipo de rota (src/lib/seguranca/politicas.ts);
 *  2. área administrativa sempre bloqueada (404) até existir login de administrador de verdade — a única
 *     exceção é o painel técnico /admin/saude, que só abre com a senha de PAINEL_TECNICO_TOKEN;
 *  3. pedidos que alteram dados só são aceitos quando vêm do próprio site (proteção contra CSRF);
 *  4. pedidos falsos de "Server Action" (a loja não usa) recusados antes de chegar às páginas.
 *
 * As páginas da loja não passam por aqui: elas não recebem dados e são servidas prontas.
 * Cada rota continua responsável por validar a entrada e conferir permissões — o proxy é uma camada a
 * mais, não a única (recomendação da própria documentação do Next.js).
 */

const limitador = new LimitadorJanela();

export function proxy(request: NextRequest) {
  const caminho = normalizarCaminho(request.nextUrl.pathname);
  const acaoServidor = request.headers.has("next-action") && !caminho.startsWith("/api/");
  const politica = acaoServidor ? POLITICA_ACAO_SERVIDOR : politicaPara(caminho);
  const metodo = request.method.toUpperCase();
  const { ip, fonte } = ipDoCliente(request.headers);
  const base = { ip, fonteIp: fonte, metodo, caminho, politica: politica.nome };

  const itens = [{ chave: `geral:${politica.nome}`, regra: politica.geral }];
  if (ip) itens.push({ chave: `ip:${politica.nome}:${ip}`, regra: politica.porIp });
  const limite = limitador.consumir(itens);
  if (!limite.permitido) {
    const segundos = Math.max(1, Math.ceil(limite.reiniciaEmMs / 1000));
    if (limite.primeiroBloqueio) registrarEvento("limite_excedido", { ...base, alcance: limite.chave.startsWith("geral:") ? "geral" : "cliente", limite: limite.regra.limite, janelaSegundos: limite.regra.janelaMs / 1000 });
    return respostaErro(429, "Muitas tentativas em pouco tempo. Aguarde um pouco e tente de novo.", {
      "retry-after": String(segundos),
      "ratelimit-limit": String(limite.regra.limite),
      "ratelimit-remaining": "0",
      "ratelimit-reset": String(segundos),
    });
  }

  // A loja não tem Server Actions: pedido com Next-Action é falso. Recusado sem registro individual (o
  // excesso já gera "limite_excedido" acima), para não encher o log.
  if (acaoServidor) return respostaErro(400, "Pedido inválido.");

  if (politica.bloquear) {
    registrarEvento("admin_bloqueado", base);
    return respostaErro(404, "Não encontrado.");
  }

  // Painel técnico: senha de PAINEL_TECNICO_TOKEN por HTTP Basic. Sem senha configurada, segue
  // bloqueado como o resto da área administrativa.
  if (politica.painel) {
    const acesso = acessoBasic(request.headers.get("authorization"));
    if (acesso === "desligado") {
      registrarEvento("admin_bloqueado", base);
      return respostaErro(404, "Não encontrado.");
    }
    if (acesso === "negado") registrarEvento("painel_acesso_negado", { ...base, via: "basic" });
    if (acesso !== "liberado") return respostaErro(401, "Acesso restrito.", { "www-authenticate": DESAFIO_BASIC });
  }

  if (!METODOS_SEGUROS.has(metodo) && !politica.semChecagemDeOrigem) {
    const decisao = origemPermitida(request.headers, hostsDoSite(request.headers));
    if (!decisao.ok) {
      registrarEvento("origem_recusada", { ...base, motivo: decisao.motivo });
      return respostaErro(403, "Pedido recusado.");
    }
  }

  const resposta = NextResponse.next();
  resposta.headers.set("ratelimit-limit", String(limite.regra.limite));
  resposta.headers.set("ratelimit-remaining", String(limite.restante));
  resposta.headers.set("ratelimit-reset", String(Math.ceil(limite.reiniciaEmMs / 1000)));
  return resposta;
}

export const config = {
  matcher: [
    "/api/:path*",
    "/admin",
    "/admin/:path*",
    { source: "/:path*", has: [{ type: "header", key: "next-action" }] },
  ],
};
