# Privacidade, cookies e transparência — DT Log

Entrega de 14/12/2026. Estrutura técnica, componentes e textos-base para o e-commerce apresentar com clareza
como trata dados pessoais, como usa cookies e quais são as condições comerciais.

> **Importante.** Os textos são uma **versão preliminar** (0.1). Nada foi inventado: o que depende da DT Log
> aparece no site com o marcador vermelho tracejado **“A preencher: …”**. A versão final deve passar por
> revisão jurídica. O site **não afirma** estar em conformidade com a LGPD ou com o CDC.

O pedido falava em “DT Eyewear”. O site usa o nome da loja, **DT Log**; DT EYEWEAR continua como uma das 17 marcas.

---

## 1. Auditoria: como o site estava

| Ponto | Situação encontrada |
|---|---|
| Scripts de terceiros (análise, pixels, anúncios, mapas, vídeos externos) | **Nenhum.** Fontes e vídeos são servidos pelo próprio site. |
| Cookies gravados pelo site | **Nenhum.** A página inicial também não recebe cookie do servidor. |
| Armazenamento local do navegador | `dt-carrinho` (sacola) e `dt-favoritos` (favoritos). Nada é enviado à DT Log. |
| Conta do cliente | Pede nome, e-mail e senha. Só valida na tela: **nada é enviado nem guardado**. |
| Checkout | Pede nome, e-mail, telefone, CPF (para a nota fiscal) e endereço. Só valida na tela: **nada é enviado nem guardado**. Pagamento e frete não estão ativos. |
| Coleta mínima | Adequada: cada campo tem uso claro. Nenhum dado sensível é pedido. |
| Links externos | WhatsApp (`wa.me`), que é um serviço da Meta. |
| Páginas institucionais e aviso de cookies | **Não existiam.** |

**Pontos de atenção encontrados**
- O rodapé mostra “© DT Log · Visão de Todos Distribuidora” e o e-mail `dtlog@visaodetodos.com`, mantidos a pedido da DT Log. As políticas **não** usam esse nome como razão social: a razão social ficou como “A preencher” até a DT Log confirmar qual é a correta.
- **Receita de óculos (grau) é dado de saúde**, sensível pela LGPD (arts. 5º, II, e 11). Hoje o site não recebe receitas. Se um dia receber, a política e os cuidados precisam mudar antes.
- **Quem compra na loja** (consumidor final, óticas/franqueados para revenda, ou os dois) muda as regras: o CDC protege o consumidor final, e a compra para revenda segue o contrato comercial. Essa é a primeira informação a definir.

---

## 2. O que foi implementado

### 2.1 Páginas institucionais
Todas acessíveis pela nova linha **Institucional** do rodapé, em todas as páginas:

| Página | Endereço | Conteúdo |
|---|---|---|
| Política de Privacidade | `/politica-de-privacidade` | Responsável e encarregado; dados tratados hoje (tabela da auditoria); finalidades e bases legais; compartilhamento; transferência internacional; retenção; direitos (art. 18); como pedir (prazo de 15 dias, art. 19); segurança; crianças; mudanças. |
| Termos de Uso | `/termos-de-uso` | Quem somos, aceite, uso do site, conta, produtos e fotos, preços, pagamento, pedido e confirmação, conteúdo e marcas, links externos, disponibilidade, lei e foro. |
| Política de Cookies | `/politica-de-cookies` | **Sua escolha** (situação atual, histórico, alterar e revogar), categorias, tabela do que o site usa (gerada automaticamente), ferramentas de terceiros, validade, navegador e registro. |
| Trocas e Devoluções | `/trocas-e-devolucoes` | Desistência em 7 dias (CDC, art. 49), como pedir, envio de volta, defeito, outras trocas, cancelamento, reembolso, personalizados. |
| Política de Entrega | `/politica-de-entrega` | Prazo (preparação + transporte), valor do frete, regiões, transportadoras e rastreamento, recebimento, retirada, atrasos. |
| Garantia | `/garantia` | Garantia legal (90 dias para duráveis, CDC art. 26; prazo de 30 dias para resolver, art. 18), garantia adicional, cobertura e como acionar. |
| Atendimento e contato | `/atendimento` | Canais reais (telefone, WhatsApp, e-mail, horário), dados da empresa, privacidade, **condições de compra completas** e acesso a todas as políticas. |

**Estrutura visual**
- Cabeçalho com trilha de navegação.
- Versão e data de atualização no topo.
- Aviso de versão preliminar.
- Índice **Nesta página**: fixo ao lado no computador e recolhível no celular.
- Seções numeradas com link direto (por exemplo `/trocas-e-devolucoes#reembolso`).
- Navegação entre as políticas.
- No celular, as tabelas viram blocos empilhados.

**Fora dos buscadores por enquanto:** enquanto os textos forem preliminares, as páginas ficam com `noindex`.

### 2.2 Aviso de cookies
- **Botões:** “Aceitar todos”, “Recusar não essenciais”, “Personalizar preferências” e link para a Política de Cookies.
- **Mesmo peso para aceitar e recusar:** mesmo tamanho e mesma cor, de propósito.
- **Não bloqueia o site:** sem “muro”. A pessoa pode navegar e decidir depois; enquanto não decide, **nada opcional roda**.
- **Quando aparece:** na primeira visita, quando a política muda de versão e depois de 12 meses.
- **Teclado:** quem navega pelo teclado chega no aviso logo no começo da página.
- **Botão “voltar ao topo”:** sai da tela enquanto o aviso está aberto.

### 2.3 Preferências
- **Três categorias:**
  - Estritamente necessários: sempre ativos.
  - Desempenho e análise: chave liga/desliga.
  - Publicidade e marketing: chave liga/desliga.
- **Sem pré-seleção:** as categorias opcionais começam desligadas.
- **Ferramentas por categoria:** cada uma mostra as ferramentas em uso. Hoje: “Nenhuma ferramenta desta categoria está ativa”.
- **Mudar depois:** pelo botão “Preferências de cookies” no rodapé de qualquer página, ou na Política de Cookies.
- **Revogar:** botão “Revogar consentimento” na Política de Cookies. Ao revogar, os cookies das ferramentas afetadas são apagados e a página recarrega.

### 2.4 Registro do consentimento
- **Onde fica:** no navegador (`dt-consentimento`).
- **O que guarda:**
  - código aleatório que não identifica a pessoa;
  - versão da política;
  - data de criação e da última alteração;
  - forma da escolha (aceitou todos, recusou, personalizou, revogou);
  - categorias permitidas;
  - histórico das últimas 20 alterações.
- **Validade:** registro vencido (12 meses), de versão antiga ou corrompido não vale. O aviso volta e nada opcional roda.
- **Cópia no servidor (opcional):** basta definir `NEXT_PUBLIC_CONSENTIMENTO_LOG_URL` quando existir um serviço próprio para receber. Vai só código, versão, data, forma e escolhas, sem dado pessoal. **Hoje o registro fica apenas no navegador**, e a Política de Cookies diz isso.

### 2.5 Arquitetura para ferramentas futuras (análise, pixels, publicidade)
- **Registro único:** `src/lib/consent/integracoes.ts`. Cada ferramenta declara categoria, fornecedor, finalidade, cookies, duração, cookies a apagar ao revogar e scripts.
- **Carregamento:** o `ConsentScripts` só carrega os scripts de uma ferramenta **depois** que a categoria dela é liberada. Nenhum script opcional vai no HTML inicial.
- **Já prontos e desligados:** Google Analytics 4 e Meta Pixel. Só passam a existir quando a DT Log configurar, no Render:
  - `NEXT_PUBLIC_GA4_ID` (formato `G-XXXX`);
  - `NEXT_PUBLIC_META_PIXEL_ID` (só números).

  Os IDs são validados antes de entrar no código, para evitar injeção por configuração errada.
- **Política sempre atualizada:** a Política de Cookies e o painel listam automaticamente cada ferramenta ativa, com seus cookies e duração.
- **Para adicionar uma ferramenta nova:**
  1. Inclua o item em `CATALOGO`.
  2. Aumente `VERSAO_POLITICA` em `src/lib/consent/config.ts`. Isso faz todos verem o aviso de novo.
  3. Revise a Política de Privacidade (compartilhamento, transferência internacional).
- **Outras abas:** a escolha feita em uma aba vale nas outras. Se revogar algo que já rodou numa aba, ela recarrega.

### 2.6 Transparência comercial
Componentes em `src/components/legal/Condicoes.tsx`:

| Componente | O que mostra |
|---|---|
| `PrecoInfo` | Preços em R$, por unidade; entrega separada; “Preço a definir” não pode ser comprado. |
| `PagamentoInfo` | Crédito, Débito, Boleto à vista (já informados) + parcelamento e boleto (a preencher) + aviso “hoje os pagamentos não estão ativos”. |
| `EntregaInfo` | Prazo = preparação + transporte por CEP; regiões; aviso “hoje o frete não é calculado”. |
| `CancelamentoInfo` | Desistência em 7 dias (CDC, art. 49) + como cancelar antes do envio. |
| `ReembolsoInfo` | Devolução dos valores na desistência (art. 49, parágrafo único) + forma e prazo. |
| `TrocaDevolucaoInfo` | Desistência, defeito (90 dias) e outras trocas. |
| `RenovacaoInfo` | Valor e periodicidade de renovação. **Não aparece em lugar nenhum**: a loja não tem assinaturas (`LOJA.assinaturas = false`). |
| `CondicoesCompra` | Tudo junto, em versão compacta ou completa. |

**Onde aparecem**
- **Produto:** novo item “Condições de compra”, ao lado de Armação, Lentes e Medidas. No celular abre o painel inferior.
- **Sacola** (página e gaveta): lembrete da desistência em 7 dias + link “Condições de compra”.
- **Checkout**, antes de “Finalizar pedido”:
  - resumo “Antes de finalizar: condições desta compra” (Decreto 7.962/2013, art. 4º);
  - caixa **“Li e aceito os Termos de Uso e as condições desta compra”**, que começa **desmarcada**;
  - aviso informativo sobre a Política de Privacidade. É só informação, não um consentimento embutido.

  Os links do checkout abrem em nova aba, para não perder o que já foi preenchido. “Finalizar pedido” continua desativado porque os pagamentos não estão ativos.
- **Atendimento:** condições completas.

### 2.7 Campos “A preencher”
- **Uma fonte só:** todas as informações empresariais e comerciais ficam em `src/data/empresa.ts`.
- **Como funciona:** cada campo tem `valor` (ou `null` = pendente) e o motivo de ser pedido. O componente `Campo` mostra o valor ou o marcador “A preencher”.
- **Para preencher:** troque o `null` pelo texto definitivo. O site inteiro se atualiza.
- **Ver o que falta:** `npm run pendencias` mostra a lista; `npm run pendencias -- --md` gera em Markdown.
- **O que a loja faz hoje** (pagamentos, frete, conta, assinaturas) fica em `LOJA`. É daí que saem os avisos “Hoje: …”, para o site nunca dizer que algo funciona antes de funcionar.

---

## 3. Arquivos

**Novos**
- `src/data/empresa.ts`: informações da empresa (`INFO`), situação da loja (`LOJA`), prazos legais (`LEI`) e `pendencias()`.
- `src/data/institucional.ts`: lista das páginas e situação dos textos (`TEXTOS.versao`, `TEXTOS.preliminar`).
- `src/lib/consent/config.ts`: versão da política, validade, categorias e registro opcional no servidor.
- `src/lib/consent/registro.ts`: leitura, validação, validade, histórico e revogação (funções puras, testadas).
- `src/lib/consent/integracoes.ts`: ferramentas opcionais, filtro por consentimento e limpeza de cookies.
- `src/lib/consent/armazenamento.ts`: inventário do que o site grava no navegador.
- `src/lib/consent/consent.test.ts`: 13 testes.
- `src/store/consent.ts`: estado do consentimento.
- `src/components/consent/`:
  - `ConsentBanner.tsx`
  - `CookiePreferences.tsx`
  - `Switch.tsx`
  - `ConsentScripts.tsx`
  - `CookiePreferencesButton.tsx`
  - `ConsentStatus.tsx`
- `src/components/legal/`:
  - `Campo.tsx` (`Campo`, `Pendente`)
  - `Condicoes.tsx`
  - `InstitutionalPage.tsx`
- `src/app/`:
  - `politica-de-privacidade/page.tsx`
  - `termos-de-uso/page.tsx`
  - `politica-de-cookies/page.tsx`
  - `trocas-e-devolucoes/page.tsx`
  - `politica-de-entrega/page.tsx`
  - `garantia/page.tsx`
  - `atendimento/page.tsx`
- `scripts/listar-pendencias.ts` (`npm run pendencias`).

**Alterados**
- `src/app/layout.tsx`: aviso, painel e carregador de scripts.
- `src/app/providers.tsx`: lê o registro e sincroniza entre abas.
- `src/components/layout/Footer.tsx`: linha Institucional + “Preferências de cookies”. O resto do rodapé ficou igual.
- `src/components/layout/BackToTop.tsx`: sai da tela com o aviso aberto.
- `src/components/product/ProductDetail.tsx`: “Condições de compra”.
- `src/components/cart/CartContents.tsx`: lembrete de desistência.
- `src/components/checkout/CheckoutView.tsx`: resumo das condições e aceite desmarcado.
- `src/app/globals.css`: estilos de texto corrido e tabelas empilhadas.
- `package.json`: script `pendencias`.

---

## 4. Testes realizados

- **Checagem de tipos, testes e build:**
  - `tsc` sem erros;
  - **71 testes automáticos** passando (13 novos de consentimento e dados);
  - build de produção com as 7 páginas novas.
- **Navegador (iPhone 13, Pixel 7 e computador 1280 px): 33/33, três execuções seguidas, sem erro de console.**
  - Aviso na primeira visita, sem registro gravado antes da escolha.
  - Aceitar e recusar do mesmo tamanho.
  - Painel com as duas chaves desligadas e “Sempre ativos” nos necessários.
  - Escolha personalizada gravada com versão, data e histórico; não pergunta de novo ao recarregar.
  - Rodapé reabre o painel com a escolha atual; recusa registrada no histórico.
  - Política de Cookies mostra a escolha e a tabela.
  - Aceitar todos → revogar.
  - Registro vencido e de versão antiga voltam a perguntar.
  - Teclado chega no aviso logo no começo; Esc fecha o painel.
  - Produto com as 6 condições e sem renovação.
  - Sacola com o lembrete; checkout com resumo, links em nova aba, aceite desmarcado e finalizar desativado.
- **Bloqueio real de scripts (build de teste com IDs fictícios; chamadas interceptadas, nada saiu para a internet): 14/14.**
  - Antes de escolher: zero chamadas ao Google ou à Meta e nenhum script opcional na página, também navegando.
  - Recusar: zero chamadas.
  - Só análise: carrega o Google Analytics e **não** o Meta Pixel.
  - Aceitar todos: carrega o Meta Pixel.
  - Revogar: página recarrega sem scripts, cookies `_ga`, `_ga_…` e `_fbp` apagados, outros cookies mantidos, nenhuma chamada nova.
- **Telas:** 10 páginas × 7 larguras (320 a 1440 px; 375 px com “reduzir movimento”), com o aviso aberto: **0 estouros laterais**, um título por página, sem erros.

---

## 5. Informações que a DT Log precisa fornecer

Lista gerada por `npm run pendencias -- --md` (cada item aparece no site como “A preencher”):

**42 informações pendentes**

### Identificação da empresa e atendimento

- [ ] **Razão social** — Lojas virtuais precisam mostrar o nome empresarial (Decreto 7.962/2013, art. 2º, I). É também quem responde pelos dados (controlador, LGPD). Atenção: o rodapé ainda mostra "Visão de Todos Distribuidora"; confirmar qual é a razão social correta da DT Log. (`razaoSocial`)
- [ ] **CNPJ** — Decreto 7.962/2013, art. 2º, I. (`cnpj`)
- [ ] **Endereço completo (rua, número, bairro, cidade, UF e CEP)** — Endereço físico para localização e contato (Decreto 7.962/2013, art. 2º, II). (`endereco`)
- [ ] **Prazo de resposta do atendimento** — Atendimento eficaz em meio eletrônico (Decreto 7.962/2013, art. 4º, V). (`prazoResposta`)

### Privacidade e dados pessoais (LGPD)

- [ ] **Encarregado pelo tratamento de dados (nome) e seu contato** — A identidade e o contato do encarregado devem ser divulgados (LGPD, art. 41, §1º). Empresas de pequeno porte podem ser dispensadas de indicar um, mas precisam manter um canal de comunicação: confirmar com o jurídico. (`encarregado`)
- [ ] **Canal para pedidos sobre dados pessoais (e-mail ou formulário)** — Para o titular exercer os direitos do art. 18 da LGPD. (`canalPrivacidade`)
- [ ] **Plataforma de e-commerce que vai guardar cadastros e pedidos** — Quem trata dados em nome da DT Log (operador) e onde os dados ficam. (`plataforma`)
- [ ] **Empresa de pagamento (gateway)** — Recebe os dados de pagamento; precisa constar na Política de Privacidade. (`gateway`)
- [ ] **Transportadoras que recebem nome, telefone e endereço** — Compartilhamento de dados para a entrega. (`transportadorasDados`)
- [ ] **País ou região dos servidores de hospedagem e da plataforma** — Transferência internacional de dados (LGPD, art. 33). (`servidores`)
- [ ] **Por quanto tempo guardar o cadastro de clientes sem compras** — Término do tratamento e eliminação (LGPD, arts. 15 e 16). (`retencaoCadastro`)
- [ ] **Por quanto tempo guardar pedidos e notas fiscais** — Prazo das obrigações fiscais: confirmar com a contabilidade. (`retencaoPedidos`)
- [ ] **Medidas internas de segurança (quem acessa os dados, controle de acesso, cópias de segurança)** — Segurança dos dados (LGPD, art. 46). (`segurancaInterna`)
- [ ] **Se a DT Log vai enviar e-mail ou WhatsApp de marketing (e como a pessoa se descadastra)** — Comunicação de marketing depende de consentimento ou outra base legal válida. (`comunicacoes`)

### Preços e pagamento

- [ ] **Parcelamento no crédito (número de parcelas, valor mínimo da parcela e juros)** — Condições de pagamento visíveis antes da compra. (`parcelamento`)
- [ ] **Boleto: vencimento e quando o pedido é confirmado** — Condições de pagamento. (`boleto`)
- [ ] **Descontos por forma de pagamento (se houver)** — Só aparece se a DT Log oferecer. (`descontos`)
- [ ] **O que acontece em caso de erro evidente de preço ou falta de estoque** — Regra de oferta nos Termos de Uso; revisar com o jurídico. (`precoErro`)

### Entrega

- [ ] **Regiões atendidas** — Disponibilidade da entrega (Decreto 7.962/2013, art. 2º, V). (`areaEntrega`)
- [ ] **Prazo para separar e enviar o pedido (dias úteis após a confirmação do pagamento)** — Prazo de entrega = preparação + transporte. (`prazoPostagem`)
- [ ] **Transportadoras ou Correios** — Política de Entrega. (`transportadoras`)
- [ ] **Regra de frete grátis (se houver)** — Só aparece se a DT Log oferecer. (`freteGratis`)
- [ ] **Retirada no local (se houver): endereço e horário** — Só aparece se a DT Log oferecer. (`retirada`)
- [ ] **Como o cliente acompanha a entrega** — Política de Entrega. (`rastreamento`)
- [ ] **O que acontece se ninguém receber ou o endereço estiver errado** — Política de Entrega. (`ausencia`)
- [ ] **O que fazer se a embalagem chegar violada ou o produto danificado** — Política de Entrega. (`avaria`)

### Cancelamento, trocas, devoluções e reembolso

- [ ] **Como pedir cancelamento, troca ou devolução (canal e passo a passo)** — Meio claro para o direito de arrependimento (Decreto 7.962/2013, art. 5º). (`canalTrocas`)
- [ ] **Como o produto volta (código de postagem, coleta) e quem paga esse frete em cada caso** — Política de Trocas e Devoluções. (`logisticaReversa`)
- [ ] **Como o produto deve ser devolvido (embalagem, acessórios, nota fiscal)** — Revisar com o jurídico: não pode impedir o direito de arrependimento. (`condicaoProduto`)
- [ ] **Troca por modelo, cor ou tamanho depois dos 7 dias (se a DT Log oferecer) e o prazo** — Política própria da DT Log. (`trocaOutrosMotivos`)
- [ ] **Como cancelar um pedido antes do envio e o que acontece depois do envio** — Regras de cancelamento. (`cancelamentoPedido`)
- [ ] **Forma de reembolso em cada forma de pagamento (estorno no cartão, depósito etc.)** — Regras de reembolso. (`formaReembolso`)
- [ ] **Prazo para o reembolso** — Regras de reembolso. (`prazoReembolso`)
- [ ] **Se haverá produtos personalizados (por exemplo, com lentes de grau montadas) e as regras para eles** — Revisar com o jurídico. (`personalizados`)

### Garantia

- [ ] **Garantia além da legal: prazo e quem oferece (DT Log ou fabricante de cada marca)** — Garantia contratual complementa a legal (CDC, art. 50). (`garantiaContratual`)
- [ ] **O que a garantia cobre e o que não cobre** — Garantia. (`coberturaGarantia`)
- [ ] **Como acionar a garantia e quais documentos enviar** — Garantia. (`acionarGarantia`)

### Termos de uso e regras de compra

- [ ] **Quem compra na loja: consumidor final, óticas/franqueados (revenda) ou os dois** — Muda as regras aplicáveis: o Código de Defesa do Consumidor protege o consumidor final; compras para revenda seguem o contrato comercial. (`publico`)
- [ ] **Como o cliente recebe a confirmação do pedido (e-mail, WhatsApp)** — Confirmação imediata do pedido (Decreto 7.962/2013, art. 4º, III). (`confirmacaoPedido`)
- [ ] **Idade mínima para criar conta e comprar** — Termos de Uso. (`idadeMinima`)
- [ ] **Cidade e UF do foro (para quem não é consumidor)** — Termos de Uso; para consumidores vale o domicílio deles (CDC, art. 101, I). (`foro`)
- [ ] **Data de publicação das políticas (depois da revisão jurídica)** — Aparece no topo de cada política. (`dataPublicacao`)

---

## 6. Pontos para a revisão jurídica

- **Bases legais da tabela de finalidades** (LGPD, art. 7º).
- **Encarregado ou canal:** se a DT Log se enquadra como agente de pequeno porte e pode dispensar o encarregado, mantendo um canal de comunicação (Resolução CD/ANPD nº 2/2022).
- **Prazos de guarda:** pedidos e notas fiscais (com a contabilidade); cadastro; registros de acesso por 6 meses (Marco Civil, art. 15). Confirmar com o provedor de hospedagem como esses registros são guardados.
- **Operadores e transferência internacional:** contratos com plataforma, pagamento e hospedagem, e onde ficam os servidores (LGPD, art. 33).
- **Regras para revenda (B2B)** e, para consumidores: custos de frete na desistência, condições de devolução e produtos personalizados.
- **Antes de ativar ferramentas de análise ou publicidade:** rever a política e o texto de cada categoria. O desenho do aviso segue as recomendações do *Guia Orientativo — Cookies e proteção de dados pessoais* da ANPD: recusar tão fácil quanto aceitar, sem pré-seleção e com categorias separadas.

## 7. Como publicar a versão final

1. Preencher os campos em `src/data/empresa.ts` até `npm run pendencias` mostrar **0 informações pendentes**.
2. Revisão jurídica dos textos.
3. Em `src/data/institucional.ts`: `TEXTOS.preliminar = false` e nova `versao`. Isso tira o aviso preliminar e o `noindex`. Em `INFO.dataPublicacao`, a data.
4. Quando os pagamentos, o frete ou a conta forem ativados, mudar `LOJA` (os avisos “Hoje: …” saem sozinhos) e o botão “Finalizar pedido” passa a depender só do aceite.
5. Para ativar o Google Analytics ou o Meta Pixel: definir a variável no Render e aumentar `VERSAO_POLITICA`.

## 8. Limites (honestos)

- **Sem afirmação de conformidade:** a estrutura segue boas práticas, mas o site não diz estar em conformidade. Isso depende das informações pendentes e da revisão jurídica.
- **Registro só no navegador:** o registro de consentimento fica no aparelho da pessoa. Um comprovante centralizado exige um serviço próprio (variável `NEXT_PUBLIC_CONSENTIMENTO_LOG_URL`).
- **Aviso mesmo sem ferramentas opcionais:** hoje não há nenhuma, mas o aviso aparece mesmo assim. Foi pedido, e deixa a escolha registrada antes de qualquer ferramenta entrar. Se a DT Log preferir, dá para mostrar o aviso só quando houver ferramentas opcionais.
- **Escolha por navegador:** em outro aparelho ou navegador, a pessoa escolhe de novo.
