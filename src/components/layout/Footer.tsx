import Link from "next/link";
import { DTLOG_LETTERS, DTLOG_SMILE, DTLOG_VIEWBOX } from "@/components/brand/dtlog-paths";
import { brands } from "@/data/brands";
import { categories } from "@/data/categories";

const shop = [
  { href: "/armacoes", label: "Todas as armações" },
  { href: "/lancamentos", label: "Lançamentos" },
  { href: "/colecao-monocromatica", label: "Coleção Monocromática" },
  { href: "/marcas", label: "Marcas" },
  { href: "/novidades", label: "Novidades" },
];
const account = [
  { href: "/conta", label: "Conta do cliente" },
  { href: "/favoritos", label: "Favoritos" },
  { href: "/checkout", label: "Finalizar compra" },
];

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-ink text-paper">
      <div className="container-dt pt-20 md:pt-28">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-4">
            <p className="stretch-semi max-w-[16ch] text-[28px] font-[560] leading-[1.05] tracking-[-0.02em] md:text-[34px]">
              Armações que fazem o olhar <span className="font-serif font-normal italic tracking-normal stretch-normal">falar.</span>
            </p>
            <Link href="/armacoes" className="link-line mt-8 inline-block text-[14px] font-[560]">
              Explorar o catálogo
            </Link>
          </div>
          <nav aria-label="Loja" className="md:col-span-2">
            <p className="label text-steel">Loja</p>
            <ul className="mt-5 space-y-3 text-[14px] text-paper/80">
              {shop.map((l) => (
                <li key={l.href}><Link href={l.href} className="hover:text-paper">{l.label}</Link></li>
              ))}
            </ul>
            <p className="label mt-10 text-steel">Categorias</p>
            <ul className="mt-5 space-y-3 text-[14px] text-paper/80">
              {categories.map((c) => (
                <li key={c.slug}><Link href={`/armacoes?categoria=${c.slug}`} className="hover:text-paper">{c.name}</Link></li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Marcas" className="md:col-span-4">
            <p className="label text-steel">Marcas</p>
            <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-[14px] text-paper/80">
              {brands.map((b) => (
                <li key={b.slug}><Link href={`/marcas/${b.slug}`} className="hover:text-paper">{b.name}</Link></li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Conta" className="md:col-span-2">
            <p className="label text-steel">Conta</p>
            <ul className="mt-5 space-y-3 text-[14px] text-paper/80">
              {account.map((l) => (
                <li key={l.href}><Link href={l.href} className="hover:text-paper">{l.label}</Link></li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-20 flex flex-col gap-3 border-t border-paper/10 py-6 text-[12px] text-paper/50 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} DT Log. Todos os direitos reservados.</p>
          <p>Imagens e vídeos: acervo DT Log.</p>
        </div>
      </div>

      <div aria-hidden="true" className="pointer-events-none select-none overflow-hidden px-5 pt-6 md:px-10 xl:px-14">
        <svg viewBox={DTLOG_VIEWBOX} className="mx-auto block h-auto w-full max-w-[112rem] pb-[2vw]" focusable="false">
          <path d={DTLOG_LETTERS} fill="currentColor" fillRule="evenodd" className="text-paper/[0.07]" />
          <path d={DTLOG_SMILE} fill="currentColor" fillRule="evenodd" className="text-signal/80" />
        </svg>
      </div>
    </footer>
  );
}
