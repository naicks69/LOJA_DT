# Auditoria geral e requisitos avançados — DT Log (2026-12-16)

Auditoria completa do e-commerce na **fase 1** (estrutura, sem produtos). Objetivo: deixar o projeto
pronto para receber o catálogo real (fase 2) sem perder o que já funciona.

Regras seguidas: nenhum produto, preço, estoque, avaliação ou informação comercial foi criado; nenhuma
compra, pagamento, mensagem ou operação com custo foi feita; nada foi apagado do site no ar; a identidade
visual (preto, branco, cinza e vermelho) foi mantida.

Evidências completas em [`docs/evidencias/auditoria-geral-2026-12-16/`](evidencias/auditoria-geral-2026-12-16/).

---

## 1. O que foi analisado

| Item | O que se viu |
|---|---|
| Tecnologias | Next.js 16 (App Router), React 19, TypeScript 6, Tailwind CSS 4, Motion 15, Zustand 5; testes com Vitest. Publicação no Render (plano gratuito), direto do ramo `claude/vibrant-sagan-29isp6`. |
| Dependências | 6 de produção e 8 de desenvolvimento. `npm audit`: **0 vulnerabilidades**. `npm outdated`: só correções pequenas (Next 16.5.2, Motion 15.0.3, PostCSS, tipos). O TypeScript 7 é versão maior. Nada foi atualizado nesta etapa, para não misturar mudanças. |
| Rotas | 30 modelos de página (marca, produto, coleção e artigo se repetem por endereço) e 7 rotas de servidor (saúde, monitoramento, relatos de CSP e painel técnico restrito), mais 2 rotas novas de leitura do catálogo (ver 3.2). |
| Componentes | `brand`, `layout`, `home`, `catalog`, `product`, `cart`, `checkout`, `account`, `consent`, `legal`, `conteudo`, `news`, `seo`, `suppliers`, `media`, `estabilidade`, `icons`, `ui`. |
| Integrações | **Tray**: código pronto em `src/lib/tray`, desligado até as chaves serem configuradas. **GA4 e Meta**: só com consentimento, e os identificadores ainda não estão configurados. **Webhook de alertas** (opcional). |
| Banco de dados | **Não existe banco ainda.** O site não grava pedidos, clientes nem contas. O kit de backup e restauração está pronto para quando o banco existir (item T do formulário). |
| Funcionalidades | Home cinematográfica, Coleção Fotossensível com teste virtual da lente, 17 marcas, lançamentos com a Tina, catálogo com filtros, página de produto, sacola, checkout em 4 etapas (pagamento desligado), busca, favoritos, conta, páginas institucionais, editorial, consentimento de cookies, monitoramento e painel técnico restrito. |

### Riscos de regressão encontrados no levantamento

1. **O catálogo ia junto no JavaScript de todas as páginas.** Seis componentes do navegador importavam o
   módulo de dados do catálogo; a busca do cabeçalho, presente em todas as páginas, era um deles. Com o
   catálogo vazio isso não pesava. Com o catálogo real, cada produto (textos, fotos, variações) seria
   baixado em todas as páginas, até na política de privacidade.
2. **A validação de produtos era rasa para a fase 2.** Não conferia SKU repetido, variação apontando para
   cor inexistente, estoque fracionado, EAN, preço "de" menor que o preço, endereço de foto inválido e
   outros erros comuns de importação.
3. **Um teste quebraria sozinho com o tempo.** O teste de observabilidade usava uma data fixa e começou a
   falhar mais de 24 h depois dela.
4. **Nada conferia o código antes da publicação.** O Render publica tudo o que chega ao ramo, sem rodar
   tipos, testes ou build antes.

---

## 2. Requisitos de qualidade — resultado por área

| Área | Como foi verificado | Antes | Depois |
|---|---|---|---|
| Segurança | Cabeçalhos, limites de tentativas, CSRF e entradas maliciosas no servidor local; no site no ar, só leitura | 87/87 no roteiro de segurança | 87/87, mais as rotas novas (limite de 60 buscas/min, 403 para outra origem, 400 para entrada inválida) |
| Performance | Celular em 3G, cache vazio, 3 páginas × 2 medições | LCP 1,78 s / 1,28 s / 1,23 s | LCP 1,75 s / 1,29 s / 1,27 s: **igual**, sem piora |
| Responsividade | 44 páginas × 3 telas (390, 768, 1440 px), mais larguras de 320, 360, 1024, 1280 e 1920 px | Estouro horizontal em `/marcas/oculos-de-seguranca` a 320 e 360 px | **Nenhum** estouro |
| Acessibilidade | axe-core (WCAG 2.0/2.1/2.2 A e AA) nas 132 combinações de página e tela; teclado, foco, Esc, movimento reduzido | Contraste insuficiente em 126 combinações; nome acessível diferente do texto visível na faixa de marcas; alvos de toque menores que 24 px em `/fornecedores` | **0 violações**; nenhum alvo de toque < 24 px |
| SEO | `scripts/conteudo/verificar-seo.cjs` (títulos, descrições, canonical, dados estruturados, links, sitemap) | 0 problemas | 0 problemas, 0 avisos |
| Estabilidade | Roteiro de estabilidade (30 cenários): F5, armazenamento corrompido, sem conexão, relatos sem dados pessoais | Teste com data fixa quebrando | 30/30; teste corrigido |
| Manutenibilidade | Leitura do código e das fronteiras entre módulos | Dados e regras do catálogo misturados; nenhuma verificação antes de publicar | Dados e regras separados, com teste que impede a mistura; verificação automática no GitHub |
| Experiência do usuário | 19 fluxos demonstrativos no navegador | Busca e favoritos sem estado de falha | Busca e favoritos com "carregando", aviso de falha e "Tentar novamente" |

Detalhe dos achados de acessibilidade, todos corrigidos:

- O cinza de texto (`--color-steel`, `#8a8a87`) ficava em **3,46:1** sobre o branco (mínimo: 4,5:1). Passou
  para **`#666663`**: 5,76:1 no branco, 5,05:1 no mist, 4,61:1 no fog e 5,22:1 no fundo rosado dos avisos.
  Continua cinza, só mais legível; nenhum texto nesse tom fica sobre fundo escuro.
- O marcador vermelho "A preencher" ficava em **4,34:1** sobre o fundo rosado. Passou para o vermelho
  escuro da paleta (`signal-deep`, `#b40e14`).
- Na faixa de marcas da home, o leitor de tela ouvia o texto alternativo da foto e o número "01" junto com
  o nome da marca. A foto passou a ser decorativa (o nome já está no link) e o número saiu do link, sem
  mudar nada na aparência.
- Os marcadores de capítulo de `/fornecedores` tinham alvo de toque menor que 24 px. Ganharam área de toque
  invisível (espaçamento interno), sem mudar o desenho.

---

## 3. O que foi implementado

### 3.1 Fronteira entre dados e regras do catálogo

- **`src/lib/catalog-rules.ts`** (novo): regras puras de preço, disponibilidade, busca, filtros, ordenação,
  facetas e leitura e escrita da URL. Não importa nenhum dado, então pode ir para o navegador.
- **`src/lib/catalog.ts`**: passou a ser **só do servidor**. Lê e valida `products.json` e oferece
  `getAllProducts`, `getProductBySlug`, `getProductsBySlugs` (nova), `getProductsByBrand`, `getLaunches` e
  `getRelated`.
- Os componentes do navegador importam só as regras. O catálogo (`CatalogView`) recebe os produtos da
  página do servidor por propriedade.
- **`src/lib/catalogo-fronteira.test.ts`** (novo): percorre as importações de todo arquivo marcado
  `"use client"`. Falha se algum chegar aos dados do catálogo (`lib/catalog.ts`, `products.json`) ou à
  integração com a Tray. Assim a mistura não volta por engano.

### 3.2 Rotas de leitura do catálogo (só leitura, sem dados pessoais)

| Rota | O que faz | Proteções |
|---|---|---|
| `GET /api/busca?q=` | Até 6 produtos (só endereço, nome e categoria) e se o catálogo já foi publicado | Termo cortado no limite de tamanho; 60 buscas/min por endereço; `noindex`; cache de 60 s |
| `GET /api/catalogo/produtos?slugs=a,b` | Os produtos pedidos, para os favoritos | Até 50 endereços, só letras minúsculas, números e hífen (o resto → 400); `noindex`; cache de 60 s |

- O contrato das duas rotas fica em **`src/lib/catalogo-api.ts`** e é validado nos dois lados: a interface
  recusa uma resposta com formato errado em vez de mostrar lixo.
- **Busca do cabeçalho**: marcas e categorias aparecem na hora. Os produtos vêm do servidor, com espera de
  220 ms entre teclas, cancelamento da consulta anterior e uma nova tentativa automática. Mensagens
  anunciadas ao leitor de tela: "Buscando produtos…", "Os produtos aparecerão aqui assim que o catálogo for
  publicado." e, sem conexão, "Não foi possível buscar os produtos agora. Pressione Enter para buscar no
  catálogo."
- **Favoritos**: os itens de demonstração aparecem na hora; os demais vêm do servidor em lotes de 50.
  Enquanto carrega, mostra um esqueleto. Numa falha, aparece o aviso "Não foi possível carregar seus
  favoritos agora." com "Tentar novamente", e a lista salva no aparelho **não é apagada**. Um produto
  retirado do catálogo some da tela sem quebrar a página.

### 3.3 Validação do catálogo para a fase 2

`src/lib/validate.ts` agora separa **erros**, em que o item é descartado e o build avisa, de **alertas**,
em que o item fica mas o cadastro precisa de revisão.

- **Erros**:
  - id ou endereço repetido;
  - preço negativo ou não numérico;
  - preço "de" menor ou igual ao preço;
  - estoque fracionado;
  - foto fora de `/media/` ou `https://`, ou sem texto alternativo;
  - cor com código inválido ou família desconhecida;
  - SKU repetido no produto;
  - variação apontando para cor inexistente;
  - EAN fora de 8 ou 12 a 14 dígitos;
  - medidas não positivas;
  - data de lançamento inválida.
- **Alertas**:
  - "disponível" com estoque zero;
  - SKU repetido entre produtos;
  - produto "disponível" sem nenhuma variação disponível;
  - produto sem variações;
  - produto sem foto;
  - lançamento sem data.

Testes que acompanham a validação:

- **`src/lib/validate.test.ts`** (novo): 9 testes da validação.
- **`src/data/catalog/products.test.ts`** (novo): confere o `products.json` real a cada `npm test`. Exige
  0 erros e toda foto `/media/…` existindo em `public/`, e lista os alertas. Tem um teste que confirma o
  catálogo **vazio na fase 1**: na fase 2, apague esse teste (o arquivo explica).

### 3.4 Contrato de pedidos e clientes (sem operação comercial)

Ficam prontos só o formato e as regras. **Nada grava, cobra, envia ou calcula frete.**

- **`src/types/pedido.ts`**:
  - valores em **centavos**;
  - itens do pedido com cópia do nome, SKU e preço no momento da compra;
  - status do pedido e do pagamento, endereço, entrega, histórico;
  - cliente com CPF opcional e registro dos aceites.
  - O cabeçalho do arquivo registra que dados pessoais ficam só no servidor e nunca em logs.
- **`src/lib/pedidos/regras.ts`**:
  - nomes dos status em português;
  - quais mudanças de status são permitidas (cancelado e devolvido são finais);
  - conferência do histórico;
  - totais em centavos.
  - `itensDaSacola` **recusa** sacola vazia, item de demonstração e item sem preço, para que nenhum pedido
    nasça de dados de exemplo.
- **`src/lib/pedidos/regras.test.ts`**: 7 testes.
- Os status são uma proposta e precisam ser confirmados pela DT Log e pela plataforma escolhida (item AM do
  formulário).

### 3.5 Experiência visual

A identidade e a experiência cinematográfica que já existiam foram **mantidas e conferidas, não
substituídas**: a primeira dobra em filme, a transição entre páginas, as folhas inferiores no celular e
os vídeos sem som.

- A auditoria confirmou que:
  - a preferência "reduzir movimento" é respeitada: com ela, nenhum vídeo toca sozinho;
  - nenhum vídeo tem som;
  - o foco fica visível em todo o cabeçalho;
  - busca, sacola, menu e filtros abrem com o foco dentro, fecham com Esc e devolvem o foco ao botão.
- As mudanças visuais desta etapa são pequenas e de propósito:
  - o cinza um pouco mais escuro (legibilidade);
  - o vermelho escuro nos marcadores;
  - o título de marcas com nome longo encolhe um pouco no celular para não cortar.
- Nenhuma animação nova foi acrescentada: as que existem já cobrem a navegação, e cada animação a mais
  pesa no celular.
- Os novos estados de carregamento, como o esqueleto dos favoritos, seguem o mesmo visual.

### 3.6 Verificação automática no GitHub

**`.github/workflows/verificacao.yml`** roda tipos, testes e build a cada envio para o ramo e a cada pull
request.

- É gratuito: o repositório é público.
- Só lê o código (`contents: read`) e não usa nenhuma chave.
- **Objetivo: o Render só publicar o que passou na verificação.** No painel do Render, Settings → Auto-Deploy
  passa de "On Commit" para **"After CI Checks Pass"** (item AN do formulário). Com isso, o Render espera
  todas as verificações do GitHub do envio. Se uma falhar, ele não publica e o site continua na versão
  anterior ([documentação do Render](https://render.com/docs/deploys)).
- **Ligado e conferido em 16/12/2026.** Na primeira publicação depois da mudança (b205724) o Render ainda
  publicou na hora, porque a mudança no painel ainda não valia. Na seguinte (a3a84e8), a verificação rodou das
  13:39:15 às 13:40:04 UTC e o Render só começou a publicar às 13:40:11
  (`evidencias/auditoria-geral-2026-12-16/render-publica-apos-verificacao.txt`).
- Cada publicação leva cerca de 1 minuto a mais, o tempo da verificação.
- Se a verificação não rodar (GitHub fora do ar, por exemplo), nada novo é publicado. Para publicar mesmo
  assim, use **Manual Deploy** no painel do Render.
- Como conferir: o Render registra cada publicação no GitHub (Deployments). Com a opção ligada, o registro
  aparece depois de a verificação terminar; antes, aparecia no mesmo segundo do envio.

### 3.7 Roteiros de auditoria (reutilizáveis)

- **`scripts/auditoria/auditar-navegador.cjs`**: auditoria só de leitura. Pode rodar contra o site no ar.
  Cobre todas as páginas do sitemap mais as extras, em 3 telas, com estouro horizontal, erros no console,
  axe-core e alvos de toque, além das interações de teclado e foco.
- **`scripts/auditoria/fluxos.cjs`**: fluxos demonstrativos. **Só roda em servidor local** e recusa outro
  endereço.
  - Usa dados de teste fictícios e evidentes (`teste@example.com`, CPF de teste 123.456.789-09, CEP
    01001-000).
  - Confere que esses dados **não saem do navegador** e que o CPF não fica salvo.
  - Não finaliza compra: o pagamento está desligado e o teste confirma isso.

Pequenas correções de código:

- `src/lib/catalog.test.ts`: o exemplo de teste tinha uma variação com cor inexistente.
- `src/lib/observabilidade/observabilidade.test.ts`: a data fixa passou a ser relativa a agora.
- `scripts/gerar-og.ts`: removida uma variável sem uso.

---

## 4. Arquivos alterados

**Novos**

- `src/lib/catalog-rules.ts`, `src/lib/catalogo-api.ts`
- `src/app/api/busca/route.ts`, `src/app/api/catalogo/produtos/route.ts`
- `src/types/pedido.ts`, `src/lib/pedidos/regras.ts`
- Testes: `src/lib/pedidos/regras.test.ts`, `src/lib/validate.test.ts`, `src/lib/catalogo-api.test.ts`,
  `src/lib/catalogo-fronteira.test.ts`, `src/data/catalog/products.test.ts`
- `.github/workflows/verificacao.yml`
- `scripts/auditoria/auditar-navegador.cjs`, `scripts/auditoria/fluxos.cjs`
- `docs/AUDITORIA-GERAL.md` e `docs/evidencias/auditoria-geral-2026-12-16/`

**Modificados**

- Catálogo e tipos: `src/lib/catalog.ts`, `src/lib/validate.ts`, `src/types/catalog.ts` (variação com `ean`
  opcional e campos documentados)
- Componentes:
  - `src/components/catalog/CatalogView.tsx`, `src/components/catalog/FilterPanel.tsx`
  - `src/components/layout/SearchOverlay.tsx`, `src/components/account/FavoritesView.tsx`
  - `src/components/product/ProductCard.tsx`, `src/components/product/ProductDetail.tsx`,
    `src/components/product/LaunchCard.tsx`
- Páginas: `src/app/armacoes/page.tsx`, `src/app/marcas/[slug]/page.tsx`
- Visual e acessibilidade:
  - `src/app/globals.css`, `src/components/legal/Campo.tsx`, `src/components/legal/InstitutionalPage.tsx`
  - `src/components/conteudo/Blocos.tsx`, `src/components/home/BrandRail.tsx`,
    `src/components/suppliers/SupplierChapters.tsx`
- Testes e scripts: `src/lib/catalog.test.ts`, `src/lib/observabilidade/observabilidade.test.ts`,
  `scripts/gerar-og.ts`
- Documentação: `README.md`, `docs/ANALISE-E-PLANO.md`

Nenhuma funcionalidade foi removida.

## 5. Dependências adicionadas

**Nenhuma** no projeto (`package.json` e `package-lock.json` não mudaram).

- O **axe-core 4.14.1** foi baixado temporariamente, fora do projeto, só para a auditoria. Os roteiros o
  recebem pela variável `AXE_CORE`.
- O **Playwright e o Chromium** já estavam instalados na máquina de trabalho.
- O **GitHub Actions** não tem custo em repositório público.

## 6. Testes executados

| Teste | Onde | Resultado |
|---|---|---|
| Tipos (`npm run lint`) | local | sem erros |
| Testes automáticos (`npm test`) | local | **311 de 311**, em 35 arquivos (29 novos) |
| Build de produção (`npm run build`) | local | concluído |
| Auditoria no navegador (44 páginas × 3 telas, axe, larguras, teclado, foco, vídeos) | servidor local | **0 problemas** — `auditoria-navegador-local.txt` |
| Fluxos demonstrativos: navegação, catálogo, sacola, checkout, formulários, erros, privacidade, busca, favoritos, carregamento, 404, segurança básica | servidor local | **19 de 19** — `fluxos-demonstrativos.txt` |
| Estabilidade (F5, armazenamento corrompido, sem conexão, relatos) | servidor local | **30 de 30** — `testes-estabilidade.txt` |
| Segurança (cabeçalhos, rajadas, CSRF, entradas maliciosas, registros) | servidor local | **87 de 87**, mais as rotas novas — `seguranca-local.txt` |
| SEO | servidor local | 0 problemas, 0 avisos — `seo-local.txt` |
| Performance (celular em 3G) | servidor local | sem piora — `performance-comparacao.md` |
| Verificação automática (tipos, testes, build) | GitHub | sucesso em 57 s no primeiro envio |
| Conferência depois da publicação: rotas novas, páginas, cabeçalhos, rotas fechadas, auditoria no navegador e SEO (só leitura) | site no ar | **0 problemas** — `conferencia-no-ar.txt`, `auditoria-navegador-no-ar.txt`, `seo-no-ar.txt` |

Não foram feitas compras, pagamentos, envios de mensagem nem operações com custo. Os testes de rajada só
rodaram no servidor local.

## 7. Catálogo real — o que fazer na fase 2

1. **Fonte dos dados.** Trocar a leitura de `products.json` em `src/lib/catalog.ts` pela sincronização
   com a Tray (`src/lib/tray`, já pronta), mantendo as mesmas funções. Nada mais no site precisa saber de
   onde o produto veio.
2. **Validar antes de publicar.** Rodar `npm test`: `products.test.ts` mostra os itens descartados e os
   alertas de cadastro. Apagar o teste "catálogo vazio na fase 1".
3. **Peso do catálogo.** `/armacoes` ainda envia todos os produtos para filtrar no navegador. Com o volume
   real conhecido, medir o peso da página. Se passar de algumas centenas de produtos, levar filtros e
   paginação para o servidor; a URL dos filtros já está pronta para isso.
4. **Preço e estoque na hora da compra.** Antes de criar um pedido, conferir no servidor o preço e o
   estoque de cada item da sacola. A sacola guarda uma cópia do que o cliente viu, que pode estar
   desatualizada. `itensDaSacola` já recusa demonstração e item sem preço.
5. **Pedidos e clientes.** Só depois de existir banco de dados com backup (item T), empresa de pagamento
   (item 8) e transportadora (item 21). Usar o contrato de `src/types/pedido.ts`.

## 8. Pendências

Itens que dependem da DT Log estão no formulário "Informações para preencher — DT Log" (seção "Auditoria
geral e próxima fase"):

- AM: confirmar as etapas do pedido;
- AN: no Render, publicar só depois da verificação do GitHub — **feito e conferido em 16/12/2026**;
- AO (opcional): receber por e-mail o aviso quando a verificação falhar.

A empresa de pagamento (item 8) e as transportadoras (item 21) já estavam no formulário e continuam
necessárias antes de qualquer venda.

Continuam valendo os itens das etapas anteriores: dados da empresa, banco de dados, chaves da Tray,
identificadores de GA4 e Meta, textos oficiais.

## 9. Riscos conhecidos

| Risco | Situação |
|---|---|
| CSP com `'unsafe-inline'` em scripts | Necessário para a página continuar estática e rápida. Trocar por *nonce* obrigaria a renderizar cada página no servidor. Reavaliar quando houver login e pagamento. |
| Render gratuito "dorme" sem visitas | A primeira visita depois de um tempo parado demora. Avaliar o plano pago antes da divulgação. |
| Rotinas agendadas do GitHub podem atrasar | O GitHub não garante o horário exato das rotinas agendadas. |
| Sem banco de dados | Nenhum pedido ou cliente pode ser gravado; o checkout continua sem finalizar, de propósito. |
| Pagamento e frete não integrados | O botão de pagamento fica desligado e explica o motivo. Nada é simulado. |
| Publicação depende da verificação do GitHub | Desde 16/12/2026 o Render só publica depois da verificação ("After CI Checks Pass", conferido). Se o GitHub Actions parar, nada novo vai para o ar até alguém usar Manual Deploy no Render. |
| axe-core e Playwright fora do projeto | Para repetir a auditoria é preciso tê-los na máquina (ver "Como repetir"). |

## 10. Recomendações para a próxima fase

1. Ligar a Tray em modo leitura primeiro (`npm run tray:diagnostico`) e conferir o encaixe das categorias
   antes de publicar qualquer produto.
2. Rodar `products.test.ts` e a auditoria no navegador a cada importação de produtos.
3. Medir `/armacoes` com o catálogo real (item 3 do capítulo 7) antes de divulgar.
4. Criar o banco com backup e restauração testada **antes** de gravar o primeiro pedido.
5. Conferir preço e estoque no servidor ao criar o pedido; nunca confiar no valor que vem do navegador.
6. Manter "After CI Checks Pass" no Render (ligado e conferido em 16/12/2026) e não desligar a verificação
   do GitHub.
7. Aplicar as atualizações pequenas pendentes (Next 16.5.2, Motion 15.0.3) numa etapa separada, com os
   testes.

---

## Como repetir

```bash
npm run build
```

```bash
NEXT_PUBLIC_SITE_URL=http://localhost:3400 npx next start -p 3400
```

```bash
AXE_CORE=/caminho/para/axe.min.js node scripts/auditoria/auditar-navegador.cjs http://localhost:3400
```

```bash
node scripts/auditoria/fluxos.cjs http://localhost:3400
```

```bash
node scripts/conteudo/verificar-seo.cjs http://localhost:3400
```

```bash
bash scripts/seguranca/teste-demonstracao.sh http://127.0.0.1:3400 servidor.log
```

A auditoria no navegador também roda contra o site no ar, só lendo as páginas. Os fluxos e o roteiro de
segurança recusam qualquer endereço que não seja local.
