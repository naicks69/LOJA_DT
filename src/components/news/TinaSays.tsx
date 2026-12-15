import { Foto as Image } from "@/components/media/Foto";
import type { ReactNode } from "react";
import { tinaFace } from "@/data/media";
import { cn } from "@/lib/cn";

/** Rosto da Tina num círculo (decorativo: quem fala é dito no balão). */
export function TinaAvatar({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cn("relative inline-block shrink-0 overflow-hidden rounded-full bg-fog", className)}
      style={{ width: size, height: size }}
    >
      <Image src={tinaFace.src} alt="" fill sizes={`${size}px`} quality={90} className="object-cover" />
    </span>
  );
}

/** A Tina falando: avatar + balão. `surface` é a cor do fundo onde o balão fica. */
export function TinaSays({
  children,
  surface = "paper",
  className,
}: {
  children: ReactNode;
  surface?: "paper" | "mist";
  className?: string;
}) {
  return (
    <div className={cn("flex items-end gap-3", className)}>
      <TinaAvatar />
      <p
        className={cn(
          "rounded-[18px] rounded-bl-[6px] px-4 py-3 text-[14px] leading-snug",
          surface === "paper" ? "bg-mist" : "bg-paper",
        )}
      >
        <span className="sr-only">Tina: </span>
        {children}
      </p>
    </div>
  );
}
