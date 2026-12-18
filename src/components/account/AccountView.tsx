"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Field } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { IconLock } from "@/components/icons/Icons";
import { AtalhosDaConta } from "./AtalhosDaConta";
import { LIMITES, validarConta } from "@/lib/formularios";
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

  // Link direto para a aba de cadastro: /conta?aba=criar (ex.: vindo de um aplicativo externo).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("aba") === "criar") setTab("criar");
  }, []);

  const validate = (ev: FormEvent) => {
    ev.preventDefault();
    const e = validarConta({ nome, email, senha }, tab) as Record<string, string>;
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
                  <Field label="Nome completo" autoComplete="name" maxLength={LIMITES.nome} value={nome} onChange={(e) => setNome(e.target.value)} error={errors.nome} required />
                </motion.div>
              )}
            </AnimatePresence>
            <Field label="E-mail" type="email" autoComplete="email" maxLength={LIMITES.email} value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} required />
            <Field
              label="Senha"
              type="password"
              autoComplete={tab === "entrar" ? "current-password" : "new-password"}
              maxLength={LIMITES.senhaMax}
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

      <AtalhosDaConta>
        <div className="rounded-[18px] border border-dashed border-ink/15 p-5">
          <p className="text-[15px] font-[600]">Pedidos</p>
          <p className="mt-1 text-[12px] leading-relaxed text-steel">O histórico de pedidos aparece aqui depois que a conta e os pagamentos forem ativados.</p>
        </div>
      </AtalhosDaConta>
    </div>
  );
}
