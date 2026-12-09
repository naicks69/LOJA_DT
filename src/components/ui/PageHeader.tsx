import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface Crumb {
  href?: string;
  label: string;
}

/** Cabeçalho de página: trilha de navegação + título editorial. */
export function PageHeader({
  crumbs,
  eyebrow,
  title,
  accent,
  children,
  className,
}: {
  crumbs: Crumb[];
  eyebrow?: string;
  title: string;
  /** Trecho final do título em serifa itálica. */
  accent?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("container-dt pb-10 pt-28 md:pb-14 md:pt-36", className)}>
      <nav aria-label="Trilha de navegação">
        <ol className="flex flex-wrap items-center gap-2 text-[12px] text-steel">
          {crumbs.map((c, i) => (
            <li key={i} className="flex items-center gap-2">
              {c.href ? (
                <Link href={c.href} className="link-line hover:text-ink">
                  {c.label}
                </Link>
              ) : (
                <span aria-current="page" className="text-graphite">
                  {c.label}
                </span>
              )}
              {i < crumbs.length - 1 && <span aria-hidden="true">/</span>}
            </li>
          ))}
        </ol>
      </nav>
      {eyebrow && (
        <p className="label mt-8 flex items-center gap-2 text-steel">
          <span className="h-1.5 w-1.5 rounded-full bg-signal" /> {eyebrow}
        </p>
      )}
      <h1 className={cn("stretch-semi text-[clamp(2.6rem,7vw,6.4rem)] font-[600] leading-[0.92] tracking-[-0.05em]", eyebrow ? "mt-4" : "mt-8")}>
        {title}
        {accent && (
          <>
            {" "}
            <span className="stretch-normal font-serif font-normal italic tracking-normal">{accent}</span>
          </>
        )}
      </h1>
      {children}
    </header>
  );
}
