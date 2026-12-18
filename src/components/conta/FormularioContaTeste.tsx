"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import { cnpjValido, mascararCnpj, normalizarCnpj } from "@/lib/conta/cnpj";
import { recarregarLoja } from "@/store/loja";

type Aba = "entrar" | "criar";

const MINIMO_SENHA = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Mensagem para cada resposta de erro do login (src/lib/conta/auth.ts). Nunca diz que deu certo quando não deu. */
export function mensagemDeErro(status: number, codigo: string | undefined): string {
  if (status === 429 || codigo === "MUITAS_TENTATIVAS") return "Muitas tentativas. Espere alguns minutos e tente de novo.";
  switch (codigo) {
    case "EMAIL_FORA_DO_TESTE":
      return "Este e-mail não está liberado para o teste.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Já existe uma conta com este e-mail. Use a aba Entrar.";
    case "INVALID_EMAIL_OR_PASSWORD":
      return "E-mail ou senha incorretos.";
    case "PASSWORD_TOO_SHORT":
      return `A senha precisa de pelo menos ${MINIMO_SENHA} caracteres.`;
    case "PASSWORD_TOO_LONG":
      return "A senha está longa demais.";
    case "INVALID_EMAIL":
      return "Confira o e-mail.";
    case "DADOS_INVALIDOS":
      return "Preencha seu nome e o nome da loja.";
    case "CNPJ_OBRIGATORIO":
      return "Informe o CNPJ da loja. Só a conta de administrador pode ficar sem CNPJ.";
    case "CNPJ_INVALIDO":
      return "Confira o CNPJ: os dígitos não batem.";
  }
  if (status === 404) return "O teste da conta não está ligado agora.";
  return "Não deu certo agora. Tente de novo em instantes.";
}

/** Entrar ou criar a conta de teste. Envia para /api/auth e, se der certo, recarrega a página. */
export function FormularioContaTeste({ abaInicial = "entrar" }: { abaInicial?: Aba }) {
  const router = useRouter();
  const [aba, setAba] = useState<Aba>(abaInicial);
  const [nome, setNome] = useState("");
  const [loja, setLoja] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [falha, setFalha] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const trocar = (a: Aba) => {
    setAba(a);
    setErros({});
    setFalha(null);
  };

  const enviar = async (ev: FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (aba === "criar" && nome.trim().length < 2) e.nome = "Escreva seu nome.";
    if (aba === "criar" && loja.trim().length < 2) e.loja = "Escreva o nome da loja.";
    if (aba === "criar" && cnpj.trim() && !cnpjValido(cnpj)) e.cnpj = "Confira o CNPJ: os dígitos não batem.";
    if (!EMAIL.test(email.trim())) e.email = "Confira o e-mail.";
    if (aba === "criar" ? senha.length < MINIMO_SENHA : !senha) e.senha = aba === "criar" ? `Mínimo de ${MINIMO_SENHA} caracteres.` : "Escreva a senha.";
    setErros(e);
    setFalha(null);
    if (Object.keys(e).length) return;

    setEnviando(true);
    try {
      const corpo =
        aba === "criar"
          ? { name: nome.trim(), loja: loja.trim(), email: email.trim(), password: senha, ...(cnpj.trim() ? { cnpj: normalizarCnpj(cnpj) } : {}) }
          : { email: email.trim(), password: senha, rememberMe: true };
      const r = await fetch(`/api/auth/${aba === "criar" ? "sign-up" : "sign-in"}/email`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(corpo),
        credentials: "same-origin",
      });
      if (r.ok) {
        setSenha("");
        router.refresh();
        void recarregarLoja();
        return;
      }
      const dados = (await r.json().catch(() => null)) as { code?: string } | null;
      setFalha(mensagemDeErro(r.status, dados?.code));
    } catch {
      setFalha("Sem conexão com o site. Confira a internet e tente de novo.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="max-w-xl">
      <div role="tablist" aria-label="Acesso à conta de teste" className="inline-flex rounded-full bg-mist p-1">
        {(["entrar", "criar"] as Aba[]).map((a) => (
          <button
            key={a}
            role="tab"
            type="button"
            aria-selected={aba === a}
            aria-controls="conta-teste-painel"
            id={`conta-teste-${a}`}
            onClick={() => trocar(a)}
            className={cn("h-11 rounded-full px-6 text-[14px] font-[560] transition-colors", aba === a ? "bg-ink text-paper" : "text-graphite")}
          >
            {a === "entrar" ? "Entrar" : "Criar conta"}
          </button>
        ))}
      </div>

      <div id="conta-teste-painel" role="tabpanel" aria-labelledby={`conta-teste-${aba}`} className="mt-8">
        <form noValidate onSubmit={enviar} className="grid gap-4">
          {aba === "criar" && (
            <>
              <Field label="Seu nome" autoComplete="name" maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} error={erros.nome} required />
              <Field label="Nome da loja" autoComplete="organization" maxLength={120} value={loja} onChange={(e) => setLoja(e.target.value)} error={erros.loja} required />
              <Field
                label="CNPJ da loja"
                autoComplete="off"
                autoCapitalize="characters"
                maxLength={18}
                value={cnpj}
                onChange={(e) => setCnpj(mascararCnpj(e.target.value))}
                error={erros.cnpj}
                hint="Só compra loja com CNPJ. A conta de administrador pode deixar em branco."
              />
            </>
          )}
          <Field label="E-mail" type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} error={erros.email} required />
          <Field
            label="Senha"
            type="password"
            autoComplete={aba === "entrar" ? "current-password" : "new-password"}
            maxLength={128}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            error={erros.senha}
            hint={aba === "criar" ? `Mínimo de ${MINIMO_SENHA} caracteres. Guarde-a bem: ainda não há "esqueci a senha".` : undefined}
            required
          />
          <Button type="submit" size="lg" className="mt-2" disabled={enviando} aria-describedby={falha ? "conta-teste-falha" : undefined}>
            {enviando ? "Enviando…" : aba === "entrar" ? "Entrar" : "Criar conta de teste"}
          </Button>
          {falha && (
            <p id="conta-teste-falha" role="alert" className="text-[14px] text-signal">
              {falha}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

/** Botão Sair: encerra a sessão no servidor e recarrega a página. */
export function BotaoSair() {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState(false);
  const sair = async () => {
    setEnviando(true);
    setFalha(false);
    try {
      const r = await fetch("/api/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}", credentials: "same-origin" });
      if (!r.ok) throw new Error(String(r.status));
      router.refresh();
      void recarregarLoja();
    } catch {
      setFalha(true);
    } finally {
      setEnviando(false);
    }
  };
  return (
    <div>
      <Button variant="outline" onClick={sair} disabled={enviando}>
        {enviando ? "Saindo…" : "Sair"}
      </Button>
      {falha && (
        <p role="alert" className="mt-2 text-[13px] text-signal">
          Não deu para sair agora. Tente de novo.
        </p>
      )}
    </div>
  );
}
