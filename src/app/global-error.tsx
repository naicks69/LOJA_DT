"use client";

import "./globals.css";
import { Logo } from "@/components/brand/Logo";
import { digestDe, useRelatarErroDeTela } from "@/components/estabilidade/RelatoDeFalha";

/**
 * Último recurso: o próprio esqueleto do site (layout, cabeçalho) falhou. Esta tela substitui tudo,
 * por isso tem o próprio <html> e não depende de nada que possa ter quebrado — só o logo oficial, o
 * texto e dois botões. Nunca fica em branco.
 */
export default function ErroGeral({ error, retry }: { error: unknown; retry: () => void }) {
  useRelatarErroDeTela(error, "layout");
  const codigo = digestDe(error);
  return (
    <html lang="pt-BR">
      <body className="bg-paper text-ink">
        <title>Algo saiu de foco · DT Log</title>
        <main className="mx-auto flex min-h-svh max-w-3xl flex-col items-start justify-center gap-6 px-6 py-16">
          <a href="/" aria-label="DT Log — início">
            <Logo className="h-9 w-auto" decorative />
          </a>
          <p className="label mt-6 flex items-center gap-2 text-steel">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-signal" />
            Erro inesperado
          </p>
          <h1 className="text-[clamp(2.6rem,9vw,5.5rem)] font-[700] leading-[0.9] tracking-[-0.05em]">
            Algo saiu de <span className="destaque">foco.</span>
          </h1>
          <p className="max-w-[46ch] text-[16px] leading-relaxed text-graphite">
            O site teve um problema para abrir. Tente de novo; se continuar, volte em alguns minutos.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={retry} className="h-12 rounded-full bg-ink px-6 text-[14px] font-[560] text-paper hover:bg-signal">
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-12 rounded-full border border-ink/80 px-6 text-[14px] font-[560] hover:bg-ink hover:text-paper"
            >
              Recarregar a página
            </button>
          </div>
          {codigo && <p className="text-[12px] text-steel">Código para o atendimento: {codigo}</p>}
        </main>
      </body>
    </html>
  );
}
