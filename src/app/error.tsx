"use client";

import { AvisoDeFalha } from "@/components/estabilidade/AvisoDeFalha";
import { digestDe, useRelatarErroDeTela } from "@/components/estabilidade/RelatoDeFalha";
import { ehFalhaDeCarregamento } from "@/lib/monitoramento/cliente";

/**
 * Erro inesperado ao montar uma página: no lugar de uma tela em branco, o aviso no visual da DT com
 * "Tentar novamente" (busca a página de novo) e "Voltar ao início". Cabeçalho, rodapé e sacola
 * continuam na tela. Logo depois de uma publicação nova, a falha costuma ser de um pedaço do site que
 * mudou de nome: aí a saída certa é recarregar a página.
 */
export default function ErroDePagina({ error, retry }: { error: unknown; retry: () => void }) {
  useRelatarErroDeTela(error, "pagina");
  if (ehFalhaDeCarregamento(error)) {
    return (
      <AvisoDeFalha
        variante="pagina"
        rotulo="Site atualizado"
        titulo={
          <>
            Nova versão <span className="destaque">no ar.</span>
          </>
        }
        mensagem="O site foi atualizado enquanto você navegava. Recarregue a página para continuar."
        textoTentar="Recarregar a página"
        onTentar={() => window.location.reload()}
      />
    );
  }
  return (
    <AvisoDeFalha
      variante="pagina"
      rotulo="Erro inesperado"
      mensagem="Não conseguimos mostrar esta página agora. Tente de novo; se continuar, volte em alguns minutos."
      onTentar={retry}
      codigo={digestDe(error)}
    />
  );
}
