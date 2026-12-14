"use client";

import { cn } from "@/lib/cn";

/** Chave liga/desliga acessível (role="switch"), com área de toque de 44 px. */
export function Switch({
  checked,
  onChange,
  labelledBy,
  describedBy,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  labelledBy: string;
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className="group/sw -mr-1.5 grid h-11 w-[3.75rem] shrink-0 place-items-center rounded-full"
    >
      <span className={cn("relative h-7 w-12 rounded-full transition-colors duration-300", checked ? "bg-ink" : "bg-silver group-hover/sw:bg-steel")}>
        <span
          className={cn(
            "absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-paper shadow-[0_1px_3px_rgba(11,11,12,0.3)] transition-transform duration-300 ease-[var(--ease-expo)]",
            checked && "translate-x-5",
          )}
        />
      </span>
    </button>
  );
}
