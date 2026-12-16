# DT Log — e-commerce (fase 1: estrutura)

Loja DT Log: home cinematográfica, Coleção Fotossensível, as 17
marcas, vitrine de lançamentos com a Tina, catálogo com filtros, página de produto,
sacola, checkout, busca, favoritos e conta.

A análise dos materiais e as decisões de design estão em
[`docs/ANALISE-E-PLANO.md`](docs/ANALISE-E-PLANO.md).

## Rodar

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm run lint       # verificação de tipos
npm test           # testes (catálogo, filtros, sacola, máscaras, validação do products.json)
```

A cada envio para o ramo, o GitHub roda tipos, testes e build (`.github/workflows/verificacao.yml`).

Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Motion, Zustand.

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `assets-originais/` | Materiais enviados, **intocados** |
| `public/media/` | Versões otimizadas para web (geradas pelos scripts) |
| `scripts/` | `processar-videos.sh` (vídeos), `montar-hero.mjs` (filme contínuo da primeira dobra) e `recortar-marcas.py` (recortes das marcas) |
| `src/app/` | Páginas |
| `src/components/` | Interface (home, catálogo, produto, checkout, layout, ui) |
| `src/data/` | Marcas, categorias, mídias, lançamentos, itens de demonstração |
| `src/data/catalog/products.json` | Catálogo real — **vazio até a fase 2** |
| `src/lib/catalog.ts` | Dados do catálogo — **só no servidor** |
| `src/lib/catalog-rules.ts` | Regras do catálogo (preço, filtros, busca, URL), sem dados — usadas no navegador |
| `src/app/api/busca`, `src/app/api/catalogo/produtos` | Leitura do catálogo para a busca e os favoritos |
| `src/types/pedido.ts`, `src/lib/pedidos/` | Contrato de pedidos e clientes (fase 2; nada é gravado ou cobrado) |
| `src/lib/` | Sacola, validações, formulários, segurança, monitoramento |

## Fase 2 — cadastrar produtos

1. Fotos dos produtos em `public/media/produtos/` (ou URLs de CDN liberadas em `next.config.ts`).
2. Produtos em `src/data/catalog/products.json` seguindo `Product` em
   `src/types/catalog.ts`. Itens inválidos são ignorados com aviso no build; `npm test` mostra
   os descartados e os alertas de cadastro (SKU repetido, estoque zerado como disponível…).
   Passo a passo da troca para a Tray em [`docs/AUDITORIA-GERAL.md`](docs/AUDITORIA-GERAL.md), capítulo 7.
3. Lançamentos: em `src/data/launches.ts`, informe o `productSlug` e a foto da Tina
   usando **exatamente aquele óculos** (`public/media/tina/`). Sem foto, o card mostra
   "fotografia em produção" — nunca outra imagem no lugar.
4. Coleção Fotossensível (antes "Monocromática"): produtos com `"collection": "fotossensivel"` aparecem em `/colecao-fotossensivel` (o endereço antigo `/colecao-monocromatica` redireciona).

## O que ainda não está ativo (e não é simulado)

- **Pagamento, frete e pedidos**: o checkout valida contato e endereço, mas o botão
  "Finalizar pedido" fica desativado. Nenhum dado é enviado.
- **Login de clientes**: formulário valida os campos; criação de conta desativada.
- **Itens de demonstração**: aparecem só com "Visualizar estrutura" no catálogo
  (`/armacoes?demonstracao=1`), sem foto, preço ou estoque, e não seguem para pagamento.

## Variáveis de ambiente

- `NEXT_PUBLIC_SITE_URL` — URL pública (canonical, sitemap, dados estruturados).

## Proteção de dados e backup

Arquitetura, frequência, retenção, restauração, contingência e evidências dos testes em
[`docs/PROTECAO-DE-DADOS-E-BACKUP.md`](docs/PROTECAO-DE-DADOS-E-BACKUP.md).

- `npm run repositorio:backup` / `repositorio:restaurar` — cópia do repositório (roda todo
  dia pelo workflow "Backup do repositório").
- `npm run banco:backup` / `banco:verificar` / `banco:restaurar` / `banco:proteger` /
  `banco:analisar` — kit do banco de dados, pronto para quando o banco existir.
- `npm run banco:teste-controlado` / `repositorio:teste-controlado` — testes de restauração
  em ambiente descartável, sem tocar dados reais.

## Performance

Medições antes e depois (LCP, CLS, INP), gargalos e melhorias em
[`docs/PERFORMANCE.md`](docs/PERFORMANCE.md).

- `python3 scripts/gerar-variantes-imagens.py` — versões WebP e AVIF das fotos (rodar depois de
  acrescentar ou trocar uma foto em `public/media`).
- `python3 scripts/gerar-videos-av1.py` — versão AV1 de cada filme, ao lado do H.264 (rodar depois
  de trocar um filme).
- `node scripts/performance/medir.cjs <endereço>` e `comparar.cjs` — medição com rede e processador
  limitados (computador, tablet, celular e 3G).

## Conteúdo e SEO

Mapa do site, onde fica cada texto oficial, regra de publicação (prévia → no ar), perguntas
frequentes, editorial e componentes de produto em [`docs/CONTEUDO-E-SEO.md`](docs/CONTEUDO-E-SEO.md).

- Textos oficiais da marca (história, materiais, descrição das marcas…) em `src/data/conteudo.ts`;
  coleções em `src/data/colecoes.ts`; artigos em `src/data/editorial.ts`. Nada é publicado com texto
  provisório: o que falta aparece como "A preencher" e a página fica fora dos buscadores.
- `npm run pendencias` — tudo o que a DT Log ainda precisa enviar (empresa e conteúdo).
- `node scripts/conteudo/verificar-seo.cjs <endereço>` — auditoria de títulos, metadados, dados
  estruturados, links internos e sitemap (só leitura).

## Auditoria geral

Análise do projeto, achados, correções, testes e preparação para o catálogo real em
[`docs/AUDITORIA-GERAL.md`](docs/AUDITORIA-GERAL.md).

- `AXE_CORE=<axe.min.js> node scripts/auditoria/auditar-navegador.cjs <endereço>` — todas as páginas
  em 3 telas: acessibilidade (axe-core), estouro horizontal, erros e teclado (só leitura).
- `node scripts/auditoria/fluxos.cjs http://localhost:3400` — fluxos de navegação, sacola, checkout,
  busca e favoritos com dados de teste (só em servidor local; nada é comprado nem enviado).
