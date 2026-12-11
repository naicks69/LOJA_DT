import Image from "next/image";
import { tinaHalf } from "@/data/media";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

/**
 * Enquanto a DT Log não publicar nenhuma novidade: a Tina avisa, sem inventar
 * notícia nem promoção. `surface` é a cor do card (contrasta com o fundo da página).
 */
export function NewsEmpty({ surface = "paper", className }: { surface?: "paper" | "mist"; className?: string }) {
  return (
    <div
      className={cn(
        "grid overflow-hidden rounded-[22px] md:grid-cols-[1fr_auto] md:rounded-[28px]",
        surface === "paper" ? "bg-paper" : "bg-mist",
        className,
      )}
    >
      <div className="flex p-6 pb-0 md:items-center md:justify-center md:p-12">
        <div className="flex flex-col items-start gap-6">
          <p className="label text-steel">Por enquanto</p>
          <p
            className={cn(
              "max-w-[26ch] rounded-[24px] rounded-br-[6px] px-6 py-5 text-[19px] font-[560] leading-snug tracking-[-0.015em] md:px-8 md:py-7 md:text-[26px] lg:text-[30px]",
              surface === "paper" ? "bg-mist" : "bg-paper",
            )}
          >
            <span className="sr-only">Tina: </span>
            Psiu! Ainda não tenho novidade nem promoção para contar. Quando tiver, você fica sabendo primeiro&nbsp;— aqui
            mesmo.
          </p>
          <ButtonLink href="/lancamentos" variant="outline" size="sm">
            Enquanto isso, veja os lançamentos
          </ButtonLink>
        </div>
      </div>
      {/* A foto termina no quadril e corta o cotovelo na borda direita: fica encostada no canto inferior direito */}
      <div className="relative ml-auto mt-6 aspect-[1024/1536] h-[320px] md:mt-10 md:h-[min(400px,calc(100svh-11rem))] md:self-end lg:h-[min(460px,calc(100svh-11rem))]">
        <Image
          src={tinaHalf.src}
          alt="Tina, a embaixadora digital da DT Log, acenando"
          fill
          loading="eager"
          sizes="(max-width: 768px) 214px, 360px"
          quality={90}
          className="object-contain object-right-bottom"
        />
      </div>
    </div>
  );
}
