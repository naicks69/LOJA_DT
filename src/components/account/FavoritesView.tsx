"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/types/catalog";
import { useFavorites } from "@/store/favorites";
import { useUI } from "@/store/ui";
import { demoProducts } from "@/data/demo";
import { ehRespostaProdutos, emPartes, type RespostaProdutos } from "@/lib/catalogo-api";
import { requisitar } from "@/lib/rede/requisicao";
import { ProductCard } from "@/components/product/ProductCard";
import { ButtonLink, Button } from "@/components/ui/Button";
import { IconHeart } from "@/components/icons/Icons";

const ALTURA_MINIMA = "min-h-[70svh]";
const DEMONSTRACAO = new Map(demoProducts.map((p) => [p.slug, p]));

/**
 * Os favoritos guardam só o endereço de cada produto; os dados atuais (preço, disponibilidade, fotos)
 * vêm do servidor (/api/catalogo/produtos), em partes de até 50. Assim o catálogo não vai inteiro para o
 * navegador e o favorito mostra sempre o produto como ele está hoje. `null` = não existe mais no catálogo.
 */
function useProdutosFavoritos(slugs: string[], ativo: boolean) {
  const [carregados, setCarregados] = useState<Record<string, Product | null>>({});
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const faltando = slugs.filter((s) => !DEMONSTRACAO.has(s) && !(s in carregados));
  const chave = faltando.join(",");

  useEffect(() => {
    if (!ativo || !chave) return;
    const pedidos = chave.split(",");
    const ctrl = new AbortController();
    setFalhou(false);
    Promise.all(
      emPartes(pedidos).map((parte) =>
        requisitar<RespostaProdutos>(`/api/catalogo/produtos?slugs=${parte.map(encodeURIComponent).join(",")}`, { validar: ehRespostaProdutos, sinal: ctrl.signal }),
      ),
    ).then((respostas) => {
      if (ctrl.signal.aborted) return;
      if (!respostas.every((r) => r.ok)) return setFalhou(true);
      const achados = new Map(respostas.flatMap((r) => (r.ok ? r.dados.produtos : [])).map((p) => [p.slug, p]));
      setCarregados((atual) => ({ ...atual, ...Object.fromEntries(pedidos.map((s) => [s, achados.get(s) ?? null])) }));
    });
    return () => ctrl.abort();
  }, [ativo, chave, tentativa]);

  const itens = slugs.map((s) => DEMONSTRACAO.get(s) ?? carregados[s]).filter((p): p is Product => !!p);
  return { itens, carregando: !!chave && !falhou, falhou: !!chave && falhou, tentarDeNovo: () => setTentativa((n) => n + 1) };
}

export function FavoritesView() {
  const slugs = useFavorites((s) => s.slugs);
  const clear = useFavorites((s) => s.clear);
  const hydrated = useUI((s) => s.hydrated);
  const { itens: items, carregando, falhou, tentarDeNovo } = useProdutosFavoritos(slugs, hydrated);

  // Mesma altura mínima e `key` própria em cada estado (carregando, vazia, com itens): a troca não
  // empurra o rodapé nem conta como deslocamento de layout.
  if (!hydrated || (carregando && !items.length)) {
    return (
      <div key="carregando" className={`${ALTURA_MINIMA} grid grid-cols-2 content-start gap-4 md:grid-cols-4`} aria-busy="true" aria-label="Carregando os favoritos">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="aspect-[4/3.6] animate-pulse rounded-[18px] bg-mist" />
        ))}
      </div>
    );
  }

  if (falhou && !items.length) {
    return (
      <div key="falha" role="alert" className={`${ALTURA_MINIMA} flex flex-col items-start justify-center gap-5 rounded-[22px] bg-mist p-8 md:p-12`}>
        <p className="destaque font-[600] tracking-[-0.04em] text-[clamp(1.8rem,3.4vw,2.6rem)] leading-none">Não foi possível carregar seus favoritos agora.</p>
        <p className="max-w-[46ch] text-[15px] leading-relaxed text-graphite">A lista continua salva neste navegador. Confira a conexão e tente de novo.</p>
        <Button onClick={tentarDeNovo}>Tentar novamente</Button>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div key="vazia" className={`${ALTURA_MINIMA} flex flex-col items-start justify-center gap-5 rounded-[22px] bg-mist p-8 md:p-12`}>
        <span className="grid h-14 w-14 place-items-center rounded-full bg-paper text-signal">
          <IconHeart size={24} />
        </span>
        <p className="destaque font-[600] tracking-[-0.04em] text-[clamp(2rem,4vw,3rem)] leading-none">Sua lista está vazia.</p>
        <p className="max-w-[46ch] text-[15px] leading-relaxed text-graphite">
          Toque no coração de qualquer armação para salvá-la aqui. Os favoritos ficam guardados neste navegador.
        </p>
        <ButtonLink href="/armacoes">Explorar armações</ButtonLink>
      </div>
    );
  }

  return (
    <div key="itens" className={ALTURA_MINIMA}>
      <div className="mb-8 flex items-center justify-between gap-4 border-b border-ink/10 pb-4">
        <p className="text-[14px] text-steel" aria-live="polite">
          {items.length} {items.length === 1 ? "item salvo" : "itens salvos"} neste navegador
          {falhou && (
            <>
              {" · "}
              <button type="button" onClick={tentarDeNovo} className="link-line font-[560] text-ink">
                alguns não carregaram: tentar de novo
              </button>
            </>
          )}
        </p>
        <Button variant="ghost" size="sm" onClick={clear}>
          Limpar lista
        </Button>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
        {items.map((p) => (
          <li key={p.slug}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </div>
  );
}
