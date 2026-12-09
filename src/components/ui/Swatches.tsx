import type { ProductColor } from "@/types/catalog";
import { cn } from "@/lib/cn";

export function Swatch({ color, size = 14, className }: { color: string; size?: number; className?: string }) {
  return (
    <span
      className={cn("inline-block rounded-full ring-1 ring-ink/15", className)}
      style={{ width: size, height: size, background: color }}
      aria-hidden="true"
    />
  );
}

export function SwatchRow({ colors, max = 5 }: { colors: ProductColor[]; max?: number }) {
  if (!colors.length) return null;
  const shown = colors.slice(0, max);
  return (
    <div className="flex items-center gap-1.5" aria-label={`${colors.length} cor(es): ${colors.map((c) => c.name).join(", ")}`}>
      {shown.map((c) => (
        <Swatch key={c.id} color={c.hex} />
      ))}
      {colors.length > max && <span className="text-[11px] text-steel">+{colors.length - max}</span>}
    </div>
  );
}
