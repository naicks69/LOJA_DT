"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Field } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { IconBag, IconHeart, IconLock } from "@/components/icons/Icons";
import { useFavorites } from "@/store/favorites";
import { useCart, cartCount } from "@/store/cart";
import { useUI } from "@/store/ui";
import { isValidEmail } from "@/lib/masks";
import { cn } from "@/lib/cn";

type Tab = "entrar" | "criar";

/**
 * Conta do cliente — estrutura. O login depende da plataforma/autenticação
 * escolhida na fase de integração; até lá o envio fica desativado e explicado.
 */
export function AccountView() {
  const [tab, setTab] = useState<Tab>("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [nome, setNome] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const favs = useFavorites((s) => s.slugs.length);
  const items = useCart((s) => cartCount(s.lines));
  const hydrated = useUI((s) => s.hydrated);
  const setCart = useUI((s) => s.setCart);

  // Link direto para a aba de cadastro: /conta?aba=criar (ex.: vindo de um aplicativo externo).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("aba") === "criar") setTab("criar");
  }, []);

  const validate = (ev: FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (tab === "criar" && nome.trim().split(/\s+/).length < 2) e.nome = "Informe nome e sobrenome.";
    if (!isValidEmail(email)) e.email = "Informe um e-mail válido.";
    if (senha.length < 8) e.senha = "A senha precisa ter pelo menos 8 caracteres.";
    setErrors(e);
    setChecked(Object.keys(e).length === 0);
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-16">
      <div className="max-w-xl">
        <div role="tablist" aria-label="Acesso" className="relative inline-flex rounded-full bg-mist p-1">
          {(["entrar", "criar"] as Tab[]).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              aria-controls="conta-painel"
              id={`conta-tab-${t}`}
              onClick={() => {
                setTab(t);
                setErrors({});
                setChecked(false);
              }}
              className={cn("relative h-11 rounded-full px-6 text-[14px] font-[560] transition-colors", tab === t ? "text-paper" : "text-graphite")}
            >
              {tab === t && <motion.span layoutId="conta-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
              <span className="relative">{t === "entrar" ? "Entrar" : "Criar conta"}</span>
            </button>
          ))}
        </div>

        <div id="conta-painel" role="tabpanel" aria-labelledby={`conta-tab-${tab}`} className="mt-8">
          <form noValidate onSubmit={validate} className="grid gap-4">
            <AnimatePresence initial={false}>
              {tab === "criar" && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <Field label="Nome completo" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} error={errors.nome} required />
                </motion.div>
              )}
            </AnimatePresence>
            <Field label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} required />
            <Field
              label="Senha"
              type="password"
              autoComplete={tab === "entrar" ? "current-password" : "new-password"}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              error={errors.senha}
              hint={tab === "criar" ? "Mínimo de 8 caracteres." : undefined}
              required
            />
            <Button type="submit" size="lg" variant="outline" className="mt-2">
              Verificar dados
            </Button>
          </form>
          <div role="status" className="mt-5 flex gap-3 rounded-[16px] bg-mist p-4 text-[13px] leading-relaxed text-graphite">
            <IconLock size={18} className="mt-0.5 shrink-0" />
            <p>
              {checked ? <strong className="font-[600] text-ink">Dados válidos. </strong> : null}
              O acesso de clientes será ativado na integração com a plataforma da loja. Nesta versão nenhum dado é enviado
              ou guardado e nenhuma conta é criada.
            </p>
          </div>
        </div>
      </div>

      <aside aria-label="Atalhos" className="space-y-3">
        <Link href="/favoritos" className="group/a flex items-center gap-4 rounded-[18px] border border-ink/10 p-5 transition-colors hover:border-ink">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-mist text-signal">
            <IconHeart size={20} />
          </span>
          <span className="flex-1">
            <span className="block text-[15px] font-[600]">Favoritos</span>
            <span className="block text-[12px] text-steel">{hydrated ? `${favs} ${favs === 1 ? "item salvo" : "itens salvos"}` : "…"} neste navegador</span>
          </span>
        </Link>
        <button type="button" onClick={() => setCart(true)} className="flex w-full items-center gap-4 rounded-[18px] border border-ink/10 p-5 text-left transition-colors hover:border-ink">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-mist">
            <IconBag size={20} />
          </span>
          <span className="flex-1">
            <span className="block text-[15px] font-[600]">Sacola</span>
            <span className="block text-[12px] text-steel">{hydrated ? `${items} ${items === 1 ? "item" : "itens"}` : "…"}</span>
          </span>
        </button>
        <div className="rounded-[18px] border border-dashed border-ink/15 p-5">
          <p className="text-[15px] font-[600]">Pedidos</p>
          <p className="mt-1 text-[12px] leading-relaxed text-steel">O histórico de pedidos aparece aqui depois que a conta e os pagamentos forem ativados.</p>
        </div>
      </aside>
    </div>
  );
}
