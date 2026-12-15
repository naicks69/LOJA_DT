import { localDoErro, descreverErro, ehFalhaDeCarregamento, relatar } from "./lib/monitoramento/cliente.ts";
import { marcarInicioDaNavegacao } from "./lib/monitoramento/navegacao.ts";

/**
 * Roda no navegador antes do site ficar interativo (convenção do Next.js). Aqui ficam os "ouvidos"
 * globais do monitoramento — tudo passa pela limpeza de src/lib/monitoramento antes de sair:
 *
 * - erro de JavaScript não tratado e promessa rejeitada sem tratamento;
 * - imagem, vídeo, script ou estilo que não carregou. A imagem que falhou também é escondida
 *   (data-dt-falhou, ver globals.css): fica o fundo cinza do cartão, sem o ícone de imagem quebrada.
 *
 * Erros vindos de outros endereços (extensões do navegador, por exemplo) e o genérico "Script error."
 * não são relatados: não dizem nada sobre o site e só fariam barulho.
 */

const RUIDO = /ResizeObserver loop|^Script error\.?$/i;

function tipoDoRecurso(el: Element): string | null {
  const tag = el.tagName;
  if (tag === "IMG") return "imagem";
  if (tag === "VIDEO" || tag === "SOURCE" || tag === "AUDIO") return "video";
  if (tag === "SCRIPT") return "script";
  if (tag === "LINK") return "estilo";
  return null;
}

function enderecoDo(el: Element): string | undefined {
  const a = el as HTMLImageElement & HTMLLinkElement & HTMLMediaElement;
  return a.currentSrc || a.src || a.href || undefined;
}

function marcarImagemQuebrada(img: HTMLImageElement) {
  img.setAttribute("data-dt-falhou", "");
}

/**
 * Navegadores antigos sem IntersectionObserver/ResizeObserver (iPhone com iOS 12.1 ou anterior, por
 * exemplo). As animações de entrada e os vídeos dependem deles; sem eles, a página inteira caía na tela
 * de erro. Este substituto mínimo trata tudo como visível — sem animação de rolagem, mas com conteúdo.
 */
function substituirObservadoresAusentes() {
  const w = window as unknown as Record<string, unknown>;
  if (typeof w.IntersectionObserver !== "function") {
    class ObservadorDeVisibilidade {
      readonly root = null;
      readonly rootMargin = "0px";
      readonly thresholds = [0];
      private ativo = true;
      constructor(private readonly avisar: IntersectionObserverCallback) {}
      observe(alvo: Element) {
        window.setTimeout(() => {
          if (!this.ativo) return;
          const caixa = alvo.getBoundingClientRect();
          const entrada = { target: alvo, isIntersecting: true, intersectionRatio: 1, boundingClientRect: caixa, intersectionRect: caixa, rootBounds: null, time: performance.now() };
          this.avisar([entrada as IntersectionObserverEntry], this as unknown as IntersectionObserver);
        }, 0);
      }
      unobserve() {}
      disconnect() {
        this.ativo = false;
      }
      takeRecords() {
        return [];
      }
    }
    w.IntersectionObserver = ObservadorDeVisibilidade;
  }
  if (typeof w.ResizeObserver !== "function") {
    class ObservadorDeTamanho {
      private ativo = true;
      constructor(private readonly avisar: ResizeObserverCallback) {}
      observe(alvo: Element) {
        window.setTimeout(() => {
          if (!this.ativo) return;
          const caixa = alvo.getBoundingClientRect();
          const tamanho = [{ inlineSize: caixa.width, blockSize: caixa.height }];
          const entrada = { target: alvo, contentRect: caixa, borderBoxSize: tamanho, contentBoxSize: tamanho, devicePixelContentBoxSize: tamanho };
          this.avisar([entrada as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
        }, 0);
      }
      unobserve() {}
      disconnect() {
        this.ativo = false;
      }
    }
    w.ResizeObserver = ObservadorDeTamanho;
  }
}

try {
  substituirObservadoresAusentes();
} catch {
  /* idem: nunca impedir o site de abrir */
}

try {
  window.addEventListener(
    "error",
    (ev) => {
      const alvo = ev.target;
      if (alvo instanceof Element) {
        const tipo = tipoDoRecurso(alvo);
        if (!tipo) return;
        if (alvo instanceof HTMLImageElement) marcarImagemQuebrada(alvo);
        relatar({ tipo: "recurso_falhou", detalhe: tipo, alvo: localDoErro(enderecoDo(alvo), undefined, undefined, location.origin) });
        return;
      }
      const e = ev as ErrorEvent;
      const local = localDoErro(e.filename, e.lineno, e.colno, location.origin);
      const { nome, mensagem } = descreverErro(e.error ?? e.message);
      if (local === "externo" || RUIDO.test(mensagem ?? e.message ?? "")) return;
      const chunk = ehFalhaDeCarregamento(e.error ?? e.message);
      relatar({ tipo: chunk ? "navegacao" : "erro_frontend", detalhe: chunk ? "chunk" : "janela", nome, mensagem, local });
    },
    true,
  );

  window.addEventListener("unhandledrejection", (ev) => {
    const motivo = ev.reason;
    const { nome, mensagem } = descreverErro(motivo);
    if (RUIDO.test(mensagem ?? "")) return;
    const chunk = ehFalhaDeCarregamento(motivo);
    const stack = motivo instanceof Error ? motivo.stack ?? "" : "";
    const quadro = /(https?:\/\/[^\s)]+):(\d+):(\d+)/.exec(stack);
    relatar({
      tipo: chunk ? "navegacao" : "erro_frontend",
      detalhe: chunk ? "chunk" : "promessa",
      nome,
      mensagem,
      local: quadro ? localDoErro(quadro[1], Number(quadro[2]), Number(quadro[3]), location.origin) : undefined,
    });
  });

  // Imagens que falharam antes destes ouvidos existirem (logo no começo do carregamento).
  const conferirImagens = () => {
    for (const img of Array.from(document.images)) {
      if (img.complete && img.naturalWidth === 0 && img.getAttribute("src") && !img.hasAttribute("data-dt-falhou")) {
        marcarImagemQuebrada(img);
        relatar({ tipo: "recurso_falhou", detalhe: "imagem", alvo: localDoErro(img.currentSrc || img.src, undefined, undefined, location.origin) });
      }
    }
  };
  if (document.readyState === "complete") conferirImagens();
  else window.addEventListener("load", conferirImagens, { once: true });
} catch {
  /* monitorar nunca pode impedir o site de abrir */
}

/** Início de cada troca de página, para medir as lentas (src/components/estabilidade/Monitoramento.tsx). */
export function onRouterTransitionStart(url: string) {
  try {
    marcarInicioDaNavegacao(url);
  } catch {
    /* idem */
  }
}
