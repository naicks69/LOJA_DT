import { cn } from "@/lib/cn";

/**
 * Assinatura DT Eyewear — derivada do wordmark DT LOG:
 * letras geométricas pesadas e o "sorriso" em pincel, aqui em vermelho.
 */
export function Smile({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 18" className={className} aria-hidden="true" focusable="false">
      <path
        d="M1.5 6.2C22 14.6 60 17.4 118.5 1.6c.6-.2 1 .6.4.9C84 17.8 33 20.6 1 8.4c-.9-.4-.4-2.6.5-2.2Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function Logo({
  className,
  tone = "ink",
  compact = false,
}: {
  className?: string;
  tone?: "ink" | "paper";
  compact?: boolean;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex select-none items-baseline gap-[0.42em] leading-none",
        tone === "paper" ? "text-paper" : "text-ink",
        className,
      )}
    >
      <span className="stretch-wide text-[1.55em] font-[860] tracking-[-0.045em]">DT</span>
      {!compact && <span className="stretch-wide text-[0.62em] font-[620] tracking-[0.34em]">EYEWEAR</span>}
      <Smile
        className={cn(
          "absolute text-signal",
          compact ? "-bottom-[0.42em] left-[0.25em] w-[1.6em]" : "-bottom-[0.5em] right-[0.1em] w-[4.3em]",
        )}
      />
      <span className="sr-only">DT Eyewear</span>
    </span>
  );
}
