import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { Smile } from "@/components/brand/Logo";
import { RelatoPaginaNaoEncontrada } from "@/components/estabilidade/RelatoDeFalha";

export const metadata: Metadata = { title: "Página não encontrada", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="container-dt flex min-h-[80svh] flex-col items-start justify-center pb-24 pt-32">
      <RelatoPaginaNaoEncontrada />
      <p className="label text-steel">Erro 404</p>
      <h1 className="stretch-wide mt-4 text-[clamp(4rem,16vw,14rem)] font-[700] leading-[0.82] tracking-[-0.05em]">
        Fora de <span className="destaque">foco.</span>
      </h1>
      <Smile className="mt-6 h-5 w-24 text-ink" />
      <p className="mt-6 max-w-[44ch] text-[16px] leading-relaxed text-graphite">
        A página que você procura não existe ou mudou de endereço.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/">Voltar ao início</ButtonLink>
        <ButtonLink href="/armacoes" variant="outline">Ver armações</ButtonLink>
      </div>
      <p className="mt-10 text-[13px] text-steel">
        Procurando uma marca? <Link href="/marcas" className="link-line text-ink">Veja as 17 marcas</Link>.
      </p>
    </div>
  );
}
