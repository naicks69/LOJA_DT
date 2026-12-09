import { cn } from "@/lib/cn";
import { DTLOG_LETTERS, DTLOG_SMILE, DTLOG_SMILE_VIEWBOX, DTLOG_VIEWBOX } from "./dtlog-paths";

/** O "sorriso" em pincel do logo DT LOG (cor via `currentColor`). */
export function Smile({ className }: { className?: string }) {
  return (
    <svg viewBox={DTLOG_SMILE_VIEWBOX} className={className} aria-hidden="true" focusable="false">
      <path d={DTLOG_SMILE} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

/**
 * Logo DT LOG: letras em preto (ou branco) e o sorriso no vermelho da loja.
 * `decorative` quando o link em volta já tem nome acessível.
 */
export function Logo({
  className,
  tone = "ink",
  decorative = false,
}: {
  className?: string;
  tone?: "ink" | "paper";
  decorative?: boolean;
}) {
  return (
    <svg
      viewBox={DTLOG_VIEWBOX}
      className={cn("block h-[2.35em] w-auto", tone === "paper" ? "text-paper" : "text-ink", className)}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "DT Log"}
      aria-hidden={decorative || undefined}
      focusable="false"
    >
      <path d={DTLOG_LETTERS} fill="currentColor" fillRule="evenodd" />
      <path d={DTLOG_SMILE} fill="var(--color-signal)" fillRule="evenodd" />
    </svg>
  );
}
