import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { IconArrowUpRight, IconChat } from "@/components/icons/Icons";
import { perguntasPublicadas, respostaEmTexto, TEMAS, type Pergunta, type Tema, type Trecho } from "@/lib/perguntas";
import { perguntasJsonLd } from "@/lib/dados-estruturados";
import { CONTACT } from "@/lib/site";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Perguntas frequentes",
  description:
    "Respostas da DT Log sobre compra e pagamento, marcas, Coleção Fotossensível, Tina, fornecedores homologados para óticas e atendimento.",
  path: "/perguntas-frequentes",
});

function TrechoView({ t }: { t: Trecho }) {
  return typeof t === "string" ? <>{t}</> : <Link href={t.href}>{t.texto}</Link>;
}

export default function PerguntasFrequentesPage() {
  const perguntas = perguntasPublicadas();
  const porTema = (Object.keys(TEMAS) as Tema[])
    .map((tema) => ({ tema, itens: perguntas.filter((p) => p.tema === tema) }))
    .filter((g) => g.itens.length > 0);

  return (
    <>
      <JsonLd dados={perguntasJsonLd(perguntas.map((p) => ({ pergunta: p.pergunta, resposta: respostaEmTexto(p) })))} />
      <PageHeader crumbs={[{ href: "/", label: "Início" }, { href: "/atendimento", label: "Atendimento" }, { label: "Perguntas frequentes" }]} eyebrow="Atendimento" title="Perguntas" accent="frequentes">
        <p className="mt-6 max-w-[58ch] text-[18px] leading-relaxed text-graphite">
          Respostas com as informações oficiais da DT Log. Não encontrou a sua dúvida? Fale com a gente pelo WhatsApp, {CONTACT.hours.charAt(0).toLowerCase() + CONTACT.hours.slice(1)}.
        </p>
      </PageHeader>

      <div className="container-dt grid grid-cols-[minmax(0,1fr)] gap-10 pb-24 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16 xl:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <nav aria-label="Temas">
            <p className="label text-steel">Temas</p>
            <ol className="mt-4 flex flex-wrap gap-2 text-[14px] lg:block lg:space-y-1">
              {porTema.map((g) => (
                <li key={g.tema}>
                  <a
                    href={`#${g.tema}`}
                    className="inline-flex min-h-10 items-center rounded-full border border-ink/10 px-4 text-graphite hover:text-ink lg:flex lg:min-h-9 lg:rounded-none lg:border-0 lg:px-0 lg:py-1.5"
                  >
                    {TEMAS[g.tema]} <span className="tabular ml-2 text-steel">{g.itens.length}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <div className="min-w-0 max-w-[76ch]">
          {porTema.map((g) => (
            <section key={g.tema} id={g.tema} aria-labelledby={`${g.tema}-titulo`} className="scroll-mt-28 border-b border-ink/10 py-10 first:pt-0 last:border-b-0 md:py-14 md:first:pt-0">
              <h2 id={`${g.tema}-titulo`} className="stretch-semi text-[clamp(1.5rem,2.8vw,2.1rem)] font-[600] leading-tight tracking-[-0.025em]">
                {TEMAS[g.tema]}
              </h2>
              <div className="mt-6 divide-y divide-ink/10">
                {g.itens.map((p) => (
                  <PerguntaView key={p.id} p={p} />
                ))}
              </div>
            </section>
          ))}

          <aside aria-label="Fale com a DT Log" className="mt-10 rounded-[22px] bg-mist p-6 md:p-8">
            <p className="stretch-semi text-[22px] font-[600] leading-tight tracking-[-0.02em]">Ainda com dúvida?</p>
            <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-graphite">
              Telefone e WhatsApp {CONTACT.phone}. {CONTACT.hours}. Todos os canais em{" "}
              <Link href="/atendimento" className="link-line text-ink">Atendimento e contato</Link>.
            </p>
            <a
              href={CONTACT.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2.5 rounded-full bg-ink py-3 pl-5 pr-4 text-[14px] font-[560] text-paper transition-colors hover:bg-graphite"
            >
              <IconChat size={18} /> Chamar no WhatsApp <IconArrowUpRight size={16} />
              <span className="sr-only">(abre em nova aba)</span>
            </a>
          </aside>
        </div>
      </div>
    </>
  );
}

function PerguntaView({ p }: { p: Pergunta }) {
  return (
    <article id={p.id} aria-labelledby={`${p.id}-pergunta`} className="scroll-mt-28 py-6 first:pt-0">
      <h3 id={`${p.id}-pergunta`} className="text-[18px] font-[600] leading-snug text-ink">
        {p.pergunta}
      </h3>
      <div className="prosa mt-3">
        {p.resposta.map((par, i) => (
          <p key={i}>
            {par.map((t, j) => (
              <TrechoView key={j} t={t} />
            ))}
          </p>
        ))}
      </div>
    </article>
  );
}
