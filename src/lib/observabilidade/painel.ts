import type { ResumoSaude } from "./saude.ts";

/**
 * HTML do painel técnico (/admin/saude). Página própria, sem cabeçalho, sacola ou qualquer parte da loja,
 * sem JavaScript (atualiza sozinha a cada 60 s) e sem nada de cliente: só contadores e locais técnicos.
 * Todo texto passa por `esc`.
 */

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function quando(iso: string | number): string {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function duracao(segundos: number): string {
  const d = Math.floor(segundos / 86400);
  const h = Math.floor((segundos % 86400) / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
}

export function htmlDoPainel(r: ResumoSaude): string {
  const criticos = r.alertas.filter((a) => a.severidade === "critico").length;
  const estado = r.alertas.length === 0 ? ["ok", "Tudo normal"] : criticos ? ["critico", `${criticos} alerta(s) crítico(s)`] : ["atencao", `${r.alertas.length} alerta(s) de atenção`];
  const disp = r.disponibilidade24h ? `${r.disponibilidade24h.ok} de ${r.disponibilidade24h.total} verificações externas OK nas últimas 24 h` : "Sem verificação externa desde o último início (a rotina do GitHub está marcada para cada 15 min, mas o GitHub atrasa ou pula execuções agendadas)";
  const ultima = r.verificacoes.at(-1);

  const alertas = r.alertas.length
    ? r.alertas.map((a) => `<li class="${esc(a.severidade)}"><strong>${esc(a.titulo)}</strong><span>${esc(a.detalhe)}</span><code>${esc(a.id)}</code></li>`).join("")
    : `<li class="ok"><strong>Nenhum alerta ativo.</strong><span>Limites e o que fazer em cada alerta: docs/OBSERVABILIDADE.md.</span></li>`;

  const grupos = r.grupos
    .map((g) => `<tr><th scope="row">${esc(g.nome)}</th>${g.valores.map((v) => `<td class="${v ? "tem" : ""}">${v}</td>`).join("")}</tr>`)
    .join("");

  const probs = r.problemas.length
    ? r.problemas
        .map(
          (p) =>
            `<tr><td><code>${esc(p.tipo)}${p.detalhe ? `:${esc(p.detalhe)}` : ""}</code></td><td>${esc(p.rota ?? "—")}</td><td class="quebra">${esc(p.onde ?? "—")}</td><td>${p.total}</td><td>${esc(quando(p.primeiro))}</td><td>${esc(quando(p.ultimo))}</td><td>${esc(p.versoes.join(", ") || "—")}</td><td>${esc(Object.entries(p.aparelhos).map(([k, v]) => `${k} ${v}`).join(", ") || "—")}</td></tr>`,
        )
        .join("")
    : `<tr><td colspan="8">Nenhum problema registrado nas últimas 24 horas.</td></tr>`;

  const paginas = ultima
    ? ultima.paginas.map((p) => `<tr><td>${esc(p.caminho)}</td><td class="${p.status === 200 ? "" : "tem"}">${p.status || "sem resposta"}</td><td>${p.ms} ms</td></tr>`).join("") +
      ultima.midias.map((m) => `<tr><td>${esc(m.caminho)}</td><td class="${m.status === 200 ? "" : "tem"}">${m.status || "sem resposta"}</td><td>mídia</td></tr>`).join("")
    : `<tr><td colspan="3">Ainda sem verificação externa.</td></tr>`;

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta http-equiv="refresh" content="60">
<title>Painel técnico · DT Log</title>
<style>
  :root { --ink:#0b0b0c; --graphite:#3a3a38; --steel:#8a8a87; --fog:#e6e6e4; --mist:#f0f0f0; --signal:#e3141b; }
  * { box-sizing: border-box; }
  body { margin:0; font: 14px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); background:#fff; }
  header { display:flex; flex-wrap:wrap; gap:8px 24px; align-items:baseline; justify-content:space-between; padding:20px 24px; background:var(--ink); color:#fff; }
  header h1 { margin:0; font-size:18px; letter-spacing:-0.01em; }
  header p { margin:0; color:#c9c9c7; font-size:12px; }
  main { padding:24px; max-width:1200px; margin:0 auto; display:grid; gap:28px; }
  h2 { font-size:13px; letter-spacing:0.12em; text-transform:uppercase; color:var(--steel); margin:0 0 10px; }
  .estado { display:flex; align-items:center; gap:12px; font-size:20px; font-weight:600; }
  .estado::before { content:""; width:12px; height:12px; border-radius:99px; background:#1f9d55; }
  .estado.atencao::before { background:#d08700; } .estado.critico::before { background:var(--signal); }
  .cartoes { display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:12px; }
  .cartao { background:var(--mist); border-radius:14px; padding:14px 16px; }
  .cartao b { display:block; font-size:18px; } .cartao span { color:var(--graphite); font-size:12px; }
  ul.alertas { list-style:none; margin:0; padding:0; display:grid; gap:8px; }
  ul.alertas li { display:grid; gap:2px; padding:12px 14px; border-radius:12px; border-left:4px solid #1f9d55; background:var(--mist); }
  ul.alertas li.critico { border-color:var(--signal); } ul.alertas li.atencao { border-color:#d08700; }
  ul.alertas code { color:var(--steel); font-size:11px; }
  .nota { color:var(--steel); font-size:13px; margin:0 0 10px; }
  .tabela { overflow-x:auto; border:1px solid var(--fog); border-radius:14px; }
  table { border-collapse:collapse; width:100%; min-width:560px; }
  th, td { text-align:left; padding:8px 12px; border-top:1px solid var(--fog); vertical-align:top; }
  thead th { background:var(--mist); border-top:0; font-weight:600; font-size:12px; }
  td.tem { color:var(--signal); font-weight:600; }
  td.quebra { word-break:break-all; max-width:280px; }
  footer { color:var(--steel); font-size:12px; padding:0 24px 32px; max-width:1200px; margin:0 auto; }
</style>
</head>
<body>
<header>
  <h1>DT Log · Painel técnico</h1>
  <p>Acesso restrito · sem dados de clientes · atualiza a cada 60 s · ${esc(quando(r.agora))} (Brasília)</p>
</header>
<main>
  <section>
    <p class="estado ${esc(estado[0])}">${esc(estado[1])}</p>
    <div class="cartoes">
      <div class="cartao"><b>${esc(r.versao)}</b><span>versão publicada (commit)</span></div>
      <div class="cartao"><b>${esc(duracao(r.processo.emSegundos))}</b><span>no ar desde ${esc(quando(r.processo.inicio))}</span></div>
      <div class="cartao"><b>${r.processo.memoriaMb} MB</b><span>memória em uso (plano: 512 MB)</span></div>
      <div class="cartao"><b>${r.processo.atrasoP99Ms === null ? "—" : `${r.processo.atrasoP99Ms} ms`}</b><span>atraso do servidor (p99, último minuto)</span></div>
      <div class="cartao"><b>${r.disponibilidade24h ? `${Math.round((r.disponibilidade24h.ok / r.disponibilidade24h.total) * 100)}%` : "—"}</b><span>${esc(disp)}</span></div>
    </div>
  </section>
  <section>
    <h2>Alertas ativos</h2>
    <ul class="alertas">${alertas}</ul>
  </section>
  <section>
    <h2>Indicadores</h2>
    <div class="tabela"><table>
      <thead><tr><th>Indicador</th>${r.janelas.map((j) => `<th>${esc(j)}</th>`).join("")}</tr></thead>
      <tbody>${grupos}</tbody>
    </table></div>
  </section>
  <section>
    <h2>Problemas mais frequentes (24 h)</h2>
    <div class="tabela"><table>
      <thead><tr><th>Tipo</th><th>Página</th><th>Onde</th><th>Vezes</th><th>Primeira</th><th>Última</th><th>Versões</th><th>Aparelhos</th></tr></thead>
      <tbody>${probs}</tbody>
    </table></div>
  </section>
  <section>
    <h2>Última verificação externa${ultima ? ` · ${esc(quando(ultima.em))}` : ""}</h2>
    ${ultima?.primeiraRespostaMs !== undefined ? `<p class="nota">Primeira resposta da rodada: ${ultima.primeiraRespostaMs} ms${ultima.primeiraRespostaMs > 10_000 ? " — o site estava dormindo (plano gratuito do Render) e quem chegou primeiro esperou isso" : ""}.</p>` : ""}
    <div class="tabela"><table>
      <thead><tr><th>Endereço</th><th>Status</th><th>Tempo</th></tr></thead>
      <tbody>${paginas}</tbody>
    </table></div>
  </section>
</main>
<footer>
  Os números contam desde o último início do servidor (cada publicação reinicia a contagem). Histórico completo: logs do Render
  (filtre por <code>"evento":</code>) e os alertas abertos como Issue no GitHub. Procedimentos: docs/OBSERVABILIDADE.md.
</footer>
</body>
</html>`;
}
