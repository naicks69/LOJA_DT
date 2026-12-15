import { Hero } from "@/components/home/Hero";
import { MonochromeSection } from "@/components/home/MonochromeSection";
import { BrandRail } from "@/components/home/BrandRail";
import { MotionInterlude } from "@/components/home/MotionInterlude";
import { LaunchShowcase } from "@/components/home/LaunchShowcase";
import { TinaNews } from "@/components/home/TinaNews";
import { Reveal, RevealWords } from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { Smile } from "@/components/brand/Logo";
import { brands } from "@/data/brands";
import { CONTACT, SITE } from "@/lib/site";
import { pageMetadata } from "@/lib/seo";
import { jsonLdSeguro } from "@/lib/seguranca/cabecalhos";
import { LimiteDeErro } from "@/components/estabilidade/LimiteDeErro";

export const metadata = pageMetadata({ description: SITE.description, path: "/" });

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE.url}/#org`,
      name: "DT Log",
      url: SITE.url,
      logo: `${SITE.url}/icones/icone-512.png`,
      brand: brands.map((b) => ({ "@type": "Brand", name: b.name })),
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer service",
        telephone: "+55-11-91565-2523",
        email: CONTACT.email,
        availableLanguage: "pt-BR",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE.url}/#site`,
      url: SITE.url,
      name: "DT Log",
      inLanguage: "pt-BR",
      publisher: { "@id": `${SITE.url}/#org` },
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE.url}/armacoes?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

/** Regera a cada hora, para as Novidades (agendadas/vencidas) se atualizarem sem novo deploy. */
export const revalidate = 3600;

/** Ordem da experiência: impacto → tecnologia → marcas → destaques (mais vendidas) → novidades → compra. */
export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(jsonLd) }} />
      {/* Cada seção interativa tem o próprio limite de erro: se uma quebrar, só ela vira aviso. */}
      <LimiteDeErro nome="inicio-filme" titulo="Filme de abertura">
        <Hero />
      </LimiteDeErro>
      <LimiteDeErro nome="inicio-fotossensivel" titulo="Coleção Fotossensível">
        <MonochromeSection />
      </LimiteDeErro>
      <LimiteDeErro nome="inicio-marcas" titulo="Marcas">
        <BrandRail />
      </LimiteDeErro>
      <LimiteDeErro nome="inicio-interludio" silencioso>
        <MotionInterlude />
      </LimiteDeErro>
      <LimiteDeErro nome="inicio-destaques" titulo="Destaques">
        <LaunchShowcase kind="destaques" />
      </LimiteDeErro>
      <LimiteDeErro nome="inicio-novidades" titulo="Novidades da Tina">
        <TinaNews />
      </LimiteDeErro>

      <section aria-labelledby="final-title" className="relative overflow-hidden bg-paper py-20 md:py-24">
        <div className="container-dt flex flex-col items-center text-center">
          <Reveal>
            <Smile className="h-6 w-16 text-ink" />
          </Reveal>
          <RevealWords
            id="final-title"
            text="Encontre a armação que é a sua cara."
            accent={["sua", "cara"]}
            className="stretch-semi mt-8 max-w-[16ch] text-[clamp(2.4rem,6.4vw,6rem)] font-[600] leading-[0.94] tracking-[-0.045em]"
          />
          <Reveal delay={0.2} className="mt-10 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/armacoes" size="lg">
              Explorar o catálogo
            </ButtonLink>
            <ButtonLink href="/marcas" variant="outline" size="lg">
              Conhecer as marcas
            </ButtonLink>
          </Reveal>
        </div>
      </section>
    </>
  );
}
