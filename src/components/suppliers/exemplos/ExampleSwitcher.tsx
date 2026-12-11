import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * Barra fixa para alternar entre os modelos da aba Fornecedores em avaliação.
 * Temporária: sai junto com as rotas /fornecedores/modelo-* quando o cliente escolher.
 */
const models = [
  { href: "/fornecedores/modelo-1", label: "Busca" },
  { href: "/fornecedores/modelo-2", label: "Capítulos" },
  { href: "/fornecedores/modelo-3", label: "Vitrine" },
  { href: "/fornecedores", label: "Atual" },
];

export function ExampleSwitcher({ current }: { current: string }) {
  return (
    <nav
      aria-label="Modelos da página de fornecedores"
      className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 md:bottom-6"
    >
      <ol className="flex items-center gap-1 rounded-full bg-ink p-1 text-[12.5px] text-paper shadow-[0_10px_40px_-10px_rgba(11,11,12,0.6)]">
        <li className="hidden pl-3 pr-1 text-steel sm:block">Modelos</li>
        {models.map((m, i) => {
          const active = m.href === current;
          return (
            <li key={m.href}>
              <Link
                href={m.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block rounded-full px-3 py-2 font-[560] transition-colors duration-300",
                  active ? "bg-paper text-ink" : "hover:bg-ink-2",
                )}
              >
                {i < 3 && <span className="tabular mr-1 text-steel">{i + 1}</span>}
                {m.label}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
