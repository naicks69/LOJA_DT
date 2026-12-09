"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const control =
  "peer h-14 w-full rounded-[14px] border bg-paper px-4 pt-4 text-[15px] text-ink outline-none transition-colors duration-200 placeholder:text-transparent focus:border-ink disabled:cursor-not-allowed disabled:bg-mist";

/** Campo com rótulo flutuante e mensagem de erro acessível. */
export function Field({
  label,
  error,
  hint,
  className,
  ...rest
}: { label: string; error?: string; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const msg = `${id}-msg`;
  return (
    <div className={className}>
      <div className="relative">
        <input
          id={id}
          placeholder={label}
          aria-invalid={!!error || undefined}
          aria-describedby={error || hint ? msg : undefined}
          className={cn(control, error ? "border-signal" : "border-ink/15")}
          {...rest}
        />
        <label
          htmlFor={id}
          className="pointer-events-none absolute left-4 top-2 text-[11px] text-steel transition-all duration-200 peer-placeholder-shown:top-[1.05rem] peer-placeholder-shown:text-[15px] peer-focus:top-2 peer-focus:text-[11px]"
        >
          {label}
          {rest.required && <span aria-hidden="true"> *</span>}
        </label>
      </div>
      {(error || hint) && (
        <p id={msg} className={cn("mt-1.5 px-1 text-[12px]", error ? "text-signal" : "text-steel")} role={error ? "alert" : undefined}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function SelectField({
  label,
  error,
  className,
  children,
  ...rest
}: { label: string; error?: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div className={className}>
      <div className="relative">
        <select
          id={id}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${id}-msg` : undefined}
          className={cn(control, "cursor-pointer appearance-none pr-10", error ? "border-signal" : "border-ink/15")}
          {...rest}
        >
          {children}
        </select>
        <label htmlFor={id} className="pointer-events-none absolute left-4 top-2 text-[11px] text-steel">
          {label}
          {rest.required && <span aria-hidden="true"> *</span>}
        </label>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
      {error && (
        <p id={`${id}-msg`} className="mt-1.5 px-1 text-[12px] text-signal" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
