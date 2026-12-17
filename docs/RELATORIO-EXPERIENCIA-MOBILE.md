# Relatório — Recursos de experiência mobile (2026-12-14)

Pedido: favicon e identidade, Open Graph, puxar para atualizar, links diretos (deep links) e painéis
inferiores (bottom sheets), com testes em vários tamanhos de tela, respeito a "reduzir movimento",
sem bibliotecas novas e sem produtos fictícios.

Nenhuma biblioteca foi adicionada ao site. Tudo usa o que já existia: Next.js, React, `motion` e
`zustand`. O Playwright, que já vinha instalado na máquina, só foi usado para gerar ícones e imagens
e para os testes.

> **Sobre o nome:** a loja é **DT Log**; "DT EYEWEAR" é uma das 17 marcas do catálogo. O logo usado é
> o oficial DT LOG que a DT Log enviou em 14/12 (`logo_dt_log_2.rar`).

---

## 1. Favicon e identidade visual

**O que foi feito**
- **Logo oficial vetorizado sem redesenho.** A origem é o arquivo enviado (`02.png`, 1080×1350). Ele
  foi traçado contorno por contorno (potrace) em duas partes, letras e sorriso, para o site poder
  pintar cada uma.
  - Fidelidade: menos de 1% de diferença em pixels em relação ao original.
  - Tamanho: 2,8 KB.
  - O original foi preservado em `assets-originais/identidade/DT LOG - logo oficial 02.png`.
  - O logo anterior (`DT LOG - logo.jpg`) continua guardado.
- **O mesmo logo em todo lugar:** cabeçalho, menu do celular, rodapé, ícones e imagens de
  compartilhamento. Tudo em preto, como no arquivo original (o sorriso era vermelho na primeira
  versão e passou a preto a pedido da DT Log em 2026-12-14).
- **Ícones gerados a partir dele.** O logo inteiro foi só centralizado num quadrado branco:

  | Arquivo | Uso |
  |---|---|
  | `src/app/icon.svg` | Favicon vetorial (navegadores atuais) |
  | `src/app/favicon.ico` | 16, 32 e 48 px (navegadores antigos, Windows) |
  | `src/app/apple-icon.png` | 180 px, tela inicial do iPhone/iPad |
  | `public/icones/icone-192.png`, `icone-512.png` | Android (manifesto) |
  | `public/icones/icone-maskable-512.png` | Android com recorte redondo: logo dentro da área segura |

- **Manifesto do aplicativo** (`src/app/manifest.ts`):
  - nome "DT Log", tela cheia (`standalone`), cores e ícones;
  - atalhos no ícone (toque longo no Android): Armações, Marcas, Sacola e Conta.
- **Metadados para celular:**
  - `apple-touch-icon`;
  - `mobile-web-app-capable` e título "DT Log" na tela inicial do iPhone;
  - `theme-color` branco.

**Limites (honestos)**
- Em 16 px o logo inteiro (letras + sorriso) fica pequeno: é o tamanho da aba do navegador. Uma
  versão reduzida (por exemplo só "DT" com o sorriso) seria mais legível, mas isso é uma adaptação do
  logo e só deve ser feita com aprovação da DT Log.

Para refazer depois de um logo novo:

```bash
pip install potracer
npm run logo:vetorizar
npm run icones:gerar
npm run og:gerar
```

## 2. Open Graph (compartilhamento)

**O que foi feito**
- **Um padrão único** (`src/lib/seo.ts → pageMetadata`), em todas as páginas principais, com:
  - título;
  - descrição comercial (os textos que já existiam, sem informação nova inventada);
  - URL canônica e `og:url` iguais;
  - `og:site_name` "DT Log" e `og:locale` pt_BR;
  - `og:type`;
  - imagem 1200×630 com texto alternativo;
  - Twitter/X `summary_large_image`.
- **Título padrão do site:** "DT Log" (antes era "Armações em movimento"). É o nome que aparece
  no link da página inicial. O site usa somente o nome DT Log: a DT Log não tem mais relação com a
  distribuidora anterior (2026-12-14). A exceção é o rodapé do site, que continua igual a pedido da
  DT Log (e-mail e "© DT Log · Visão de Todos Distribuidora").
- **Imagem da página inicial:** a Tina acenando, com o slogan "Escolha a sua VDT com a Tina."
  (escolhido em 2026-12-17; antes era "Novidades com a Tina.") e "Lançamentos, promoções e as 17
  marcas da DT Log". Texto do link (descrição do site): "Qual VDT é a sua? Solar e clip-on de
  17 marcas, com lançamentos apresentados pela Tina." É também a imagem padrão de qualquer página sem imagem
  própria. A Tina aparece como já está no site, sem óculos.
- **24 imagens de compartilhamento** (`public/media/og/`), geradas por `scripts/gerar-og.ts` (logo DT LOG com 260 px de largura desde 2026-12-17; antes 168 px):
  - páginas: início, armações, marcas, Coleção Fotossensível, lançamentos, novidades e fornecedores;
  - uma para cada uma das 17 marcas.
- **Identidade das imagens:** fundo branco, logo oficial, rótulo com o ponto vermelho e título na
  Archivo. À direita vai uma **foto real que já está no site**, recortada sem distorcer.
- **Regras seguidas nas imagens:**
  - nada de foto genérica ou imagem gerada;
  - nenhum logotipo de fornecedor (a autorização ainda está pendente);
  - a Tina aparece só nas imagens da página inicial e de Novidades, sem óculos, como no site.
- **Produto:** usa a primeira foto real do produto. Sem foto ou item de demonstração: usa a imagem do
  catálogo, e a página fica `noindex`.
- **Notícia:** usa a foto da notícia ou a imagem de Novidades.

**Observação:** WhatsApp, Facebook e LinkedIn guardam a prévia de um link por um tempo. Um link já
compartilhado antes pode continuar com a prévia antiga até a rede atualizar. No Facebook dá para
forçar pelo "Sharing Debugger". No WhatsApp, acrescentar algo ao fim do link (por exemplo `?v=2`)
faz ele buscar a prévia nova.

## 3. Puxar para atualizar

**Onde funciona:**
- catálogo (`/armacoes`);
- marcas (`/marcas`, `/marcas/…`);
- lançamentos;
- novidades;
- Coleção Fotossensível.

**Onde fica de fora (de propósito):**
- página inicial, que tem o filme no topo;
- produto, sacola, checkout, conta e favoritos. Nelas uma atualização acidental poderia mexer em
  escolhas ou em informações comerciais.

**Como funciona** (`src/components/layout/PullToRefresh.tsx`)
- **Quando começa:** só no toque, com a página no topo e o gesto claramente para baixo.
- **Quando não dispara:**
  - gesto lateral (trilhos de marcas, teste da lente);
  - rolagem normal;
  - toque que começa num campo de texto ou controle deslizante;
  - painel, menu ou sacola abertos.
- **Indicador discreto:** um círculo branco que desce de trás do cabeçalho.
  - A seta vira para cima e fica vermelha no ponto de soltar.
  - Gira enquanto atualiza.
  - Com "reduzir movimento" ligado, não gira: mostra um ponto vermelho parado.
- **O que atualiza:** `router.refresh()` busca de novo os dados da página no servidor **sem
  recarregar a aplicação**.
- **O que não muda:** sacola, favoritos, filtros e ordenação da URL, posição e o que foi digitado.
  A sacola nunca é recarregada por esse gesto.
- **Puxar nativo do Chrome** (que recarrega a página inteira): fica desligado só nessas páginas.
- **Leitor de tela:** anuncia "Atualizando…" e depois "Conteúdo atualizado".

**Limite (honesto):** hoje o catálogo ainda não tem produtos cadastrados e o conteúdo dessas páginas é
publicado junto com o site. O gesto funciona e busca os dados de novo, mas o que aparece só muda
quando houver publicação nova ou quando a integração com a Tray estiver ligada.

## 4. Links diretos (deep links)

| Destino | Endereço |
|---|---|
| Página inicial | `/` |
| Categoria | `/armacoes?categoria=icon`, com filtros: `&cor=preto&ordem=nome` |
| Marcas / uma marca | `/marcas`, `/marcas/vdt-gold` |
| Coleções | `/colecao-fotossensivel`, `/lancamentos` |
| Produto | `/produto/<slug>` |
| **Sacola (nova)** | `/sacola`: a mesma sacola do painel lateral, em página própria |
| Conta do cliente | `/conta`, ou `/conta?aba=criar` para abrir direto em "Criar conta" |

**Preservação do destino:**
- Nenhum desses endereços redireciona para outro.
- Parâmetros de campanha (ex.: `utm_source=whatsapp`) são mantidos.
- O endereço antigo `/colecao-monocromatica` leva ao novo, com os parâmetros.

**Produtos futuros:** a página de produto passou a aceitar endereços criados depois da publicação
(`dynamicParams`). Um produto novo, quando vier do catálogo (ou da Tray), abre por link direto sem
novo deploy. Endereço inexistente continua indo para a página 404.
*Atualização de 2026-12-15 (auditoria de segurança):* a opção foi desligada. Cada endereço inventado
era montado e gravado em disco, e isso permitia encher o disco do servidor. Hoje o catálogo vem de um
arquivo do repositório, então nada mudou para quem visita. Veja docs/SEGURANCA.md.

**App instalado:** com o site adicionado à tela inicial no Android, um link aberto de outro aplicativo
leva a janela já aberta direto ao destino (`launch_handler`). No iPhone a Apple sempre abre links no
Safari ou no navegador do próprio app. Abrir direto num app instalado exigiria um aplicativo nativo
(Universal Links / App Links), que este projeto não tem.

**Sacola sem dados ainda:** antes de ler a sacola salva no aparelho, a página mostra um espaço
reservado, e não "sacola vazia" por engano.

## 5. Painéis inferiores (bottom sheets)

O componente novo é `src/components/ui/BottomSheet.tsx`. No celular ele sobe da base da tela; em telas
maiores aparece flutuando na base, centralizado.

| Função | Onde |
|---|---|
| Filtros | Catálogo no celular e tablet (antes era uma folha sem gesto; agora usa o componente único) |
| Ordenação e seleção de opções | Todo seletor do site (`Select`) no celular: ordenar o catálogo, estado (UF) no checkout. A partir de 768 px continua a lista flutuante de antes |
| Detalhes complementares | Produto, no celular: "Armação", "Lentes" e "Medidas" abrem em painel. A descrição continua aberta na página; no tablet e no computador seguem os acordeões |
| Ações rápidas | Produto, botão ao lado do favorito: Compartilhar (folha nativa do aparelho; sem ela, copia o link), Copiar link, Tirar dúvidas no WhatsApp (com nome e referência preenchidos), Salvar/remover dos favoritos, Ver sacola. Item de demonstração não oferece WhatsApp |

**Comportamento**
- **Animação:** abre e fecha em mola. Com "reduzir movimento", aparece e some sem deslizar.
- **Formas de fechar:**
  - arrastando a alça ou o título para baixo (um arraste curto volta ao lugar);
  - botão fechar;
  - tecla Esc;
  - toque no fundo.
- **Acessibilidade:**
  - `role="dialog"` e `aria-modal`, com título ligado ao painel;
  - foco preso dentro do painel, devolvido a quem abriu ao fechar;
  - fundo travado enquanto o painel está aberto.
- **Lista de opções:** é um grupo de opções (`radiogroup`), com setas, Home e End. O foco começa na
  opção marcada.
- **Rolagem:** o conteúdo rola normalmente. Só a alça e o título respondem ao gesto de arrastar, para
  não disputar com a rolagem.
- **Bordas da tela:** respeita a área segura (barra inferior do iPhone).

**Ajuste de layout ligado a isso:** na página de produto, os botões (ações e favorito) foram para a
linha da marca, acima do nome. Ao lado do nome, uma palavra longa somada aos dois botões estourava a
tela de 320 px.

---

## Arquivos

**Novos**
- `src/components/ui/BottomSheet.tsx` — painel inferior
- `src/components/product/ProductQuickActions.tsx` — ações rápidas do produto
- `src/components/layout/PullToRefresh.tsx` — puxar para atualizar
- `src/components/cart/CartContents.tsx` — peças da sacola (painel e página)
- `src/components/cart/CartPageView.tsx` e `src/app/sacola/page.tsx` — página `/sacola`
- `src/app/manifest.ts` — manifesto do aplicativo
- `src/lib/seo.ts` — metadados e Open Graph
- `src/data/og-files.ts` — mapa das imagens de compartilhamento (gerado)
- `src/app/favicon.ico`, `src/app/apple-icon.png`, `public/icones/*` — ícones
- `public/media/og/*` — 24 imagens de compartilhamento
- `scripts/vetorizar-logo.py`, `scripts/gerar-icones.ts`, `scripts/gerar-og.ts` — geradores
- `assets-originais/identidade/DT LOG - logo oficial 02.png` — original enviado (preservado)

**Alterados**
- `src/components/brand/dtlog-paths.ts`: logo oficial novo
- `src/app/icon.svg`: favicon a partir do logo oficial. O anterior era um "DT" redesenhado; foi
  substituído.
- `src/app/layout.tsx`:
  - Open Graph padrão;
  - `appleWebApp`;
  - puxar para atualizar.
- **Páginas:** `src/app/page.tsx` (também ganhou o logo PNG nos dados estruturados) e as páginas de
  armações, marcas e marca, coleção fotossensível, lançamentos, novidades e notícia, fornecedores e
  produto.
  - Todas: metadados completos.
  - Produto: também passou a aceitar endereços novos (`dynamicParams`); desligado em 2026-12-15, veja docs/SEGURANCA.md.
- `src/components/catalog/CatalogView.tsx`: filtros no painel único
- `src/components/ui/Select.tsx`: painel inferior no celular
- `src/components/product/ProductDetail.tsx`: detalhes em painel e ações rápidas
- `src/components/layout/CartDrawer.tsx`: usa as peças compartilhadas da sacola
- `src/components/account/AccountView.tsx`: `/conta?aba=criar`
- `src/components/checkout/CheckoutView.tsx`: coluna que encolhe (correção de estouro)
- `src/app/colecao-fotossensivel/page.tsx`: título cabe em 320 px (correção de estouro)
- `src/components/icons/Icons.tsx`: ícones de seta lateral, compartilhar e link
- `src/app/robots.ts`: `/sacola` fora da indexação
- `package.json`: scripts `logo:vetorizar`, `icones:gerar`, `og:gerar`
- `.gitignore`
- `docs/ANALISE-E-PLANO.md`: seção do logo

## Testes realizados

Os testes rodaram no build de produção, com o servidor local, num Chromium com celulares emulados
(iPhone 13, Pixel 7) e larguras fixas.

| Teste | Resultado |
|---|---|
| Tipos (`npm run lint`) | sem erros |
| Testes automatizados (`npm test`) | 58 de 58 |
| Build de produção | 48 páginas geradas |
| Ícones e manifesto servidos (favicon 16/32/48, SVG, Apple 180, 192, 512, maskable) | todos 200, tipos corretos |
| Metadados de 11 páginas (título, descrição, canônica, og:url = canônica, site_name, locale, imagem 1200×630 JPEG acessível, Twitter) | 0 falhas |
| Painéis no iPhone 13: abrir, travar o fundo, foco inicial, fechar arrastando, arraste curto volta, Esc, foco devolvido, ordenação (opção marcada e focada, escolher fecha e atualiza a URL), Medidas em painel, ações rápidas sem WhatsApp na demonstração, favoritar, "Ver sacola" | 16 de 16, sem erros no console |
| Puxar para atualizar no Pixel 7 (normal e com "reduzir movimento"): puxar curto não atualiza; puxar longo busca os dados de novo; aviso para leitor de tela; URL, filtros e sacola intactos; não dispara no campo de busca, em gesto lateral, com a página rolada ou com painel aberto; desligado na sacola | 12 de 12 em cada modo |
| Links diretos abertos do zero, com parâmetros de campanha (12 endereços + 404 + endereço antigo) | 14 de 14: destino e parâmetros preservados, sacola salva aparece, "Criar conta" abre direto |
| 7 larguras (320, 375, 390, 414, 768, 1024, 1440) + "reduzir movimento" em 390 e 1440: painéis dentro da tela; ordenação em painel abaixo de 768 e em lista a partir de 768; botão Filtros só abaixo de 1024 | sem falhas, sem erros no console |
| Rolagem lateral indevida: 14 páginas × 7 larguras | 0 depois das correções abaixo |

**Problemas encontrados nos testes e corrigidos**
1. **`/sacola` em 1024 px** (página nova): um nome de produto longo empurrava a coluna.
2. **`/checkout` em telas de até 414 px**: o mesmo problema no resumo do pedido. **Já acontecia no
   site no ar** (conferido) e só aparece com um nome longo na sacola.
3. **Página Fotossensível em 320 px**: o título passava 11 px da tela. **Já acontecia no ar.**
4. **Página de produto em 320 px** (causado pelo botão novo): resolvido levando os botões para a linha
   da marca.

**Recomendado:** um teste rápido em aparelho real (iPhone com Safari e Android com Chrome),
principalmente do gesto de puxar e de arrastar os painéis. A emulação reproduz o toque, mas não a
sensação do aparelho.

## O que depende da DT Log
- Aprovar uma versão reduzida do logo para tamanhos muito pequenos (opcional).
- Cadastrar os produtos reais (fotos, preços, medidas): os painéis de detalhes e as imagens de
  compartilhamento de produto passam a usar esses dados automaticamente.
