"use client";

import { Foto as Image } from "@/components/media/Foto";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useCart, cartCount, cartSubtotal, cartHasUnpriced, cartHasDemo } from "@/store/cart";
import { useUI } from "@/store/ui";
import { Field, SelectField } from "@/components/ui/Field";
import { Button, ButtonLink } from "@/components/ui/Button";
import { IconCheck, IconGlasses, IconLock } from "@/components/icons/Icons";
import { formatPrice } from "@/lib/format";
import { maskCEP, maskCPF, maskPhone, UFS } from "@/lib/masks";
import { LIMITES, validarContato, validarEndereco, type DadosContato, type DadosEndereco, type Erros } from "@/lib/formularios";
import { cn } from "@/lib/cn";
import { CondicoesCompra } from "@/components/legal/Condicoes";
import { LOJA } from "@/data/empresa";
import { apagarRascunho, carregarRascunho, guardarRascunho, montarRascunho } from "@/lib/rascunho";

const UF_OPTIONS = UFS.map((u) => ({ value: u, label: u }));

type Contact = DadosContato;
type Address = DadosEndereco;
type Errors = Erros;

const STEPS = ["Contato", "Entrega", "Frete", "Pagamento"] as const;

/** Altura mínima do checkout em todos os estados (ver CheckoutView). */
const ALTURA_MINIMA = "min-h-[70svh]";

function Step({
  n,
  title,
  active,
  done,
  summary,
  onEdit,
  children,
}: {
  n: number;
  title: string;
  active: boolean;
  done: boolean;
  summary?: ReactNode;
  onEdit?: () => void;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`etapa-${n}`} className="border-b border-ink/10 py-7">
      <div className="flex items-center justify-between gap-4">
        <h2 id={`etapa-${n}`} className="flex items-center gap-3 text-[18px] font-[600]">
          <span
            className={cn(
              "grid h-8 w-8 place-items-center rounded-full text-[13px] transition-colors duration-300",
              done ? "bg-ink text-paper" : active ? "bg-signal text-paper" : "bg-mist text-steel",
            )}
          >
            {done ? <IconCheck size={14} strokeWidth={2.2} /> : n}
          </span>
          <span className={cn(!active && !done && "text-steel")}>{title}</span>
        </h2>
        {done && !active && onEdit && (
          <button type="button" onClick={onEdit} className="link-line text-[13px] font-[560]">
            Editar
          </button>
        )}
      </div>
      {done && !active && summary && <div className="mt-3 pl-11 text-[14px] leading-relaxed text-graphite">{summary}</div>}
      <AnimatePresence initial={false}>
        {active && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="pt-6 md:pl-11">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function CheckoutView() {
  const lines = useCart((s) => s.lines);
  const hydrated = useUI((s) => s.hydrated);
  const [step, setStep] = useState(1);
  const [done, setDone] = useState<number[]>([]);
  const [contact, setContact] = useState<Contact>({ nome: "", email: "", telefone: "", cpf: "" });
  const [address, setAddress] = useState<Address>({ cep: "", rua: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" });
  const [errors, setErrors] = useState<Errors>({});
  // Aceite dos Termos: começa desmarcado e é pedido antes de finalizar (com o resumo das condições ao lado).
  const [aceite, setAceite] = useState(false);
  // Rascunho desta aba (src/lib/rascunho.ts): o que foi digitado volta depois de atualizar a página.
  const [recuperado, setRecuperado] = useState(false);
  const leuRascunho = useRef(false);

  useEffect(() => {
    if (!hydrated || leuRascunho.current) return;
    leuRascunho.current = true;
    const r = carregarRascunho();
    if (!r) return;
    setContact({ ...r.contato, cpf: "" });
    setAddress(r.endereco);
    setRecuperado(true);
  }, [hydrated]);

  // Grava a cada mudança (é pouco texto e fica no próprio aparelho): um "atualizar" logo depois de
  // digitar não perde nada.
  useEffect(() => {
    if (leuRascunho.current) guardarRascunho(montarRascunho(contact, address));
  }, [contact, address]);

  const limparDados = () => {
    apagarRascunho();
    setContact({ nome: "", email: "", telefone: "", cpf: "" });
    setAddress({ cep: "", rua: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" });
    setErrors({});
    setDone([]);
    setStep(1);
    setAceite(false);
    setRecuperado(false);
  };

  const count = cartCount(lines);
  const subtotal = cartSubtotal(lines);
  const unpriced = cartHasUnpriced(lines);
  const demo = cartHasDemo(lines);

  const finish = (n: number) => {
    setDone((d) => (d.includes(n) ? d : [...d, n]));
    setErrors({});
    setStep(n + 1);
  };
  const submit = (n: number, e: Errors) => (ev: FormEvent) => {
    ev.preventDefault();
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0];
      (document.querySelector(`[name="${first}"]`) as HTMLElement | null)?.focus();
      return;
    }
    finish(n);
  };
  const c = (k: keyof Contact) => ({
    name: k,
    maxLength: LIMITES[k],
    value: contact[k],
    error: errors[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      setContact((s) => ({ ...s, [k]: k === "telefone" ? maskPhone(v) : k === "cpf" ? maskCPF(v) : v }));
    },
  });
  const a = (k: Exclude<keyof Address, "uf">) => ({
    name: k,
    maxLength: LIMITES[k],
    value: address[k],
    error: errors[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      setAddress((s) => ({ ...s, [k]: k === "cep" ? maskCEP(v) : v }));
    },
  });

  // Mesma altura mínima nos três estados (carregando, vazia, com itens): trocar um pelo outro não
  // empurra o rodapé que já estava na tela (deslocamento de layout medido pelo monitoramento).
  // Cada estado com `key` própria: vira um elemento novo em vez de o mesmo mudar de layout (bloco →
  // flex/grade), o que o Chrome conta como deslocamento.
  if (!hydrated) return <div key="carregando" className={`${ALTURA_MINIMA} animate-pulse rounded-[22px] bg-mist motion-reduce:animate-none`} aria-busy="true" aria-label="Carregando o checkout" />;

  if (!lines.length) {
    return (
      <div key="vazia" className={`${ALTURA_MINIMA} flex flex-col items-start justify-center gap-5 rounded-[22px] bg-mist p-8 md:p-12`}>
        <p className="destaque font-[600] tracking-[-0.04em] text-[clamp(2rem,4vw,3rem)] leading-none">Sua sacola está vazia.</p>
        <p className="max-w-[46ch] text-[15px] leading-relaxed text-graphite">Adicione armações à sacola para seguir para o checkout.</p>
        <ButtonLink href="/armacoes">Explorar armações</ButtonLink>
      </div>
    );
  }

  return (
    <div key="formulario" className={`${ALTURA_MINIMA} grid grid-cols-[minmax(0,1fr)] content-start gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16 xl:grid-cols-[minmax(0,1fr)_27rem]`}>
      <div>
        <div role="note" className="flex gap-3 rounded-[16px] border border-ink/10 bg-mist p-4 text-[13px] leading-relaxed text-graphite">
          <IconLock size={18} className="mt-0.5 shrink-0" />
          <p>
            <strong className="font-[600] text-ink">Estrutura do checkout.</strong> Você pode preencher e validar os dados,
            mas nada é enviado à loja: frete e pagamento serão ativados na integração com os serviços oficiais. Para não perder o
            que digitou se a página for atualizada, os dados ficam só nesta aba do navegador e somem quando ela é fechada — o CPF
            nunca é guardado.
          </p>
        </div>
        {recuperado && (
          <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-ink/10 p-4 text-[13px] leading-relaxed text-graphite">
            <p className="min-w-0 flex-1">
              <strong className="font-[600] text-ink">Recuperamos o que você digitou nesta aba.</strong> O CPF não fica guardado e precisa ser
              digitado de novo.
            </p>
            <button type="button" onClick={limparDados} className="link-line shrink-0 text-[13px] font-[560] text-ink">
              Limpar dados digitados
            </button>
          </div>
        )}
        {demo && (
          <div role="alert" className="mt-3 rounded-[16px] bg-ink p-4 text-[13px] leading-relaxed text-paper/80">
            <strong className="font-[600] text-paper">Sua sacola tem itens de demonstração.</strong> Eles servem só para
            testar a estrutura e não seguem para pagamento.
          </div>
        )}

        <ol className="mt-6 flex gap-2 text-[12px]" aria-label="Etapas">
          {STEPS.map((s, i) => (
            <li
              key={s}
              aria-current={step === i + 1 ? "step" : undefined}
              className={cn("h-1 flex-1 rounded-full transition-colors duration-500", done.includes(i + 1) ? "bg-ink" : step === i + 1 ? "bg-signal" : "bg-fog")}
            >
              <span className="sr-only">{s}</span>
            </li>
          ))}
        </ol>

        <Step
          n={1}
          title="Contato"
          active={step === 1}
          done={done.includes(1)}
          onEdit={() => setStep(1)}
          summary={
            <>
              {contact.nome} · {contact.email}
              <br />
              {contact.telefone}
            </>
          }
        >
          <form noValidate onSubmit={submit(1, validarContato(contact))} className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome completo" autoComplete="name" required className="sm:col-span-2" {...c("nome")} />
            <Field label="E-mail" type="email" autoComplete="email" required {...c("email")} />
            <Field label="Telefone" type="tel" inputMode="tel" autoComplete="tel-national" required {...c("telefone")} />
            <Field label="CPF" inputMode="numeric" required hint="Usado na nota fiscal." {...c("cpf")} />
            <div className="sm:col-span-2">
              <Button type="submit" size="lg" arrow>
                Continuar para entrega
              </Button>
            </div>
          </form>
        </Step>

        <Step
          n={2}
          title="Entrega"
          active={step === 2}
          done={done.includes(2)}
          onEdit={() => setStep(2)}
          summary={
            <>
              {address.rua}, {address.numero}
              {address.complemento && ` · ${address.complemento}`}
              <br />
              {address.bairro} · {address.cidade}/{address.uf} · {address.cep}
            </>
          }
        >
          <form noValidate onSubmit={submit(2, validarEndereco(address))} className="grid gap-4 sm:grid-cols-6">
            <Field label="CEP" inputMode="numeric" autoComplete="postal-code" required className="sm:col-span-2" {...a("cep")} />
            <p className="self-center text-[12px] text-steel sm:col-span-4">Preencha o endereço manualmente. A busca automática por CEP entra na integração.</p>
            <Field label="Endereço" autoComplete="address-line1" required className="sm:col-span-4" {...a("rua")} />
            <Field label="Número" required className="sm:col-span-2" {...a("numero")} />
            <Field label="Complemento" autoComplete="address-line2" className="sm:col-span-3" {...a("complemento")} />
            <Field label="Bairro" required className="sm:col-span-3" {...a("bairro")} />
            <Field label="Cidade" autoComplete="address-level2" required className="sm:col-span-4" {...a("cidade")} />
            <SelectField
              label="Estado"
              required
              className="sm:col-span-2"
              name="uf"
              value={address.uf}
              error={errors.uf}
              options={UF_OPTIONS}
              onChange={(uf) => setAddress((s) => ({ ...s, uf }))}
            />
            <div className="sm:col-span-6">
              <Button type="submit" size="lg" arrow>
                Continuar para frete
              </Button>
            </div>
          </form>
        </Step>

        <Step n={3} title="Frete" active={step === 3} done={done.includes(3)} onEdit={() => setStep(3)} summary="Opções de entrega: aguardando integração.">
          <div className="rounded-[16px] border border-dashed border-ink/20 p-6">
            <p className="text-[15px] font-[600]">Opções de entrega</p>
            <p className="mt-2 max-w-[56ch] text-[14px] leading-relaxed text-steel">
              Prazos e valores serão calculados aqui a partir do CEP, depois da integração com o serviço de entrega. Nenhum
              frete é estimado nesta versão.
            </p>
          </div>
          <Button size="lg" className="mt-6" arrow onClick={() => finish(3)}>
            Continuar para pagamento
          </Button>
        </Step>

        <Step n={4} title="Pagamento" active={step === 4} done={false}>
          <div className="rounded-[16px] border border-dashed border-ink/20 p-6">
            <div className="flex items-center gap-3">
              <IconLock size={18} />
              <p className="text-[15px] font-[600]">Área reservada ao meio de pagamento</p>
            </div>
            <p className="mt-2 max-w-[56ch] text-[14px] leading-relaxed text-steel">
              As formas de pagamento aparecem aqui quando o gateway oficial for integrado. O formulário seguro do gateway é
              carregado neste espaço — nenhum dado de cartão passa pela loja.
            </p>
          </div>
          <section aria-labelledby="antes-de-finalizar" className="mt-6 rounded-[16px] border border-ink/10 px-5 pt-5">
            <h3 id="antes-de-finalizar" className="text-[15px] font-[600]">
              Antes de finalizar: condições desta compra
            </h3>
            <CondicoesCompra variante="compacta" novaAba className="mt-1" />
          </section>
          <label className="mt-5 flex cursor-pointer items-start gap-3 text-[14px] leading-relaxed">
            <input
              type="checkbox"
              name="aceite"
              checked={aceite}
              onChange={(e) => setAceite(e.target.checked)}
              aria-describedby="aceite-privacidade"
              className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[var(--color-ink)]"
            />
            <span>
              Li e aceito os{" "}
              <Link href="/termos-de-uso" target="_blank" rel="noopener" className="font-[560] underline underline-offset-4 hover:text-signal">
                Termos de Uso<span className="sr-only"> (abre em nova aba)</span>
              </Link>{" "}
              e as condições desta compra.
            </span>
          </label>
          <p id="aceite-privacidade" className="mt-2 pl-8 text-[12px] leading-relaxed text-steel">
            Seus dados são tratados conforme a{" "}
            <Link href="/politica-de-privacidade" target="_blank" rel="noopener" className="underline underline-offset-4 hover:text-ink">
              Política de Privacidade<span className="sr-only"> (abre em nova aba)</span>
            </Link>
            .
          </p>
          <Button size="lg" className="mt-6 w-full sm:w-auto" disabled={!LOJA.pagamentosAtivos || !aceite || demo || unpriced} aria-describedby="pagamento-aviso">
            Finalizar pedido
          </Button>
          <p id="pagamento-aviso" className="mt-3 text-[12px] leading-relaxed text-steel">
            {demo
              ? "Itens de demonstração não podem ser comprados. "
              : unpriced
                ? "Há itens sem preço definido na sacola. "
                : ""}
            Pagamentos ainda não estão ativos: nenhum pedido é criado e nenhuma cobrança é feita.
          </p>
        </Step>
      </div>

      <aside aria-labelledby="resumo" className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-[22px] bg-mist p-5 md:p-7">
          <h2 id="resumo" className="flex items-baseline justify-between text-[16px] font-[600]">
            Resumo do pedido <span className="tabular text-[13px] font-[400] text-steel">{count} {count === 1 ? "item" : "itens"}</span>
          </h2>
          <ul className="mt-5 divide-y divide-ink/10">
            {lines.map((l) => (
              <li key={l.key} className="flex gap-4 py-4">
                <div className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-[12px] bg-paper text-silver">
                  {l.image ? <Image src={l.image} alt="" fill sizes="64px" className="object-contain p-1.5" /> : <IconGlasses size={30} strokeWidth={1} />}
                  <span className="tabular absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[10px] text-paper">{l.qty}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="label text-[9px] text-steel">{l.brand}</p>
                  <Link href={`/produto/${l.slug}`} className="block truncate text-[14px] font-[560] hover:underline">
                    {l.name}
                  </Link>
                  {l.colorName && <p className="text-[12px] text-steel">{l.colorName}</p>}
                  {l.demo && <p className="label mt-1 text-[9px] text-signal">Demonstração</p>}
                </div>
                <p className="tabular text-[13px] font-[600]">{l.unitPrice == null ? "—" : formatPrice(l.unitPrice * l.qty)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-2 space-y-2 border-t border-ink/10 pt-4 text-[14px]">
            <div className="flex justify-between">
              <dt className="text-steel">Subtotal</dt>
              <dd className="tabular">{unpriced && subtotal === 0 ? "A definir" : formatPrice(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-steel">Entrega</dt>
              <dd>Calculada após integração</dd>
            </div>
            <div className="flex justify-between border-t border-ink/10 pt-3 text-[16px] font-[600]">
              <dt>Total</dt>
              <dd className="tabular">{unpriced ? "A definir" : `${formatPrice(subtotal)} + entrega`}</dd>
            </div>
          </dl>
          {unpriced && <p className="mt-3 text-[12px] leading-relaxed text-steel">Itens sem preço definido não entram no subtotal.</p>}
        </div>
      </aside>
    </div>
  );
}
