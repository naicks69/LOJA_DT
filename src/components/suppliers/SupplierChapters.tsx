"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { suppliers, type Supplier } from "@/data/suppliers";
import { SupplierActions, SupplierHelp, SupplierLogo, accessLabel } from "@/components/suppliers/SupplierParts";
import { cn } from "@/lib/cn";

const ease = [0.16, 1, 0.3, 1] as const;

/** O cadastro nas plataformas é uma sequência de verdade: por isso leva números. */
const steps = [
  { title: "Solicite o cadastro", text: "Peça o cadastro à DT Log pelo WhatsApp, informando a plataforma desejada." },
  { title: "A DT Log cadastra sua loja", text: "A DT Log realiza o cadastro da sua loja na plataforma do fornecedor." },
  { title: "Faça seus pedidos", text: "Com o cadastro liberado, os pedidos são feitos diretamente na plataforma." },
];

function Steps() {
  return (
    <section aria-labelledby="cadastro-titulo" className="container-dt pb-20 md:pb-28">
      <div className="grid gap-8 md:grid-cols-12">
        <div className="md:col-span-4">
          <h2 id="cadastro-titulo" className="text-[24px] font-[600] tracking-[-0.02em] md:text-[28px]">
            Como funciona o cadastro
          </h2>
          <p className="mt-3 max-w-[38ch] text-[15px] leading-relaxed text-graphite">
            Válido para Luxottica, Marchon e HB. Para RobSol, GO Eyewear e Safilo, solicite o catálogo à DT Log.
          </p>
        </div>
        <motion.ol
          className="relative grid gap-8 md:col-span-8 md:grid-cols-3 md:gap-6"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.5 }}
          transition={{ staggerChildren: 0.35 }}
        >
          {/* Linha que se desenha de um passo ao outro */}
          <motion.span
            aria-hidden="true"
            className="absolute left-[19px] top-5 h-[calc(100%-2.5rem)] w-px origin-top bg-signal md:left-5 md:right-[calc(33%-1.25rem)] md:h-px md:w-auto md:origin-left"
            variants={{ hidden: { scaleX: 0, scaleY: 0 }, show: { scaleX: 1, scaleY: 1, transition: { duration: 1.4, ease } } }}
          />
          {steps.map((s, i) => (
            <motion.li
              key={s.title}
              className="relative pl-14 md:pl-0"
              variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.6 } } }}
            >
              <motion.span
                className="tabular absolute left-0 top-0 grid h-10 w-10 place-items-center rounded-full bg-ink text-[15px] font-[600] text-paper md:static"
                variants={{ hidden: { scale: 0.4 }, show: { scale: 1, transition: { type: "spring", stiffness: 420, damping: 18 } } }}
              >
                {i + 1}
              </motion.span>
              <h3 className="text-[17px] font-[600] md:mt-5">{s.title}</h3>
              <p className="mt-1.5 max-w-[30ch] text-[14px] leading-relaxed text-graphite">{s.text}</p>
            </motion.li>
          ))}
        </motion.ol>
      </div>
    </section>
  );
}

/** Grifes em texto grande, surgindo uma a uma quando o capítulo entra na tela. */
function GrifeLine({ grifes }: { grifes: string[] }) {
  return (
    <motion.ul
      className="flex flex-wrap gap-x-3 gap-y-1"
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.4 }}
      transition={{ staggerChildren: 0.05 }}
    >
      {grifes.map((g, i) => (
        <li key={g} className="flex items-baseline gap-3 overflow-hidden pb-[0.06em]">
          <motion.span
            className="stretch-semi inline-block text-[clamp(1.45rem,2.6vw,2.3rem)] font-[600] leading-[1.1] tracking-[-0.03em]"
            variants={{ hidden: { y: "105%" }, show: { y: "0%", transition: { duration: 0.85, ease } } }}
          >
            {g}
          </motion.span>
          {i < grifes.length - 1 && (
            <span aria-hidden="true" className="text-[clamp(1.45rem,2.6vw,2.3rem)] font-[300] leading-[1.1] text-silver">
              /
            </span>
          )}
        </li>
      ))}
    </motion.ul>
  );
}

/** Uma linha da ficha: rótulo à esquerda (em cima, no celular) e conteúdo à direita. */
function TermRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 border-t border-ink/10 py-6 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:gap-8">
      <dt className="text-[13px] font-[600] tracking-[0.01em] text-graphite sm:pt-[3px]">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const rowIn = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease } },
};

/** Ficha de condições do fornecedor: como pedir (passos), pedido mínimo (grife a grife) e pagamento. */
function Terms({ s }: { s: Supplier }) {
  const { items, note } = s.minimumOrder;
  return (
    <dl className="mt-10 border-b border-ink/10 text-[15px] leading-relaxed">
      <TermRow label="Como pedir">
        <motion.ol
          className="space-y-3"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.6 }}
          transition={{ staggerChildren: 0.12 }}
        >
          {s.howToOrder.map((step, i) => (
            <motion.li key={step} variants={rowIn} className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline">
              <span className="tabular text-[13px] font-[600] text-signal">{i + 1}.</span>
              <span>{step}</span>
            </motion.li>
          ))}
        </motion.ol>
      </TermRow>

      <TermRow label="Pedido mínimo">
        <motion.ul
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.6 }}
          transition={{ staggerChildren: 0.06 }}
          className="max-w-[30rem]"
        >
          {items.map((item) => (
            <motion.li
              key={item.label}
              variants={rowIn}
              className="flex items-baseline gap-3 border-b border-dotted border-ink/15 py-2 first:pt-0 last:border-b-0 last:pb-0"
            >
              <span className="font-[560]">{item.label}</span>
              <span aria-hidden="true" className="flex-1" />
              <span className="tabular text-right">{item.value}</span>
            </motion.li>
          ))}
        </motion.ul>
        {note && <p className="mt-3 max-w-[30rem] text-[13px] leading-relaxed text-graphite">{note}</p>}
      </TermRow>

      <TermRow label="Pagamento">
        <p>{s.payment}</p>
      </TermRow>
    </dl>
  );
}

function Chapter({ s, register }: { s: Supplier; register: (el: HTMLElement | null) => void }) {
  return (
    <article
      ref={register}
      id={`fornecedor-${s.slug}`}
      data-slug={s.slug}
      aria-labelledby={`fornecedor-${s.slug}-nome`}
      className="scroll-mt-24 border-b border-ink/10 py-14 last:border-b-0 md:py-20 lg:flex lg:min-h-[66svh] lg:flex-col lg:justify-center"
    >
      {/* No celular o logo vem dentro do capítulo; no computador ele fica no palco fixo */}
      <motion.div
        className="mb-8 grid h-32 place-items-center rounded-[22px] bg-paper lg:hidden"
        initial={{ opacity: 0, scale: 0.96 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.8, ease }}
      >
        <SupplierLogo s={s} scale={1.1} />
      </motion.div>

      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id={`fornecedor-${s.slug}-nome`} className="stretch-semi text-[clamp(2.2rem,4.4vw,3.6rem)] font-[600] leading-none tracking-[-0.045em]">
          {s.name}
        </h2>
        <p className="text-[14px] text-graphite">
          {accessLabel(s)}
          {s.group && <span className="block text-right text-steel max-sm:text-left">{s.group}</span>}
        </p>
      </div>

      <div className="mt-8">
        <h3 className="sr-only">Grifes</h3>
        <GrifeLine grifes={s.grifes} />
      </div>

      <Terms s={s} />

      <div className="mt-8">
        <SupplierActions s={s} layout="row" />
      </div>
    </article>
  );
}

/**
 * Página de fornecedores homologados, em "capítulos" (modelo escolhido pelo cliente em 2026-12-11).
 * No computador, um palco fixo à esquerda troca o logo conforme a rolagem passa por cada
 * fornecedor; à direita, cada fornecedor é um capítulo com as grifes em letras grandes e a
 * ficha de condições (como pedir, pedido mínimo grife a grife e pagamento).
 */
export function SupplierChapters() {
  const [active, setActive] = useState(suppliers[0].slug);
  const nodes = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive((e.target as HTMLElement).dataset.slug!);
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    nodes.current.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const current = suppliers.find((s) => s.slug === active)!;
  const index = suppliers.indexOf(current);

  return (
    <>
      <header className="container-dt pb-14 pt-28 md:pb-20 md:pt-32">
        <nav aria-label="Trilha de navegação">
          <ol className="flex items-center gap-2 text-[12px] text-steel">
            <li>
              <Link href="/" className="link-line hover:text-ink">
                Início
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-graphite">
              Fornecedores
            </li>
          </ol>
        </nav>
        <motion.h1
          className="stretch-semi mt-8 max-w-[16ch] text-[clamp(2.6rem,7vw,6.2rem)] font-[600] leading-[0.92] tracking-[-0.05em]"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease }}
        >
          Seis fornecedores, um só contato.
        </motion.h1>
        <motion.p
          className="mt-6 max-w-[54ch] text-[16px] leading-relaxed text-graphite md:text-[17px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.3 }}
        >
          Grifes, condições e acesso de cada fornecedor homologado. Em todos eles, o caminho começa na DT Log.
        </motion.p>
      </header>

      <Steps />

      <section aria-label="Fornecedores" className="bg-mist">
        <div className="container-dt grid lg:grid-cols-12 lg:gap-14">
          {/* Palco fixo (computador) */}
          <div className="hidden lg:col-span-5 lg:block">
            <div className="sticky top-24 flex h-[calc(100svh-7rem)] flex-col justify-center py-10">
              <div className="relative grid aspect-[5/4] place-items-center overflow-hidden rounded-[28px] bg-paper">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={current.slug}
                    className="px-12"
                    initial={{ opacity: 0, y: 60, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -60, scale: 0.94 }}
                    transition={{ duration: 0.7, ease }}
                  >
                    <SupplierLogo s={current} scale={1.7} />
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="mt-6 flex items-center justify-between gap-6">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={current.slug}
                    className="text-[15px] font-[560]"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.3 }}
                  >
                    {current.name} <span className="font-[400] text-graphite">· {accessLabel(current)}</span>
                  </motion.p>
                </AnimatePresence>
                {/* Marcadores: posição na lista e atalho para cada fornecedor */}
                {/* Cada marcador tem 24 px de área de toque (a barrinha continua fina): WCAG 2.2, critério 2.5.8. */}
                <ol className="flex items-center" aria-label="Ir para o fornecedor">
                  {suppliers.map((s, i) => (
                    <li key={s.slug}>
                      <a
                        href={`#fornecedor-${s.slug}`}
                        aria-label={s.name}
                        aria-current={i === index ? "true" : undefined}
                        className="block px-[7px] py-3"
                      >
                        <motion.span
                          className={cn("block h-1 rounded-full", i === index ? "bg-signal" : "bg-silver")}
                          animate={{ width: i === index ? 28 : 10 }}
                          transition={{ duration: 0.5, ease }}
                        />
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>

          {/* Capítulos */}
          <div className="lg:col-span-7">
            {suppliers.map((s) => (
              <Chapter
                key={s.slug}
                s={s}
                register={(el) => {
                  if (el) nodes.current.set(s.slug, el);
                  else nodes.current.delete(s.slug);
                }}
              />
            ))}
          </div>
        </div>
      </section>

      <div className="container-dt pb-28 pt-16 md:pb-32 md:pt-20">
        <SupplierHelp />
      </div>
    </>
  );
}
