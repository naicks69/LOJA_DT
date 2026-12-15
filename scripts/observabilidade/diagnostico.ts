/**
 * Diagnóstico a partir dos logs (lógica pura; a linha de comando fica em diagnosticar.ts).
 *
 * Lê as linhas JSON que o site grava ("evento": monitoramento, seguranca, alerta, servidor,
 * verificacao_externa), agrupa as ocorrências iguais e responde, para cada problema: onde ocorreu, qual
 * operação foi afetada, se é recorrente, se há impacto para o cliente, como reproduzir e como corrigir.
 */

export interface Linha {
  evento: string;
  nivel?: string;
  em?: string;
  versaoServidor?: string;
  tipo?: string;
  detalhe?: string;
  rota?: string;
  caminho?: string;
  local?: string;
  alvo?: string;
  digest?: string;
  nome?: string;
  mensagem?: string;
  metodo?: string;
  status?: number;
  duracaoMs?: number;
  valor?: number;
  classificacao?: string;
  aparelho?: string;
  versao?: string;
  repetidosNoMinutoAnterior?: number;
  situacao?: string;
  titulo?: string;
  politica?: string;
  [k: string]: unknown;
}

/** Tira a linha JSON de dentro de uma linha de log (o Render pode pôr data e hora na frente). */
export function lerLinha(texto: string): Linha | null {
  const i = texto.indexOf("{");
  if (i < 0) return null;
  const j = texto.lastIndexOf("}");
  if (j <= i) return null;
  try {
    const o = JSON.parse(texto.slice(i, j + 1)) as Record<string, unknown>;
    return typeof o.evento === "string" ? (o as Linha) : null;
  } catch {
    return null;
  }
}

export interface Grupo {
  chave: string;
  evento: string;
  tipo: string;
  detalhe?: string;
  rota?: string;
  onde?: string;
  nivel: string;
  total: number;
  primeiro: string;
  ultimo: string;
  mensagens: Set<string>;
  minutos: Set<string>;
  horas: Set<string>;
  versoes: Set<string>;
  aparelhos: Map<string, number>;
  exemplos: Linha[];
}

const PESO: Record<string, number> = { critico: 4, erro: 3, aviso: 2, info: 1 };

export function agrupar(linhas: Linha[]): Grupo[] {
  const grupos = new Map<string, Grupo>();
  for (const l of linhas) {
    if (l.evento !== "monitoramento" && l.evento !== "seguranca") continue;
    const tipo = l.tipo ?? "?";
    const rota = l.rota ?? l.caminho;
    const onde = l.local ?? l.alvo ?? l.digest ?? (l.evento === "seguranca" ? l.politica : undefined);
    // Mesmo local no código = mesmo problema, ainda que a mensagem varie; sem local, a mensagem separa.
    const chave = [l.evento, tipo, l.detalhe ?? "", rota ?? "", onde ?? "", l.nome ?? "", onde ? "" : (l.mensagem ?? "")].join("|");
    let g = grupos.get(chave);
    const em = l.em ?? "";
    if (!g) {
      g = { chave, evento: l.evento, tipo, detalhe: l.detalhe, rota, onde, nivel: l.nivel ?? "info", total: 0, primeiro: em, ultimo: em, mensagens: new Set(), minutos: new Set(), horas: new Set(), versoes: new Set(), aparelhos: new Map(), exemplos: [] };
      grupos.set(chave, g);
    }
    const vezes = 1 + (typeof l.repetidosNoMinutoAnterior === "number" ? l.repetidosNoMinutoAnterior : 0);
    g.total += vezes;
    if (em && em < g.primeiro) g.primeiro = em;
    if (em > g.ultimo) g.ultimo = em;
    if (em) {
      g.minutos.add(em.slice(0, 16));
      g.horas.add(em.slice(0, 13));
    }
    const v = l.versao ?? l.versaoServidor;
    if (v) g.versoes.add(String(v));
    if (l.aparelho) g.aparelhos.set(l.aparelho, (g.aparelhos.get(l.aparelho) ?? 0) + vezes);
    if ((PESO[l.nivel ?? "info"] ?? 0) > (PESO[g.nivel] ?? 0)) g.nivel = l.nivel ?? g.nivel;
    if (g.exemplos.length < 2) g.exemplos.push(l);
    if (l.mensagem && g.mensagens.size < 3) g.mensagens.add(l.mensagem);
  }
  return [...grupos.values()].sort((a, b) => (PESO[b.nivel] ?? 0) - (PESO[a.nivel] ?? 0) || b.total - a.total);
}

interface Ficha {
  titulo: string;
  operacao: string;
  impacto: string;
  reproduzir: string[];
  corrigir: string[];
}

const pagina = (g: Grupo) => g.rota ?? "(página desconhecida)";

/** O que cada tipo de problema significa, em linguagem de operação. */
export function ficha(g: Grupo, site = "https://dt-log-f99u.onrender.com"): Ficha {
  const ex = g.exemplos[0] ?? ({} as Linha);
  const versao = [...g.versoes].at(-1);
  const abrir = `Abra ${site}${pagina(g)}${[...g.aparelhos.keys()][0] ? ` num ${[...g.aparelhos.keys()][0]}` : ""}${versao ? ` (versão ${versao})` : ""}`;
  if (g.evento === "monitoramento") {
    switch (g.tipo) {
      case "erro_servidor":
        return g.detalhe === "route"
          ? {
              titulo: "Erro no servidor ao responder uma API",
              operacao: `Responder a API ${pagina(g)}${ex.metodo ? ` (${ex.metodo})` : ""}.`,
              impacto: "Sim: quem fez a ação recebeu erro 500 e viu o aviso de falha com \"Tentar de novo\". Nada foi salvo pela metade, mas a ação não aconteceu.",
              reproduzir: [`Repita a chamada (${ex.metodo ?? "GET"} ${pagina(g)}) no ambiente de demonstração com os mesmos dados.`, g.onde ? `Procure o identificador \`${g.onde}\` nos logs do Render: a linha completa do erro do Next.js fica logo ao lado.` : "Procure nos logs do Render a linha de erro do Next.js no mesmo horário."],
              corrigir: ["Leia o nome e a mensagem do erro e a linha do código apontada no log completo.", "Corrija, crie um teste que reproduz o caso, rode `npm test` e publique.", "Confira no painel (/admin/saude) que \"Erros do servidor\" parou de subir."],
            }
          : {
              titulo: "Erro no servidor ao montar uma página",
              operacao: `Montar a página ${pagina(g)}.`,
              impacto: "Sim: o visitante viu a tela \"Algo não saiu como esperado\" com o botão de tentar de novo, em vez da página.",
              reproduzir: [`${abrir}.`, g.onde ? `Procure o identificador \`${g.onde}\` (aparece também na tela de erro) nos logs do Render.` : "Procure a linha de erro do Next.js no mesmo horário.", "Localmente: `npm run build && npm start` e abra a mesma página."],
              corrigir: ["Corrija o componente ou o dado que lançou o erro.", "Teste a página (inclusive vazia e com dados incompletos) e publique.", "Confira no painel que o erro parou."],
            };
      case "erro_frontend":
        return {
          titulo: "Erro de JavaScript no navegador",
          operacao: `Alguma interação ou carregamento na página ${pagina(g)}${g.onde ? ` (código em ${g.onde})` : ""}.`,
          impacto: "Provável: a página abriu, mas a função que falhou (botão, filtro, sacola...) pode não ter respondido.",
          reproduzir: [`${abrir} com o Console do navegador aberto (F12).`, ex.mensagem ? `Procure a mensagem "${ex.mensagem}".` : "Repita os passos comuns da página.", "O local arquivo:linha aponta o trecho; rode `npm run dev` para ver o nome real do arquivo."],
          corrigir: ["Trate o caso que gerou o erro (valor vazio, item que sumiu, recurso que não carregou).", "Rode `npm test` e `node scripts/estabilidade/verificar-navegador.cjs`, publique e acompanhe no painel."],
        };
      case "erro_renderizacao":
        return {
          titulo: "Parte da tela quebrou",
          operacao: `Desenhar uma seção da página ${pagina(g)}.`,
          impacto: "Sim, parcial: aquela parte mostrou \"Esta parte da página não carregou\"; o resto do site seguiu funcionando.",
          reproduzir: [`${abrir}.`, ex.mensagem ? `Mensagem registrada: "${ex.mensagem}".` : "Veja a mensagem no log."],
          corrigir: ["Corrija o componente da seção (dado ausente é a causa mais comum).", "Publique e confira no painel."],
        };
      case "recurso_falhou":
        return {
          titulo: g.detalhe === "imagem" || g.detalhe === "video" ? "Foto ou vídeo sem carregar" : "Script ou estilo sem carregar",
          operacao: `Carregar ${g.onde ?? "um arquivo"} na página ${pagina(g)}.`,
          impacto:
            g.detalhe === "imagem"
              ? "Sim, visual: a foto ficou escondida (sem ícone de imagem quebrada)."
              : g.detalhe === "video"
                ? "Sim, visual: o vídeo não tocou e ficou a imagem de capa."
                : "Pode ser grande: sem o script ou o estilo, a página fica sem função ou sem visual. Se for logo depois de uma publicação, costuma ser navegador com a versão antiga.",
          reproduzir: [`Abra o arquivo direto: \`curl -I ${site}${g.onde ?? ""}\` (esperado: 200 e tipo imagem/vídeo).`, `${abrir} com a aba Rede (Network) do navegador aberta.`],
          corrigir: ["Confira se o arquivo existe em public/ com esse nome exato e se foi publicado.", "Se o nome mudou, atualize a referência no código e em scripts/observabilidade/alvos.json.", "Se for muito pesado e só falha no celular, gere uma versão menor."],
        };
      case "api_falha":
        return {
          titulo: "Chamada de API falhou no navegador",
          operacao: `Chamar ${g.onde ?? "uma API"}${ex.metodo ? ` (${ex.metodo})` : ""} a partir de ${pagina(g)}${g.detalhe ? ` — motivo: ${g.detalhe}` : ""}.`,
          impacto: "Sim: a ação não foi concluída e a tela mostrou o aviso de falha com \"Tentar de novo\".",
          reproduzir: ["Veja se há \"Erro no servidor ao responder uma API\" no mesmo horário e rota (mesma causa).", `Repita a chamada no ambiente de demonstração. Motivo "timeout" = servidor lento; "rede" = conexão do visitante; número = status devolvido.`],
          corrigir: ["Status 5xx: corrija a rota (veja o erro do servidor correspondente).", "Timeout: veja \"Lentidão\" e o atraso do servidor no painel.", "Rede: só preocupa se vier de muitos aparelhos ao mesmo tempo."],
        };
      case "autenticacao_falha":
        return {
          titulo: "Acesso recusado por uma API (401/403)",
          operacao: `Chamar ${g.onde ?? "uma API protegida"} a partir de ${pagina(g)}.`,
          impacto: "Hoje a loja não tem login: se aparecer, é tentativa de acesso a rota protegida ou sessão vencida quando o login existir.",
          reproduzir: ["Repita a chamada sem e com credencial válida."],
          corrigir: ["Se for cliente real: revise a sessão/expiração. Se for robô: os limites do proxy já seguram (veja \"Bloqueios por excesso de tentativas\")."],
        };
      case "lentidao":
        return {
          titulo: `Lentidão (${g.detalhe ?? "carregamento"})`,
          operacao: g.detalhe?.startsWith("navegacao") ? `Trocar para a página ${pagina(g)}.` : g.detalhe?.startsWith("api") ? `Chamar ${g.onde ?? "uma API"}.` : `Carregar a página ${pagina(g)} (métrica ${g.detalhe ?? "?"}).`,
          impacto: "Sim: espera maior que o razoável. Medições \"ruim\" em LCP/INP/CLS também pesam no Google.",
          reproduzir: [`${abrir} com o Chrome DevTools em rede "Fast 4G" e CPU 4× mais lenta, ou rode o PageSpeed Insights na página.`, "Se acontece só na primeira visita depois de um tempo parado: é o site acordando (plano gratuito do Render)."],
          corrigir: ["LCP: imagem principal menor e com prioridade. CLS: reservar o espaço do conteúdo. INP: menos trabalho no clique. TTFB alto: servidor dormindo ou engasgado (veja o atraso no painel).", "Se for o site acordando: plano pago do Render ou monitor externo que mantenha acordado (ver docs/OBSERVABILIDADE.md, custos)."],
        };
      case "navegacao":
        return g.detalhe === "404"
          ? { titulo: "Página não encontrada (404)", operacao: `Abrir ${pagina(g)}.`, impacto: "Sim: o visitante caiu na página \"não encontrada\". Se o endereço veio de um link do próprio site, é link quebrado.", reproduzir: [`Abra ${site}${pagina(g)}.`, "Veja de onde veio o clique (campo \"origem\" no relato, quando houver)."], corrigir: ["Corrija o link de origem ou crie um redirecionamento para a página certa."] }
          : g.detalhe === "chunk"
            ? { titulo: "Navegador com a versão antiga do site", operacao: "Trocar de página logo depois de uma publicação.", impacto: "Pequeno: a página recarrega sozinha na versão nova.", reproduzir: ["Abra o site, publique uma versão nova e troque de página sem recarregar."], corrigir: ["Normal depois de publicação. Só investigue se continuar horas depois."] }
            : { titulo: `Navegação: ${g.detalhe ?? "?"}`, operacao: `Trocar para ${pagina(g)}.`, impacto: g.detalhe === "offline" ? "A conexão do visitante caiu; o site mostrou o aviso de sem conexão. Não é falha do site." : "Veja a mensagem registrada.", reproduzir: ["Repita a navegação com a aba Rede aberta."], corrigir: ["Só investigue se acontecer com muitos aparelhos ao mesmo tempo."] };
    }
  }
  if (g.evento === "seguranca") {
    const textos: Record<string, [string, string, string]> = {
      limite_excedido: ["Limite de tentativas estourado", "Alguém passou do limite de pedidos daquele tipo de rota.", "Normalmente nenhum: costuma ser robô. Se clientes reais reclamarem de \"Muitas tentativas\", revise os números em src/lib/seguranca/politicas.ts."],
      origem_recusada: ["Pedido de outro site recusado", "Proteção contra CSRF: pedido que altera dados vindo de fora do site.", "Nenhum para clientes. Muitos = alguém tentando usar a loja a partir de outro site."],
      entrada_invalida: ["Pedido inválido recusado", "Pedido com formato, tamanho ou tipo errado.", "Nenhum, salvo se for o próprio site mandando errado (aí aparece junto de \"Chamada de API falhou\")."],
      csp_violacao: ["Bloqueio da política de segurança de conteúdo (CSP)", "O navegador bloqueou um script/estilo/arquivo fora da lista permitida.", "Pode haver: se for recurso do próprio site, algo deixou de aparecer. Se for extensão do navegador do visitante, ignore."],
      admin_bloqueado: ["Acesso à área administrativa bloqueado", "Alguém tentou abrir /admin.", "Nenhum. É varredura comum de robôs."],
      painel_acesso_negado: ["Senha errada no painel técnico", "Tentativa de abrir /admin/saude ou /api/saude/* com senha/token errado.", "Nenhum para clientes. Muitas seguidas: troque o PAINEL_TECNICO_TOKEN no Render e no GitHub."],
    };
    const [titulo, operacao, impacto] = textos[g.tipo] ?? [g.tipo, "Evento de segurança.", "Veja docs/SEGURANCA.md."];
    return { titulo, operacao: `${operacao} Rota: ${pagina(g)}.`, impacto, reproduzir: ["Ambiente de demonstração: `bash scripts/seguranca/teste-demonstracao.sh` reproduz cada recusa."], corrigir: ["Detalhes em docs/SEGURANCA.md."] };
  }
  return { titulo: `${g.evento}: ${g.tipo}`, operacao: "—", impacto: "—", reproduzir: [], corrigir: [] };
}

function recorrencia(g: Grupo): string {
  const vezes = `${g.total} vez(es) entre ${g.primeiro.replace("T", " ").slice(0, 16)} e ${g.ultimo.replace("T", " ").slice(0, 16)} (UTC), em ${g.minutos.size} minuto(s) diferente(s) e ${g.horas.size} hora(s) diferente(s)`;
  const versoes = g.versoes.size ? `; versões: ${[...g.versoes].join(", ")}` : "";
  const veredito = g.horas.size >= 2 || g.versoes.size >= 2 ? "**Sim, recorrente**" : g.total >= 3 ? "**Repetido** (concentrado num período curto)" : "Isolado até agora";
  return `${veredito} — ${vezes}${versoes}.`;
}

/** Monta o relatório em Markdown. */
export function relatorio(linhas: Linha[], opcoes: { site?: string; limite?: number } = {}): string {
  const grupos = agrupar(linhas);
  const alertas = linhas.filter((l) => l.evento === "alerta" && l.situacao);
  const inicios = linhas.filter((l) => l.evento === "servidor" && l.tipo === "inicio");
  const externas = linhas.filter((l) => l.evento === "verificacao_externa");
  const datas = linhas.map((l) => l.em).filter((x): x is string => !!x).sort();
  const porNivel = new Map<string, number>();
  for (const l of linhas) porNivel.set(l.nivel ?? "?", (porNivel.get(l.nivel ?? "?") ?? 0) + 1);

  const md: string[] = [
    "# Diagnóstico pelos logs — DT Log",
    "",
    datas.length ? `Período: ${datas[0]} a ${datas.at(-1)} (UTC) · ${linhas.length} linhas lidas · ${[...porNivel].map(([n, q]) => `${n}: ${q}`).join(" · ")}` : "Nenhuma linha reconhecida.",
    "",
    "## Alertas no período",
    "",
    ...(alertas.length ? alertas.map((a) => `- ${a.em} — ${a.situacao === "ativo" ? "COMEÇOU" : "RESOLVIDO"}: **${a.titulo ?? a.tipo}** (\`${a.tipo}\`)${a.detalhe ? ` — ${a.detalhe}` : ""}${a.duracaoMin !== undefined ? ` — durou ${a.duracaoMin} min` : ""}`) : ["Nenhum alerta registrado."]),
    "",
    "## Reinícios do servidor",
    "",
    inicios.length ? `${inicios.length} início(s): ${inicios.map((i) => `${i.em} (versão ${i.versaoServidor})`).join("; ")}. Reinício fora de uma publicação costuma ser queda por memória — veja o alerta \"memoria-alta\".` : "Nenhum início registrado no período.",
    "",
    externas.length ? `Verificações externas recebidas: ${externas.length} (${externas.filter((e) => Array.isArray(e.alertas) && e.alertas.length === 0 && e.ok !== false).length} sem alerta).` : "",
    "",
    "## Problemas, do mais grave ao menos",
    "",
  ];
  const lista = grupos.slice(0, opcoes.limite ?? 25);
  if (!lista.length) md.push("Nenhum problema registrado.");
  lista.forEach((g, i) => {
    const f = ficha(g, opcoes.site);
    const ex = g.exemplos[0];
    md.push(
      `### ${i + 1}. ${f.titulo} — ${pagina(g)} (${g.nivel})`,
      "",
      `- **Onde ocorreu:** ${g.evento === "monitoramento" && g.tipo !== "erro_servidor" ? "no navegador do visitante" : "no servidor"}, página/rota \`${pagina(g)}\`${g.onde ? `, local técnico \`${g.onde}\`` : ""}${ex?.nome ? `, erro \`${ex.nome}\`` : ""}${g.mensagens.size ? ` — ${[...g.mensagens].map((m) => `"${m}"`).join("; ")}` : ""}.`,
      `- **Operação afetada:** ${f.operacao}`,
      `- **É recorrente?** ${recorrencia(g)}`,
      `- **Impacto para o usuário:** ${f.impacto}${g.aparelhos.size ? ` Aparelhos: ${[...g.aparelhos].map(([a, n]) => `${a} ${n}`).join(", ")}.` : ""}`,
      `- **Como reproduzir:**`,
      ...f.reproduzir.map((r) => `  1. ${r}`),
      `- **Como corrigir:**`,
      ...f.corrigir.map((c) => `  1. ${c}`),
      "",
    );
  });
  if (grupos.length > lista.length) md.push(`(+ ${grupos.length - lista.length} problema(s) menos frequentes não listados)`, "");
  return md.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n") + "\n";
}
