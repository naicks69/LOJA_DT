import type { FrameDetails } from "@/types/catalog";

type M = FrameDetails["medidas"];

/**
 * Esquema técnico de medidas (referência Oakley). O desenho é um diagrama
 * neutro — não representa o formato do modelo. Os números vêm do cadastro;
 * sem dado, aparece "—".
 */
export function FrameMeasures({ measures, explicacao = false }: { measures?: M; /** Só o diagrama e o nome de cada medida (página Materiais). */ explicacao?: boolean }) {
  const v = (n?: number) => (n != null ? `${n}` : "—");
  const items = [
    { k: "A", label: "Largura da lente", value: v(measures?.lente) },
    { k: "B", label: "Ponte", value: v(measures?.ponte) },
    { k: "C", label: "Haste", value: v(measures?.haste) },
    { k: "D", label: "Altura da lente", value: v(measures?.altura) },
  ];
  const any = items.some((i) => i.value !== "—");

  return (
    <div>
      <svg viewBox="0 0 360 170" className="w-full max-w-[420px] text-ink" role="img" aria-label="Diagrama das medidas da armação: largura da lente, ponte, haste e altura da lente">
        <g fill="none" stroke="currentColor" strokeWidth="1.4">
          <rect x="24" y="40" width="130" height="78" rx="30" />
          <rect x="206" y="40" width="130" height="78" rx="30" />
          <path d="M154 66c10-10 42-10 52 0" />
        </g>
        <g stroke="var(--color-signal)" strokeWidth="1" fill="var(--color-signal)" fontSize="11" fontFamily="inherit">
          {/* A — lente */}
          <line x1="24" y1="22" x2="154" y2="22" />
          <line x1="24" y1="17" x2="24" y2="27" />
          <line x1="154" y1="17" x2="154" y2="27" />
          <text x="89" y="15" textAnchor="middle" stroke="none">A</text>
          {/* B — ponte */}
          <line x1="154" y1="140" x2="206" y2="140" />
          <line x1="154" y1="135" x2="154" y2="145" />
          <line x1="206" y1="135" x2="206" y2="145" />
          <text x="180" y="158" textAnchor="middle" stroke="none">B</text>
          {/* D — altura */}
          <line x1="350" y1="40" x2="350" y2="118" />
          <line x1="345" y1="40" x2="355" y2="40" />
          <line x1="345" y1="118" x2="355" y2="118" />
          <text x="350" y="134" textAnchor="middle" stroke="none">D</text>
        </g>
        <g>
          <path d="M24 152h110" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <path d="M134 152c8 0 12 4 14 10" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <text x="10" y="156" fontSize="11" fill="var(--color-signal)">C</text>
        </g>
      </svg>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {items.map((i) =>
          explicacao ? (
            // Página Materiais: só o nome de cada medida (sem valores).
            <div key={i.k} className="flex items-baseline gap-2">
              <dt className="text-[13px] font-[600] text-signal">{i.k}</dt>
              <dd className="text-[14px] text-ink">{i.label}</dd>
            </div>
          ) : (
            <div key={i.k}>
              <dt className="text-[12px] text-steel">
                <span className="font-[600] text-signal">{i.k}</span> · {i.label}
              </dt>
              <dd className="tabular mt-1 text-[18px] font-[600] text-ink">
                {i.value}
                {i.value !== "—" && <span className="ml-1 text-[12px] font-[400] text-steel">mm</span>}
              </dd>
            </div>
          ),
        )}
      </dl>
      {!any && !explicacao && <p className="mt-4 text-[12px] text-steel">As medidas aparecem aqui quando forem informadas no cadastro do produto.</p>}
    </div>
  );
}
