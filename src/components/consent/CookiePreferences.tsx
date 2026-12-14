"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Switch } from "./Switch";
import { CATEGORIAS, type CategoriaOpcional } from "@/lib/consent/config";
import { ARMAZENAMENTO_ESSENCIAL } from "@/lib/consent/armazenamento";
import { integracoesDa } from "@/lib/consent/integracoes";
import { ROTULO_METODO, type Escolhas } from "@/lib/consent/registro";
import { useConsent } from "@/store/consent";

const dataHora = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

const btnDuplo = "h-auto min-h-12 px-3 py-2 text-[13px] leading-[1.15] sm:text-[14px]";

/** Painel de preferências: três categorias, opcionais começam desligadas (sem pré-seleção). */
export function CookiePreferences() {
  const aberto = useConsent((s) => s.painelAberto);
  const escolhas = useConsent((s) => s.escolhas);
  const registro = useConsent((s) => s.registro);
  const pendente = useConsent((s) => s.pendente);
  const { decidir, aceitarTodos, recusar, fecharPainel } = useConsent.getState();
  const [rascunho, setRascunho] = useState<Escolhas>(escolhas);

  // Ao abrir, parte do que vale agora (na primeira visita: tudo opcional desligado).
  useEffect(() => {
    if (aberto) setRascunho(escolhas);
  }, [aberto, escolhas]);

  const set = (k: CategoriaOpcional, v: boolean) => setRascunho((r) => ({ ...r, [k]: v }));

  return (
    <BottomSheet
      open={aberto}
      onClose={fecharPainel}
      title="Preferências de cookies"
      description="Escolha o que o site pode usar. Você pode mudar isso quando quiser pelo rodapé."
      closeLabel="Fechar preferências de cookies"
      footer={
        <div className="grid gap-2">
          <Button size="lg" className="w-full" onClick={() => decidir(rascunho, "personalizado")}>
            Salvar minhas escolhas
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className={btnDuplo} onClick={recusar}>
              Recusar não essenciais
            </Button>
            <Button variant="outline" className={btnDuplo} onClick={aceitarTodos}>
              Aceitar todos
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3 py-5">
        {CATEGORIAS.map((cat) => {
          const tituloId = `cookies-cat-${cat.id}`;
          const descId = `${tituloId}-desc`;
          const ferramentas = cat.id === "necessarios" ? [] : integracoesDa(cat.id);
          return (
            <section key={cat.id} aria-labelledby={tituloId} className="rounded-[18px] border border-ink/10 p-4">
              <div className="flex items-center justify-between gap-4">
                <h3 id={tituloId} className="text-[15px] font-[600]">
                  {cat.titulo}
                </h3>
                {cat.id === "necessarios" ? (
                  <span className="label shrink-0 rounded-full bg-mist px-3 py-2 text-graphite">Sempre ativos</span>
                ) : (
                  <Switch checked={rascunho[cat.id]} onChange={(v) => set(cat.id as CategoriaOpcional, v)} labelledBy={tituloId} describedBy={descId} />
                )}
              </div>
              <p id={descId} className="mt-2 text-[13px] leading-relaxed text-graphite">
                {cat.descricao}
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-steel">
                {cat.id === "necessarios"
                  ? `Itens: ${ARMAZENAMENTO_ESSENCIAL.map((i) => i.nome).join(", ")}.`
                  : ferramentas.length
                    ? `Ferramentas: ${ferramentas.map((f) => `${f.nome} (${f.fornecedor})`).join(", ")}.`
                    : "Nenhuma ferramenta desta categoria está ativa no site no momento."}
              </p>
            </section>
          );
        })}
        <p className="px-1 text-[12px] leading-relaxed text-steel">
          {registro && !pendente
            ? `Escolha atual registrada em ${dataHora(registro.atualizadoEm)} · ${ROTULO_METODO[registro.metodo]}. `
            : "Você ainda não fez uma escolha. "}
          Detalhes na{" "}
          <Link href="/politica-de-cookies" onClick={fecharPainel} className="underline underline-offset-4 hover:text-ink">
            Política de Cookies
          </Link>
          .
        </p>
      </div>
    </BottomSheet>
  );
}
