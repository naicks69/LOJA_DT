"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Select, type SelectOption } from "./Select";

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

/** Campo de escolha do formulário, no visual do site (substitui a lista nativa; veja Select). */
export function SelectField<T extends string>(props: {
  label: string;
  value: T | "";
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  name?: string;
  required?: boolean;
  error?: string;
  placeholder?: string;
  className?: string;
}) {
  return <Select variant="field" {...props} />;
}
