import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

/**
 * Reserva do cabeçalho: se o cabeçalho completo quebrar, entra esta barra simples (logo e os caminhos
 * principais), para a pessoa nunca ficar sem navegação. Sem animação e sem nada que dependa da sacola.
 */
export function CabecalhoSimples() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-ink/[0.08] bg-paper pt-[env(safe-area-inset-top)]">
      <div className="container-dt flex h-16 items-center justify-between gap-6 md:h-[72px]">
        <Link href="/" aria-label="DT Log — início">
          <Logo className="h-8 w-auto" decorative />
        </Link>
        <nav aria-label="Principal" className="flex items-center gap-5 text-[13px] font-[560]">
          <Link href="/armacoes" className="hover:text-signal">Armações</Link>
          <Link href="/marcas" className="hidden hover:text-signal sm:inline">Marcas</Link>
          <Link href="/sacola" className="hover:text-signal">Sacola</Link>
        </nav>
      </div>
    </header>
  );
}
