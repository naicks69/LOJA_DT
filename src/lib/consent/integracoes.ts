import type { CategoriaOpcional } from "./config.ts";
import type { Escolhas } from "./registro.ts";

/**
 * Ferramentas opcionais (análise, pixels, publicidade). Cada uma declara a categoria de consentimento de
 * que depende e só é carregada pelo `ConsentScripts` depois que a pessoa libera essa categoria. Nenhum
 * script delas vai no HTML inicial.
 *
 * Para adicionar uma ferramenta nova: inclua um item em `CATALOGO`, com categoria, finalidade, cookies e
 * duração (a Política de Cookies lista tudo automaticamente), e aumente VERSAO_POLITICA em config.ts para
 * pedir a escolha de novo.
 *
 * Hoje nenhuma está ativa: as definições do Google Analytics 4 e do Meta Pixel ficam prontas, mas só
 * existem quando o ID correspondente é configurado no ambiente (NEXT_PUBLIC_GA4_ID, NEXT_PUBLIC_META_PIXEL_ID).
 */
export interface CookieDeclarado {
  nome: string;
  duracao: string;
}

export interface Integracao {
  id: string;
  nome: string;
  fornecedor: string;
  categoria: CategoriaOpcional;
  finalidade: string;
  cookies: CookieDeclarado[];
  /** Nomes ou prefixos (terminados em "*") de cookies a apagar quando a pessoa revoga a categoria. */
  apagarAoRevogar: string[];
  /** Política de privacidade do fornecedor. */
  politica: string;
  scripts: { id: string; src?: string; codigo?: string }[];
  /** Chamado a cada troca de página no site (navegação sem recarregar). */
  aoNavegar?: (url: string) => void;
}

// IDs entram em código inline: aceitar só o formato esperado evita injeção por configuração errada.
const GA4_ID = /^G-[A-Z0-9]{4,20}$/.test(process.env.NEXT_PUBLIC_GA4_ID ?? "") ? process.env.NEXT_PUBLIC_GA4_ID! : null;
const META_ID = /^\d{6,20}$/.test(process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "") ? process.env.NEXT_PUBLIC_META_PIXEL_ID! : null;

type Win = Window & { fbq?: (...args: unknown[]) => void };

const CATALOGO: (Integracao | null)[] = [
  GA4_ID
    ? {
        id: "ga4",
        nome: "Google Analytics 4",
        fornecedor: "Google",
        categoria: "analise",
        finalidade: "Estatísticas de uso do site: páginas vistas, origem das visitas e desempenho.",
        cookies: [
          { nome: "_ga", duracao: "2 anos" },
          { nome: `_ga_${GA4_ID.slice(2)}`, duracao: "2 anos" },
        ],
        apagarAoRevogar: ["_ga", "_ga_*", "_gid"],
        politica: "https://policies.google.com/privacy",
        scripts: [
          { id: "ga4-lib", src: `https://www.googletagmanager.com/gtag/js?id=${GA4_ID}` },
          {
            id: "ga4-init",
            // Só roda depois do consentimento de análise; anúncios continuam negados nesta ferramenta.
            codigo: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});gtag('js',new Date());gtag('config','${GA4_ID}');`,
          },
        ],
      }
    : null,
  META_ID
    ? {
        id: "meta-pixel",
        nome: "Meta Pixel",
        fornecedor: "Meta (Facebook e Instagram)",
        categoria: "marketing",
        finalidade: "Medir visitas vindas de anúncios no Facebook e no Instagram e mostrar anúncios da DT Log nessas redes.",
        cookies: [
          { nome: "_fbp", duracao: "3 meses" },
          { nome: "_fbc", duracao: "3 meses" },
        ],
        apagarAoRevogar: ["_fbp", "_fbc"],
        politica: "https://www.facebook.com/privacy/policy/",
        scripts: [
          {
            id: "meta-pixel-init",
            codigo: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_ID}');fbq('track','PageView');`,
          },
        ],
        aoNavegar: () => (window as Win).fbq?.("track", "PageView"),
      }
    : null,
];

/** Ferramentas configuradas neste ambiente (as que podem rodar mediante consentimento). */
export const INTEGRACOES: Integracao[] = CATALOGO.filter((i): i is Integracao => i !== null);

export function integracoesDa(categoria: CategoriaOpcional, lista: Integracao[] = INTEGRACOES): Integracao[] {
  return lista.filter((i) => i.categoria === categoria);
}

/** Ferramentas que podem rodar com as escolhas dadas. Sem escolha (ou recusa), a lista é vazia. */
export function integracoesPermitidas(escolhas: Escolhas, lista: Integracao[] = INTEGRACOES): Integracao[] {
  return lista.filter((i) => escolhas[i.categoria] === true);
}

/** Apaga, no navegador, os cookies das ferramentas cujas categorias foram revogadas. */
export function apagarCookies(padroes: string[]): string[] {
  if (typeof document === "undefined" || !padroes.length) return [];
  const nomes = document.cookie
    .split(";")
    .map((c) => c.split("=")[0]?.trim())
    .filter((n): n is string => !!n);
  const alvo = nomes.filter((n) => padroes.some((p) => (p.endsWith("*") ? n.startsWith(p.slice(0, -1)) : n === p)));
  // Cookies de terceiros podem ter sido gravados no domínio atual ou em domínios-pai: tenta todos.
  const partes = location.hostname.split(".");
  const dominios = ["", ...partes.map((_, i) => partes.slice(i).join(".")).filter((d) => d.includes("."))];
  for (const nome of alvo) {
    for (const d of dominios) {
      const dom = d ? `; domain=${d}` : "";
      document.cookie = `${nome}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${dom}`;
      if (d) document.cookie = `${nome}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.${d}`;
    }
  }
  return alvo;
}
