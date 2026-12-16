import { INFO, type InfoId } from "@/data/empresa";
import { cn } from "@/lib/cn";

/**
 * Marcador de informação que a DT Log ainda precisa fornecer. Fica visível de propósito (borda tracejada
 * vermelha) para ninguém confundir um campo vazio com uma condição definida.
 */
export function Pendente({ rotulo, className }: { rotulo: string; className?: string }) {
  return (
    <span
      data-pendente=""
      className={cn(
        "inline rounded-[6px] border border-dashed border-signal/70 bg-signal/[0.06] px-1.5 py-0.5 text-[0.92em] font-[560] text-signal-deep [box-decoration-break:clone] [-webkit-box-decoration-break:clone]",
        className,
      )}
    >
      A preencher: {rotulo}
    </span>
  );
}

/**
 * Mostra a informação cadastrada em `src/data/empresa.ts` ou, se ela ainda não existe, o marcador.
 * `rotulo` encurta o texto do marcador em espaços pequenos (produto, sacola).
 */
export function Campo({ id, rotulo, className }: { id: InfoId; rotulo?: string; className?: string }) {
  const c = INFO[id];
  return c.valor ? <span className={className}>{c.valor}</span> : <Pendente rotulo={rotulo ?? c.rotulo} className={className} />;
}

/** true quando a informação já foi preenchida. */
export const temInfo = (id: InfoId) => INFO[id].valor != null;
