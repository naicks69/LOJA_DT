# Conteúdo e presença digital — DT Log

Estrutura de conteúdo do e-commerce para apresentar a marca, organizar marcas, coleções, lançamentos,
produtos e artigos, e facilitar a descoberta orgânica nos buscadores. Feita em 2026-12-15.

**Regra principal: nada foi inventado.** História, identidade, posicionamento, diferenciais, materiais,
lentes, tratamentos, cuidados, descrição das marcas e artigos ficam **vazios** até a DT Log enviar o
texto oficial. Onde o texto ainda falta, a página mostra o marcador vermelho tracejado
**"A preencher: …"**, nunca um texto provisório. Todo texto publicado vem de informação que a DT Log já
forneceu e que já estava no site (as 17 marcas, a Coleção Fotossensível, a Tina, os 6 fornecedores, os
contatos, as formas de pagamento).

Sumário

1. [Resumo](#1-resumo)
2. [Mapa do site](#2-mapa-do-site)
3. [Onde fica cada conteúdo](#3-onde-fica-cada-conteúdo)
4. [Regra de publicação: prévia → no ar](#4-regra-de-publicação-prévia--no-ar)
5. [Conteúdo para buscadores (SEO)](#5-conteúdo-para-buscadores-seo)
6. [Conteúdo visual](#6-conteúdo-visual)
7. [Perguntas frequentes](#7-perguntas-frequentes)
8. [Editorial (opcional)](#8-editorial-opcional)
9. [Catálogo futuro: componentes de produto](#9-catálogo-futuro-componentes-de-produto)
10. [O que depende de informações oficiais da DT Log](#10-o-que-depende-de-informações-oficiais-da-dt-log)
11. [Testes e evidências](#11-testes-e-evidências)
12. [Limitações e próximos passos](#12-limitações-e-próximos-passos)

---

## 1. Resumo

| Item pedido | O que foi feito |
|---|---|
| Conteúdo institucional | Páginas **Sobre** (história, identidade e posicionamento, diferenciais, o que você encontra, atendimento), **Materiais e características** (armações, lentes e tratamentos, medidas, cuidados), **Coleções** e **Perguntas frequentes**. Os textos que só a DT Log pode dar ficam marcados "A preencher". |
| Arquitetura de conteúdo | Lugar definido para marcas (descrição oficial por marca), categorias, coleções (lista + modelo de página), lançamentos (já existia), produtos (campos novos) e artigos (área editorial com 5 temas). |
| SEO | Um h1 por página e intertítulos sem pular nível; endereços amigáveis; título, descrição e endereço canônico em todas as páginas; descrições únicas (inclusive para cada uma das 17 marcas); trilha de navegação nos dados estruturados; perguntas frequentes e artigos com dados estruturados; sitemap só com páginas prontas; links internos entre marcas, coleções, perguntas, fornecedores e atendimento. |
| Conteúdo visual | Imagens amplas e composições com fotografias e quadros de filme **reais** do acervo DT Log; mesma tipografia (Archivo) e paleta (preto, branco, cinzas, vermelho pontual) das demais páginas. |
| Blog / editorial | Estrutura opcional pronta (índice, temas, artigo, prévia do modelo), **sem nenhum artigo publicado**. A área fica fora dos menus e dos buscadores até o primeiro artigo. |
| Catálogo futuro | Componentes reutilizáveis para descrição, características, cuidados e "sobre a marca"; novos campos opcionais no produto; validação. **Nenhum produto cadastrado.** |

## 2. Mapa do site

Situação em 2026-12-15. "Prévia" = a página abre pelo endereço, mas fica fora dos menus, do sitemap e
dos buscadores (noindex) até receber o conteúdo essencial.

| Endereço | Página | Situação | Vai ao ar quando |
|---|---|---|---|
| `/` | Início | No ar | — |
| `/armacoes` | Catálogo (filtros por marca/categoria, cor, preço) | No ar | — |
| `/marcas` e `/marcas/<marca>` | As 17 marcas | No ar | Descrição oficial de cada marca aparece quando for enviada |
| `/lancamentos` | Lançamentos com a Tina | No ar | — |
| `/colecoes` | **Novo.** Lista das coleções | No ar | — |
| `/colecao-fotossensivel` | Coleção Fotossensível (página especial) | No ar | — |
| `/colecoes/<coleção>` | **Novo.** Modelo comum de página de coleção | Sem coleção nova ainda (`/colecoes/fotossensivel` leva à página especial) | A DT Log lançar uma coleção nova |
| `/novidades` | Novidades com a Tina | No ar | — |
| `/fornecedores` | Fornecedores homologados | No ar | — |
| `/perguntas-frequentes` | **Novo.** Perguntas frequentes | No ar (8 perguntas) | Mais 4 perguntas entram sozinhas com os dados de entrega, trocas, garantia e cuidados |
| `/sobre` | **Novo.** Sobre a DT Log | Prévia | Chegarem a **história** e o **posicionamento** |
| `/materiais` | **Novo.** Materiais e características | Prévia | Chegarem os **materiais das armações** |
| `/editorial` | **Novo.** Editorial | Prévia | O primeiro artigo for publicado |
| `/editorial/<tema>` | **Novo.** Cuidados com armações, Tendências de eyewear, Estilo, Materiais, Dicas de conservação | Prévia | O tema tiver artigo publicado |
| `/editorial/<tema>/<artigo>` | **Novo.** Artigo | — | Na data de publicação do artigo |
| `/editorial/modelo-de-artigo` | **Novo.** Prévia do formato de artigo | Sempre fora dos buscadores | — |
| `/produto/<modelo>` | Produto | Sem produtos reais (fase 2) | Cadastro do catálogo |
| Políticas e `/atendimento` | Privacidade, Termos, Cookies, Trocas, Entrega, Garantia, Atendimento | Versão preliminar, fora dos buscadores | Revisão jurídica (`TEXTOS.preliminar = false`) |

Endereços amigáveis: só letras minúsculas, números e hífens, sem acento, em português, um nível por
assunto (`/editorial/cuidados-com-armacoes/como-limpar-a-armacao`). Os testes recusam endereço fora
desse formato.

## 3. Onde fica cada conteúdo

| Arquivo | O que guarda |
|---|---|
| `src/data/conteudo.ts` | **Textos oficiais da marca**: história, identidade, posicionamento, diferenciais, materiais, lentes e tratamentos, cuidados, outras perguntas dos clientes, autoria editorial e a **descrição de cada marca** (`descricoesMarcas`). Tudo `null`/vazio até a DT Log enviar. |
| `src/data/empresa.ts` | Dados da empresa e condições comerciais (já existia). Alimenta também as perguntas frequentes. |
| `src/data/colecoes.ts` | Coleções: nome, chamada, resumo, texto, capa real, marcas, data de lançamento, página própria. |
| `src/data/editorial.ts` | Temas do editorial e a lista de artigos (vazia). |
| `src/data/brands.ts` | As 17 marcas (já existia). |
| `src/data/catalog/products.json` | Produtos (vazio até a fase 2). Campos novos: `specs` e `care` (seção 9). |
| `src/data/imagens-conteudo.ts` | Fotos e quadros reais usados nas páginas de conteúdo, com texto alternativo. |
| `src/lib/perguntas.ts` | Monta as perguntas frequentes a partir dos dados oficiais. |
| `src/lib/editorial.ts`, `src/lib/colecoes.ts` | Publicação agendada e validação de artigos e coleções. |
| `src/lib/dados-estruturados.ts` | Dados estruturados (trilha, perguntas, artigo, listas). |
| `src/lib/sitemap-enderecos.ts` | Quais páginas entram no sitemap. |
| `src/lib/descricoes.ts` | Descrições para os buscadores de marcas e produtos. |

Para preencher um texto, troque o `null` pelo texto aprovado. Exemplo:

```ts
historia: bloco<string[]>("marca", "História da DT Log", "/sobre#historia", "…", [
  "Primeiro parágrafo aprovado pela DT Log.",
  "Segundo parágrafo.",
]),
```

`npm run pendencias` lista tudo o que falta, empresa e conteúdo juntos.

## 4. Regra de publicação: prévia → no ar

Cada página nova sabe sozinha se está pronta (`paginaPronta` em `src/data/conteudo.ts`):

| Página | Precisa de | Enquanto falta | Quando chega |
|---|---|---|---|
| Sobre | história + posicionamento | Aviso de prévia, marcadores "A preencher", noindex, fora do sitemap e do rodapé | Indexada, no sitemap e com link "Sobre a DT Log" no rodapé |
| Materiais | materiais das armações | Igual | Indexada, no sitemap e com link no rodapé |
| Editorial | um artigo publicado | Página "Em preparação", noindex | Indexada, no sitemap e com link no rodapé |
| Pergunta frequente | o dado da resposta | A pergunta não aparece (nem nos dados estruturados) | Aparece com a resposta montada do dado oficial |
| Coleção | data de lançamento | Não aparece | Aparece na lista e ganha página |

Não é preciso mexer em menu, sitemap nem metadado: basta preencher o conteúdo e publicar.

## 5. Conteúdo para buscadores (SEO)

- **Hierarquia de títulos**: um único `h1` por página (o título no cabeçalho); seções em `h2`; itens em
  `h3` (perguntas, tópicos). Os artigos usam só `h2` para intertítulos. A auditoria confere isso em
  todas as páginas.
- **Metadados**: `pageMetadata` (`src/lib/seo.ts`) em todas as páginas: título "Página · DT Log",
  descrição, endereço canônico, Open Graph e Twitter em pt-BR.
- **Descrições únicas**: nenhuma página repete título ou descrição. Cada marca tem a sua
  ("VDT GOLD: uma das 17 marcas da DT Log. Fotografias reais de uma armação da linha e os modelos
  VDT GOLD à medida que entram no catálogo.") até chegar a descrição oficial, cujo primeiro parágrafo
  passa a ser usado. Produto: primeiro parágrafo da descrição oficial, cortado em 160 caracteres.
- **Dados estruturados (JSON-LD)**: `Organization` e `WebSite` no início (já existiam); `BreadcrumbList`
  em todas as páginas internas (automático no `PageHeader`, e nas páginas com trilha própria: marca,
  coleção, catálogo, fornecedores, produto, artigo); `FAQPage` só com as perguntas visíveis; `Article`
  nos artigos; `ItemList` nas listas de coleções e artigos; `Product` no produto com preço (já existia).
  Todo JSON-LD sai escapado (`jsonLdSeguro`).
- **Links internos**: Sobre → marcas, coleção, lançamentos, fornecedores, perguntas, atendimento;
  Perguntas → marcas, coleções, coleção, lançamentos, novidades, fornecedores, atendimento (e as
  políticas quando as respostas delas forem liberadas); Coleções ↔ coleção; Coleção Fotossensível →
  Coleções; Materiais → coleção; Artigo → tema, marcas, coleções e artigos relacionados; rodapé →
  Coleções e Perguntas frequentes (e Sobre, Materiais e Editorial quando prontos).
- **Sitemap**: só páginas abertas aos buscadores. A auditoria recusa página do sitemap com noindex e
  avisa de página aberta fora do sitemap.

## 6. Conteúdo visual

- Imagens **reais**: quadro do filme de abertura (armação ICON), recortes e fotos das marcas, quadros
  dos filmes da Coleção Fotossensível, a Tina enviada pela DT Log (sem óculos e sem ser associada a
  nenhum lançamento) e a armação bordô do filme de apresentação. Nada de banco de imagens nem imagem
  gerada; o texto alternativo descreve só o que aparece.
- Componentes (`src/components/conteudo/Blocos.tsx`): `ImagemAmpla` (imagem de borda a borda do
  contêiner), `MosaicoDeFotos` (três recortes 4:5 em composição escalonada), `CartaoDestino` (foto +
  título + texto + seta), `SecaoNumerada` e `LeituraComIndice` (mesmo ritmo das políticas, com índice
  "Nesta página"), `ListaTopicos`, `TextoOficial` e `AvisoPrevia`.
- Tipografia e cores: as mesmas do site (Archivo com largura variável, títulos grandes com
  `stretch-semi`, texto em 17–18 px com entrelinha 1,7, preto/branco/cinzas e vermelho só em detalhes e
  marcadores). Sem animação nova; as fotos usam as versões WebP/AVIF já geradas.

## 7. Perguntas frequentes

Montadas em `src/lib/perguntas.ts` a partir dos dados oficiais. Hoje aparecem 8:

| Tema | Pergunta | Fonte |
|---|---|---|
| Comprar | Já dá para comprar pelo site? | `LOJA.pagamentosAtivos` (some quando os pagamentos forem ativados, até chegar o texto novo) |
| Comprar | Quais são as formas de pagamento? | `PAYMENT_METHODS` (+ parcelamento e descontos quando preenchidos) |
| Marcas | Quais marcas a DT Log tem? | `brands.ts` |
| Marcas | O que é a Coleção Fotossensível? | `colecoes.ts` (informação da DT Log de 2026-12-10) |
| Marcas | Quem é a Tina? | Texto da vitrine de lançamentos |
| Marcas | Onde vejo os modelos e os preços? | Catálogo (muda sozinho quando houver produtos) |
| Óticas | Como a minha ótica compra dos fornecedores homologados? | `suppliers.ts` |
| Atendimento | Como falo com a DT Log? | `CONTACT` |

Esperam dados (aparecem sozinhas): **prazo de entrega** (prazo de envio + regiões atendidas),
**desistência** (canal de trocas + público da loja), **garantia** (garantia contratual + como acionar) e
**cuidados com a armação** (texto de cuidados). Perguntas reais que chegam ao atendimento entram em
`CONTEUDO.perguntasClientes` com a resposta aprovada.

## 8. Editorial (opcional)

- Temas: Cuidados com armações, Tendências de eyewear, Estilo, Materiais, Dicas de conservação.
- **Nenhum artigo é publicado automaticamente.** A lista `artigos` em `src/data/editorial.ts` começa
  vazia.
- Para publicar um artigo:
  1. Coloque a capa (foto própria da DT Log ou licenciada) em `public/media/editorial/`, com nome novo a
     cada troca, e rode `python3 scripts/gerar-variantes-imagens.py`.
  2. Acrescente o artigo em `artigos` (formato no comentário do arquivo): tema, endereço, título,
     resumo de 50 a 160 caracteres, data de publicação (pode ser futura), autor, revisor, blocos de texto
     e relacionados.
  3. `npm test`: a validação recusa endereço com acento, resumo fora do tamanho, título ou resumo
     repetido, imagem fora de `/media` ou sem texto alternativo, texto que não começa com parágrafo e
     relacionados que não existem.
  4. Publique. No dia da data, o artigo, o tema e a área Editorial entram no ar, no sitemap e no rodapé
     (as páginas se atualizam de hora em hora).
- Veja o formato pronto em `/editorial/modelo-de-artigo`.

## 9. Catálogo futuro: componentes de produto

Em `src/components/product/ProductInfo.tsx`, usados na página do produto e reaproveitáveis:

| Componente | Campo do produto | Mostra |
|---|---|---|
| `ProductDescription` | `description`, `features` | Parágrafos (linha em branco separa) e destaques |
| `FrameSpecs` | `frame` | Material, formato, aro, peso |
| `LensSpecs` | `lens` | Tipo, proteção, tratamentos, polarizada, fotossensível |
| `ProductSpecs` | `specs` (**novo**) | Outras características: `[{ "label": "Dobradiça", "value": "Flex" }]` |
| `ProductCare` | `care` (**novo**) | Cuidados específicos do modelo |
| `BrandStory` | `descricoesMarcas` | "Sobre a marca" (na página da marca e do produto) |
| `FrameMeasures` | `frame.medidas` | Esquema neutro A–D (também em modo explicação na página Materiais) |

Cada bloco **some** quando o campo está vazio — nunca é completado com texto genérico. A validação do
catálogo (`src/lib/validate.ts`) recusa descrição vazia e listas com itens vazios ou fora do formato.

## 10. O que depende de informações oficiais da DT Log

Todos estão no formulário "Informações para preencher — DT Log" e saem em `npm run pendencias`.

1. **História** da DT Log (fundação, trajetória, marcos) — página Sobre.
2. **Identidade** (missão, propósito, valores, se houver) — Sobre.
3. **Posicionamento** (para quem a DT Log trabalha: óticas/franquias, consumidor final ou os dois) — Sobre,
   descrições para os buscadores.
4. **Diferenciais** reais (3 a 6) — Sobre.
5. **Materiais** usados nas armações das marcas — Materiais.
6. **Lentes e tratamentos** oferecidos — Materiais.
7. **Cuidados e conservação** aprovados — Materiais e pergunta frequente.
8. **Descrição de cada uma das 17 marcas** — página da marca, produto e buscadores.
9. **Coleções novas** (nome, texto, fotos/filmes, marcas, data) — Coleções.
10. **Perguntas que os clientes fazem**, com as respostas oficiais — Perguntas frequentes.
11. **Editorial**: quem escreve e revisa, temas aprovados, fotos próprias — Editorial.
12. Dados comerciais que liberam perguntas: prazo de envio, regiões atendidas, canal de trocas, público
    da loja, garantia contratual e como acioná-la (já estavam no formulário).
13. **Nome da marca no site**: o pedido fala em "DT Eyewear", o site usa "DT Log" e "DT EYEWEAR" é uma
    das 17 marcas. Nada foi renomeado; a decisão está no formulário.

## 11. Testes e evidências

Evidências em `docs/evidencias/conteudo-2026-12-15/`.

| Teste | Resultado |
|---|---|
| `npm test` (Vitest) | 282/282 (23 novos: conteúdo sem texto inventado, perguntas só com dado oficial e links que existem, editorial e agendamento, coleções, sitemap, trilha, descrições únicas, campos novos do produto) |
| `npm run lint` (tipos) | OK |
| `npm run build` | OK |
| Auditoria de SEO (`scripts/conteudo/verificar-seo.cjs`), 42 páginas | 0 problemas, 0 avisos (`auditoria-seo-local.txt`) |
| Estabilidade no navegador (`scripts/estabilidade/verificar-navegador.cjs`) | 30/30 (`testes-estabilidade.txt`) |
| Páginas novas em 320, 390, 768, 1024 e 1440 px | Sem rolagem lateral |
| Fotos das páginas (computador, tablet, celular) | Sem erro no console; imagens nos `.jpg` desta pasta |

Para repetir:

```bash
npm run build && npx next start -p 3400
node scripts/conteudo/verificar-seo.cjs http://localhost:3400
```

A auditoria é só de leitura e também pode rodar no site publicado.

## 12. Limitações e próximos passos

- O link "Editorial" no rodapé das páginas que não se atualizam de hora em hora aparece no deploy
  seguinte ao primeiro artigo (as páginas com atualização horária, como o início, já mostram antes).
- Os menus do cabeçalho não mudaram; as páginas novas entram pelo rodapé e pelos links internos.
- A página Sobre mostra hoje só o que já é fato no site; a apresentação completa depende dos itens 1 a 4
  da seção 10.
- Os resultados nos buscadores dependem também do endereço definitivo (`NEXT_PUBLIC_SITE_URL`) e do
  cadastro no Google Search Console, que a DT Log faz com a conta dela.
