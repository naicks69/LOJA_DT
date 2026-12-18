import type { Instrumentation } from "next";

/**
 * Ao subir o servidor (só no Node): linha "evento":"servidor" de início e amostragem de minuto em minuto
 * (memória, engasgos, alertas) — src/lib/observabilidade/processo.ts. Ver docs/OBSERVABILIDADE.md.
 * Com banco (DATABASE_URL), cria em segundo plano as tabelas da conta que faltarem (src/lib/conta/tabelas.ts).
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { iniciarAmostragem } = await import("./lib/observabilidade/processo.ts");
    iniciarAmostragem();
  } catch {
    /* sem amostragem o site continua no ar */
  }
  if (process.env.DATABASE_URL?.trim()) {
    import("./lib/conta/tabelas.ts")
      .then(({ prepararTabelas }) => prepararTabelas())
      .catch(() => {
        /* sem as tabelas, só a conta de teste fica fora; o site continua no ar */
      });
  }
}

/**
 * Erros do servidor (página que falhou ao montar, rota /api que lançou erro) viram um relato no mesmo
 * registro do monitoramento ("evento":"monitoramento", tipo "erro_servidor"), com o `digest` que o
 * visitante vê na tela de erro — assim dá para ligar a tela à linha do registro. Só o caminho entra
 * (sem consulta); cabeçalhos, cookies e corpo da requisição nunca são registrados.
 */
export const onRequestError: Instrumentation.onRequestError = async (erro, request, context) => {
  try {
    const [{ conferirEvento }, { registrarFalha }] = await Promise.all([import("./lib/monitoramento/eventos.ts"), import("./lib/monitoramento/registro.ts")]);
    const e = erro instanceof Error ? erro : null;
    const digest = typeof erro === "object" && erro !== null && "digest" in erro ? String((erro as { digest: unknown }).digest) : undefined;
    const evento = conferirEvento({
      tipo: "erro_servidor",
      rota: request.path,
      detalhe: context.routeType,
      nome: e?.name,
      mensagem: e?.message,
      metodo: request.method,
      digest,
      versao: process.env.NEXT_PUBLIC_VERSAO,
    });
    if (evento) registrarFalha(evento);
  } catch {
    /* o registro nunca pode piorar o erro original */
  }
};
