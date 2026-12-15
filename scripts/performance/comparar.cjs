/**
 * Compara duas medições de scripts/performance/medir.cjs (antes e depois) e imprime tabelas em
 * Markdown para o relatório (docs/PERFORMANCE.md).
 * Uso: node scripts/performance/comparar.cjs antes.json depois.json [antes-3g.json depois-3g.json]
 */
const fs = require("node:fs");

const arquivos = process.argv.slice(2);
if (arquivos.length < 2 || arquivos.length % 2) {
  console.error("Uso: node scripts/performance/comparar.cjs antes.json depois.json [antes2.json depois2.json]");
  process.exit(2);
}

const ler = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const kb = (b) => (b == null ? "—" : b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.round(b / 1024)} KB`);
const ms = (v) => (v == null ? "—" : v >= 1000 ? `${(v / 1000).toFixed(2).replace(".", ",")} s` : `${Math.round(v)} ms`);
const cls = (v) => (v == null ? "—" : v.toFixed(3).replace(".", ","));
const variacao = (a, d) => {
  if (a == null || d == null || !a) return "";
  const p = Math.round(((d - a) / a) * 100);
  return p === 0 ? " (=)" : ` (${p > 0 ? "+" : "−"}${Math.abs(p)}%)`;
};
// Classificação do Google para os Core Web Vitals
const nota = (m, v) => {
  if (v == null) return "";
  const [bom, ruim] = { lcp: [2500, 4000], cls: [0.1, 0.25], inp: [200, 500] }[m];
  return v <= bom ? " ✓" : v <= ruim ? " ~" : " ✗";
};

const NOMES = { desktop: "Computador", tablet: "Tablet", celular: "Celular intermediário", "celular-3g": "Celular em 3G" };

for (let i = 0; i < arquivos.length; i += 2) {
  const antes = ler(arquivos[i]);
  const depois = ler(arquivos[i + 1]);
  console.log(`\n| Perfil | Página | LCP antes → depois | CLS antes → depois | INP antes → depois | TBT antes → depois | Baixado em 15 s antes → depois |`);
  console.log("|---|---|---|---|---|---|---|");
  for (const a of antes.resumo) {
    const d = depois.resumo.find((x) => x.perfil === a.perfil && x.rota === a.rota);
    if (!d) continue;
    console.log(
      `| ${NOMES[a.perfil] || a.perfil} | ${a.rota} | ${ms(a.lcp)}${nota("lcp", a.lcp)} → **${ms(d.lcp)}**${nota("lcp", d.lcp)}${variacao(a.lcp, d.lcp)} | ` +
        `${cls(a.cls)}${nota("cls", a.cls)} → **${cls(d.cls)}**${nota("cls", d.cls)} | ${ms(a.inp)}${nota("inp", a.inp)} → **${ms(d.inp)}**${nota("inp", d.inp)} | ` +
        `${ms(a.tbt)} → **${ms(d.tbt)}** | ${kb(a.bytes15s)} → **${kb(d.bytes15s)}**${variacao(a.bytes15s, d.bytes15s)} |`,
    );
  }
  console.log(`\nBytes por tipo nos primeiros 15 s (mediana):`);
  console.log("| Perfil | Página | JavaScript | Imagens | Vídeo | Total |");
  console.log("|---|---|---|---|---|---|");
  for (const a of antes.resumo) {
    const d = depois.resumo.find((x) => x.perfil === a.perfil && x.rota === a.rota);
    if (!d) continue;
    const t = (r, k) => r.porTipo15s?.[k] ?? 0;
    console.log(
      `| ${NOMES[a.perfil] || a.perfil} | ${a.rota} | ${kb(t(a, "js"))} → ${kb(t(d, "js"))} | ${kb(t(a, "imagem"))} → ${kb(t(d, "imagem"))} | ` +
        `${kb(t(a, "video"))} → ${kb(t(d, "video"))} | ${kb(a.bytes15s)} → ${kb(d.bytes15s)} |`,
    );
  }
  const jsA = antes.resumo.find((r) => r.js);
  const jsD = depois.resumo.find((r) => r.js && r.perfil === jsA?.perfil && r.rota === jsA?.rota);
  if (jsA && jsD) {
    console.log(
      `\nJavaScript executado na abertura de ${jsA.rota} (${NOMES[jsA.perfil] || jsA.perfil}): ${jsA.js.totalKb} KB → ${jsD.js.totalKb} KB; ` +
        `não usado: ${jsA.js.naoUsadoKb} KB (${jsA.js.naoUsadoPct}%) → ${jsD.js.naoUsadoKb} KB (${jsD.js.naoUsadoPct}%).`,
    );
  }
}
