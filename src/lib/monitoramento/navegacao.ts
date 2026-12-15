/**
 * Marca o início de cada troca de página (src/instrumentation-client.ts → onRouterTransitionStart) para
 * medir quanto ela levou quando a página nova aparece (src/components/estabilidade/Monitoramento.tsx) e
 * para mostrar o indicador de carregamento (src/components/estabilidade/IndicadorDeNavegacao.tsx).
 */

let inicio: { caminho: string; em: number } | null = null;
/** Última troca de página dentro do site (de onde → para onde), para saber a origem de um link quebrado. */
let ultima: { de: string; para: string } | null = null;
const ouvintes = new Set<() => void>();

function avisar() {
  for (const ouvinte of ouvintes) {
    try {
      ouvinte();
    } catch {
      /* um ouvinte com problema não pode travar a navegação */
    }
  }
}

export function marcarInicioDaNavegacao(url: string, agora = performance.now()): void {
  try {
    const caminho = new URL(url, window.location.href).pathname;
    ultima = { de: window.location.pathname, para: caminho };
    // Mesmo endereço (âncora, filtro na própria página): a tela não troca, então não há o que medir.
    inicio = caminho === window.location.pathname ? null : { caminho, em: agora };
  } catch {
    inicio = null;
  }
  avisar();
}

/** Tempo (ms) da navegação que terminou em `caminho`, ou `null` se não era uma navegação medida. */
export function concluirNavegacao(caminho: string, agora = performance.now()): number | null {
  if (!inicio || inicio.caminho !== caminho) return null;
  const ms = agora - inicio.em;
  inicio = null;
  avisar();
  return ms;
}

/** Página de onde se chegou a `caminho` por um link do próprio site, ou `null`. */
export function origemDaNavegacao(caminho: string): string | null {
  return ultima && ultima.para === caminho && ultima.de !== caminho ? ultima.de : null;
}

/** Caminho da troca de página em andamento, ou `null`. */
export function navegacaoEmAndamento(): string | null {
  return inicio?.caminho ?? null;
}

export function assinarNavegacao(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}
