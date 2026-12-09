import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconArrowRight } from "@/components/icons/Icons";

type Variant = "solid" | "outline" | "ghost" | "paper" | "outline-paper";

const base =
  "group/btn relative inline-flex items-center justify-center gap-3 overflow-hidden rounded-full font-[560] tracking-[0.01em] transition-[background-color,color,border-color,transform] duration-300 ease-[var(--ease-expo)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40";
const sizes = { sm: "h-9 px-4 text-[13px]", md: "h-12 px-6 text-[14px]", lg: "h-14 px-8 text-[15px]" };
const variants: Record<Variant, string> = {
  solid: "bg-ink text-paper hover:bg-signal",
  outline: "border border-ink/80 text-ink hover:bg-ink hover:text-paper",
  ghost: "text-ink hover:text-signal px-0 h-auto",
  paper: "bg-paper text-ink hover:bg-signal hover:text-paper",
  "outline-paper": "border border-paper/60 text-paper hover:bg-paper hover:text-ink",
};

function Arrow() {
  return (
    <span className="relative -mr-1 inline-flex h-4 w-4 overflow-hidden" aria-hidden="true">
      <IconArrowRight size={16} className="absolute inset-0 transition-transform duration-500 ease-[var(--ease-expo)] group-hover/btn:translate-x-[140%]" />
      <IconArrowRight size={16} className="absolute inset-0 -translate-x-[140%] transition-transform duration-500 ease-[var(--ease-expo)] group-hover/btn:translate-x-0" />
    </span>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "solid",
  size = "md",
  arrow = true,
  className,
  ...rest
}: { href: string; children: ReactNode; variant?: Variant; size?: keyof typeof sizes; arrow?: boolean; className?: string } & Omit<
  ComponentProps<typeof Link>,
  "href" | "className" | "children"
>) {
  return (
    <Link href={href} className={cn(base, sizes[size], variants[variant], className)} {...rest}>
      <span>{children}</span>
      {arrow && <Arrow />}
    </Link>
  );
}

export function Button({
  children,
  variant = "solid",
  size = "md",
  arrow = false,
  className,
  ...rest
}: { children: ReactNode; variant?: Variant; size?: keyof typeof sizes; arrow?: boolean } & ComponentProps<"button">) {
  return (
    <button type="button" className={cn(base, sizes[size], variants[variant], className)} {...rest}>
      <span className="inline-flex items-center gap-2">{children}</span>
      {arrow && <Arrow />}
    </button>
  );
}
