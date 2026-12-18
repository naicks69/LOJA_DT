# DT Log — Análise dos materiais e plano de implementação (Fase 1)

Este documento registra a análise feita **antes** do desenvolvimento: estado do projeto,
materiais enviados, prints de referência, benchmark internacional e as decisões de
design e arquitetura tomadas a partir deles.

---

## 1. Estado do projeto

- O repositório `LOJA_DT` estava **vazio** (sem commits, sem código, sem banco, sem
  autenticação, sem carrinho e sem checkout). Não havia funcionalidades a preservar
  nem integrações existentes de pagamento.
- Decisão: criar o projeto do zero com **Next.js 16 (App Router) + TypeScript +
  Tailwind CSS 4**, **Motion** (única biblioteca de animação) e **Zustand** (estado de
  carrinho e favoritos, persistido no navegador). Next.js foi escolhido porque a fase 2
  (produtos, pagamento, frete) exigirá rotas de servidor/API, renderização estática para
  SEO e otimização de imagens nativa.

---

## 2. Materiais enviados (preservados em `assets-originais/`)

### 2.1 `Referencias girando.zip` — 6 vídeos (1280×720, 24 fps, 15 s, com áudio)

| Vídeo original | Modelo apresentado | Ângulos e detalhes | Uso no site |
|---|---|---|---|
| `15.50.42` | ICON — acetato havana rajado, formato gatinho/quadrado (logo "Icon." na haste) | Flutuando de frente → 3/4 → close no logo da haste | **Primeira dobra** — longe 0–1,8 s (frente flutuando) · perto 2,4–4,3 s (frente e aros) e 11,0–13,6 s (traseira girando, logo na haste) |
| `17.25.40` | Bicolor preto + cristal, hastes tartaruga | Frente flutuando com rotação contínua, quase sem cortes | **Primeira dobra** — longe 6,0–8,2 s (3/4 flutuando) · perto 2,02–2,94 s (ponte), 2,98–3,94 s (dobradiça por dentro) e 5,02–5,94 s (ponteira) |
| `16.03.06` | Solar tartaruga octogonal com medalhão dourado, lente degradê marrom | Frente, dobradiça, medalhão em macro, luz de janela | **Primeira dobra** — longe 0,6–1,98 s (3/4) · perto 6,03–7,88 s (dobradiça vista por trás) e 12,03–13,95 s (medalhão em macro) |
| `15.57.38` | ICON — bicolor laranja + tartaruga ("ITALY DESIGN / CE" na haste interna) | Frente, 3/4, close no logo, dobradiça metálica | **Primeira dobra** — longe 0–3,9 s (3/4 flutuando, abre o filme) · perto 5,21–6,42 s (frente e aros) e 12,05–13,95 s (dobradiça e haste interna) |
| `16.08.07` | Bordô com pingente de coração dourado na haste metálica | 3/4, canto da lente, pingente em macro, ponteira | **Primeira dobra** — longe 12,0–14,95 s (frente) · perto 4,03–5,75 s (pingente na dobradiça) e 8,6–10,9 s (haste e ponteira por trás) · **Interlúdio "Em movimento"** (detalhes) |
| `15.00.53` | Solar gatinho rosa com hastes lilás (estilo infantil/teen) | 3/4, canto com rebite, ponteiras, perfil | Até 2026-12-17: primeira dobra e interlúdio "Em movimento". Saiu dos dois a pedido da DT Log; o vídeo segue guardado |

**Filme da primeira dobra** (`scripts/montar-hero.mjs` → `public/media/apresentacao/hero-continuo*`):
desde 2026-12-09 é montado com os vídeos **Full HD** (1920×1080) de
`assets-originais/videos-apresentacao-fullhd/` (ver o `LEIA-ME.md` de lá). Os vídeos HD acima
continuam guardados; ICON laranja, medalhão, bordô e rosa-lilás têm versão Full HD idêntica
(mesmos cortes, nos mesmos tempos), então os trechos indicados na tabela valem para elas.
Entraram três peças novas: solar gatinho ICON preta (vídeos 3 e 6), sem aro com hastes pretas e
esportivo DTRACK vermelho. Preto-cristal e ICON havana saíram por enquanto: só existem em HD e
voltam quando chegarem em Full HD. Depois chegaram mais três vídeos Full HD avulsos, cada um com
giro, close e plano médio: solar infantil azul-marinho com hastes amarelas, preta com hastes de
corrente dourada e óculos de segurança transparente com hastes pretas. Em 2026-12-17 a solar
gatinho rosa com hastes lilás saiu e entraram dois vídeos Full HD novos: VDT KIDS cinza
translúcida com hastes laranja (no lugar da rosa, depois da ICON preta) e solar OZZY tartaruga
com ornamento dourado na haste (depois da corrente dourada). A VDT KIDS cinza também passou a
ocupar o segundo cartão do interlúdio "Em movimento", no lugar da rosa (a pedido da DT Log, por
ter uma cor diferente do bordô ao lado), começando aos 2,05 s do vídeo original.

Para cada armação, o filme mostra a peça inteira e depois dois ou três ângulos de perto (frente
e aros, ponte, dobradiça por dentro, hastes e ponteiras, ornamentos), sempre em trechos sem
cortes internos nem emendas da geração do vídeo (em 2026-12-10 saíram duas que davam um
tranco visível: o salto de um quadro aos 5,15 s do vídeo laranja, nos aros, e o corte aos
9,08 s do vídeo rosa, nas hastes). Todos os trechos, de longe e de perto, usam o quadro original inteiro, na
resolução do vídeo (sem reduzir nem esfumar): até 2026-12-10 os de longe eram reduzidos a
cerca de metade e recolocados no centro, o que tirava nitidez da peça e deixava uma mancha
clara em volta dela. A vinheta do fundo é corrigida e o tom igualado ao cinza do filme; nos
vídeos com sombra marcada ou luz de janela na parede (sem aro, DTRACK, corrente dourada e
segurança) só o tom é igualado, porque clarear a sombra clarearia a peça junto.
No site, o filme ocupa a primeira dobra inteira e passa por trás do menu e da legenda (como na
referência). O tom do fundo é igualado ao cinza da página; a câmera só é desacelerada (por
interpolação de movimento) onde o plano original é curto demais. A passagem de um trecho ao
outro é pelo cinza do fundo: a peça que sai se dissolve no fundo e a próxima surge dele, sem
sobrepor duas imagens. Nas telas em retrato, o quadro tem a proporção dos celulares atuais
(720×1560) e cada trecho entra numa faixa com a largura toda da tela, centrada no detalhe: nos
closes, um recorte de 1080 px do original; nos giros, o quadro inteiro (1920 px), como no
computador; acima e abaixo, a imagem se
dissolve no cinza do fundo. Antes (até 2026-12-17) o retrato era 720×1080 com os closes em recorte
1:1 de 720 px, e no celular a armação ficava ampliada demais — a DT Log pediu menos zoom. O fim do
filme emenda no começo, então o loop não tem costura. Entrega: 1920×1080 (paisagem) e 720×1560
(retrato), sem ampliação.

Ficaram fora: o vídeo com "GENTLE MONSTER" na haste (marca de terceiros), dois vídeos de fundo
escuro (o menu do site, preto, sumiria sobre eles) e, no vídeo 6, o trecho em que a haste aparece
com câmera e botões — não se atribuem à armação recursos que ela não tem.

Os nomes das peças **não foram inventados**: quando a marca aparece no próprio vídeo (ICON,
DTRACK), ela é citada; nos demais, a legenda descreve apenas o que é visível (cor, acabamento).
Os rótulos ficam em `src/data/media.ts` para ajuste.

### 2.2 `Monocromaatica.zip` — 3 vídeos

Em 2026-12-11 a coleção passou a se chamar **Coleção Fotossensível** (antes "Monocromática").
A página foi para `/colecao-fotossensivel`; o endereço antigo redireciona (301).

**Full HD (2026-12-11)**: a DT Log enviou os três filmes em 1920×1080 (15 s cada), que substituem os da
tabela abaixo. Originais em `assets-originais/videos-fotossensivel-fullhd/` (ver o LEIA-ME de lá):
`fotocro_1_FULL` → Dourada, `FOTOCR_2_FULL` → Marrom, `fotocroma_3_FULL` → Creme. Os três mostram as lentes
escurecendo com a luz. `scripts/preparar-fotossensivel.py` gera filme do computador (1920 px) e do celular
(1280 px) sem áudio, pôster e amostra de cor (recorte real da haste), com hash no nome por causa do cache
imutável de `/media`, em `public/media/fotossensivel/`. Do `FOTOCR_2` sai só o primeiro quadro (quase branco,
piscaria a cada volta do filme). Os arquivos antigos de `public/media/monocromatica/` foram removidos; os
originais antigos seguem em `assets-originais/`.

**Teste virtual (2026-12-11)**: ao lado de "Conhecer a coleção" (na home e na página da coleção) fica o botão
"Testar virtualmente". Na primeira versão a linha ficava sobre o filme e o vídeo buscava cada ponto — no computador
da DT Log a resposta não acompanhava o arraste. Versão atual (`src/components/home/LensTest.tsx`), no estilo do
primeiro controle "Sem sol / Sob o sol": o trecho em que a lente escurece virou **quadros reais** do filme (12 por
segundo, WebP 1440 px no computador e 860 px no celular, ~0,4–0,9 MB por cor, gerados por
`scripts/preparar-fotossensivel.py`) desenhados num canvas sobre o filme, com fusão entre quadros vizinhos — a
imagem responde na hora. A linha fica **fora do filme**: no painel ao lado (computador) ou logo abaixo dele
(celular/tablet), com estado ao centro (Sem sol / Escurecendo / Clareando / Sob o sol), marcas, puxador cujo miolo
escurece com a lente, atalhos "Sem sol" e "Sob o sol" e um selo sobre o filme. Ao abrir, uma demonstração leva a
lente do claro ao escuro e de volta (para no primeiro toque; não roda com movimento reduzido). Teclado: setas,
Shift+setas, Home/End, Esc. No celular o "voltar ao topo" sai durante o teste para não cobrir o controle.
Trechos: Creme 6,2–9,6 s e Marrom 3,45–6,4 s (uma só tomada, a lente escurece aos poucos); Dourada 4,6–7,6 s (nesse
filme a lente escurece de uma vez, num corte de câmera aos 6,45 s — com um filme de tomada única o teste fica
gradual também nessa cor).

Filmes anteriores (até 2026-12-11):

| Vídeo original | Conteúdo | Experiência |
|---|---|---|
| `17.00.44` (15 s) | Armação sem aro, hastes creme com emblema. **Entre 2,42 s e 3,92 s a câmera fica parada e as lentes passam do bege claro ao escuro quando a luz do sol entra na cena.** Depois: closes do emblema, haste texturizada e ponteiras. | Vitrine Fotossensível (antes "Monocromática"), cor **Creme** (padrão): o filme inteiro roda sozinho e mostra a lente escurecendo. Desde 2026-12-10 o site usa a versão Full HD do mesmo filme (`Commercial_for_photochromic_glasses_974c33ea_1080p.mp4`, em `assets-originais/videos-monocromatica-fullhd/`). Até 2026-12-10 era a opção "Tecnologia das lentes", com um controle "Sem sol ↔ Sob o sol" feito com os 37 quadros da transição. |
| `16.24.54` (10,8 s) | Armação dourada geométrica sem aro, lentes cinza: lente sem aro, haste com textura geométrica, fixação da lente e ponte, placa pentagonal em relevo, ponteira, vista completa | Vitrine Fotossensível, cor **Dourada** |
| `16.56.20` (6,4 s) | Armação sem aro com hastes marrons e emblema metálico: ponte e plaquetas, emblema na dobradiça, ponteiras, vista completa | Vitrine Fotossensível, cor **Marrom** |

Os textos descrevem apenas o que os vídeos mostram (mudança de tonalidade com o sol,
detalhes visíveis) e o que a DT Log informou. Em 2026-12-10 a DT Log confirmou: as lentes são
fotossensíveis nas três cores (creme, dourada e marrom), do tipo fotocromático — em contato com
raios ultravioleta (UV) escurecem; em ambientes fechados ou sem UV, clareiam de volta. Nenhuma
porcentagem, nível de proteção UV ou outra especificação técnica foi criada.

### 2.3 `Fotos cantinho de peças.zip` — 33 fotos, 17 marcas

Todas as 17 marcas têm foto. Fundos uniformes
(#F0F0F0 ou branco). O fundo foi normalizado para #F0F0F0 com um ganho linear único
(só altera as 3 fotos de fundo branco, em ~6%).

**Padrão único (desde 2026-12-10, a pedido da DT Log, como a referência "Shop by
color" da Warby Parker).** Antes cada marca tinha um recorte diferente (dobradiça,
haste, logo, ângulos e zooms variados), o que deixava a vitrine sem unidade. Agora
todas aparecem do mesmo jeito: o canto esquerdo da frente da armação, visto de frente,
com a mesma altura no quadro — o canto encosta à esquerda (3% de folga), o topo da
armação fica a 19% do topo do quadro e a base da frente logo abaixo da borda de baixo
(110%), então a lente sai pela direita e por baixo na mesma altura em todas as marcas.
Esse **padrão de altura** vale desde 2026-12-17, a pedido da DT Log (referência: a mesma
vitrine "Shop by color"); antes a escala seguia a largura da frente (35%), e as armações
mais altas ou mais baixas terminavam em alturas diferentes. É só um corte 4:5 com
redimensionamento proporcional, sem redesenho ou distorção; nas fotos de 2000 px o
recorte tem cerca de 520 a 730 px reais, levados a 600 px quando ficam abaixo disso. Configuração reproduzível: `scripts/recortes-marcas.json` e
`scripts/recortar-marcas.py` (`npm run media:marcas`); os arquivos ficam em
`public/media/marcas/cantos/`. Como `/media` é servido com cache de 1 ano, o script põe um
hash do conteúdo no nome de cada arquivo e gera `src/data/brand-files.ts` com os endereços:
uma foto trocada ganha endereço novo e aparece para todos sem precisar limpar o cache.

| Marca | Foto usada no recorte | Observação | Foto inteira (página da marca) |
|---|---|---|---|
| DT EYEWEAR | DT EYEWEAR | | DT EYEWEAR |
| VDT | VDT2.0 | | VDT2.0 |
| ICON | ICON | | ICON |
| VDT GOLD | VDT GOLD1 | | VDT GOLD1 |
| ICON CLIPON | ICON CLIPON1 | Pedido da DT Log em 2026-12-10: mostrar o clip erguido e a armação logo abaixo, deixando claro que é um clip-on. No padrão de altura (2026-12-17), o topo do clip fica na linha de cima e a base da armação logo abaixo da borda | ICON CLIPON1 |
| VDT GOLD CLIPON | VDT GOLD CLIPON1 | Igual à ICON CLIPON: o clip erguido e a armação logo abaixo, no mesmo padrão de altura | VDT GOLD CLIPON1 |
| BEE | BEE1 | | BEE1 |
| VDT KIDS | VDT KIDS1 | | VDT KIDS1 |
| MAIARA E MAIARISA | MAIARA E MAIARISA3 | Foto nova (2026-12-10), ainda de 1080 px | MAIARA E MAIARISA3 |
| RIO | RIO3 | Foto nova (2026-12-10), 2000 px | RIO3 |
| VDT SOLAR | VDT SOLAR1 | | VDT SOLAR1 |
| VDT+ | VDT+1 | | VDT+2 |
| VDT KIDS SOLAR | VDT KIDS SOLAR1 | | VDT KIDS SOLAR1 |
| DTRACK | DTRACK3 | Foto nova (2026-12-10), ainda de 1080 px | DTRACK3 |
| VDT TEENS | VDT TEENS3 | Foto nova de frente (2026-12-10), 2000 px; a antiga, em ângulo, continua guardada | VDT TEENS3 |
| VDT TITANIO | VDT TITANIO1 | | VDT TITANIO1 |
| ÓCULOS DE SEGURANÇA | OCULOS DE SEGURANÇA1 | | OCULOS DE SEGURANÇA1 |

Em 2026-12-10 a DT Log enviou fotos novas de frente para RIO, MAIARA E MAIARISA e
DTRACK (guardadas sem alteração como RIO3.webp, MAIARA E MAIARISA3.webp e DTRACK3.webp;
as fotos antigas continuam em assets-originais). São de outros modelos dessas marcas,
então a foto inteira da página da marca também passou a usar a foto nova, para o recorte
e a foto inteira mostrarem a mesma armação. A RIO nova tem 2000 px e ficou no nível das
demais. MAIARA E MAIARISA e DTRACK continuam em 1080 px, então o canto delas tem só
~300 px reais (levados a 600 px com Lanczos e nitidez leve) e fica mais suave que as
demais. Fotos de 2000 px dessas duas, no mesmo enquadramento de frente, melhoram o
resultado sem mudar código (basta rodar `npm run media:marcas`).

### 2.4 Tina — embaixadora digital da DT Log

Desde 2026-12-10 a apresentação usa `Personagem 3D DT LOG Acenando.png` (enviada pela
DT Log dentro de um .rar; guardada sem alteração em `assets-originais/tina/`): a Tina de
corpo inteiro, acenando, com a camisa polo da DT Log e fundo transparente. A DT Log a
definiu como **a embaixadora digital da marca** (em 2026-12-10 o termo era "garota-propaganda";
em 2026-12-11 a DT Log pediu "embaixadora digital"), responsável por uma comunicação mais
didática e bem-humorada com os clientes — "a cara da marca e da empresa". Ela apresenta
os lançamentos e também as notícias e as promoções do site (informado em 2026-12-10;
nenhuma notícia ou promoção foi criada — entram só com conteúdo real da DT Log). Na seção de
lançamentos ela aparece em pé no quadro, com o balão "Oi! Eu sou a Tina.", sem selo nem
legenda de "imagem de referência" (pedido da DT Log). Nesta imagem ela não usa óculos,
então continua **não** sendo exibida como se usasse os lançamentos; as imagens dela com
cada modelo entram nos cards da vitrine. A imagem anterior (`Tina - Essencia.webp`,
apresentando o spray "Essências") continua guardada, mas saiu do site.

**Imagem nova de corpo inteiro (2026-12-17):** a pedido da DT Log, a Tina da seção de
lançamentos passou a ser `Tina acenando - 2026-12-17.webp` (1024×1535, fundo transparente,
mesma pose, camisa polo da DT Log por fora da calça, sem óculos), guardada sem alteração em
`assets-originais/tina/` e publicada como `public/media/tina/tina-acenando-v2.webp` (cópia
idêntica; nome novo porque /media tem cache imutável). `Personagem 3D DT LOG Acenando.png`
segue guardada, mas saiu do site. As imagens da cintura para cima (abaixo) não mudaram.

**Tina de Novidades (2026-12-17):** a pedido da DT Log, o card de "Novidades com a Tina"
(página inicial e /novidades) e as imagens de compartilhamento da página inicial e de Novidades
passaram a usar `Tina acenando sorriso fechado - 2026-12-17.webp` (1024×1535, corpo inteiro,
fundo transparente, sorriso fechado, sem óculos), guardada sem alteração em
`assets-originais/tina/` e publicada como `public/media/tina/tina-novidades.webp` (cópia
idêntica). A Tina da cintura para cima (abaixo) saiu desses lugares, mas continua nas páginas de
conteúdo e como origem do avatar redondo.

**Tina até a cintura (2026-12-17, à tarde):** a pedido da DT Log, o card de "Novidades com a
Tina" (página inicial e /novidades) e o quadro "Oi! Eu sou a Tina." dos destaques e dos lançamentos
passaram a usar `Tina meio corpo sorriso fechado - 2026-12-17.webp` (1024×1535, da cintura para
cima, sorriso fechado, fundo transparente, sem óculos), apoiada na base do quadro: no card de
Novidades, no canto inferior direito, como a antiga; no quadro dos destaques, centralizada (pedido
da DT Log). Guardada sem alteração em `assets-originais/tina/` e publicada como
`public/media/tina/tina-cintura.webp` (cópia idêntica). A de corpo inteiro com sorriso fechado
ficou só nas imagens de compartilhamento; `tina-acenando-v2.webp` saiu do site (o original segue
guardado).

**Banco de testes e conta de teste (2026-12-18):** o site está ligado ao banco grátis do Neon em
São Paulo (conferido em `/api/saude`, trecho `banco`). As tabelas da conta são criadas sozinhas quando
o servidor sobe. A página da conta (`/conta`, ícone de pessoa do topo) cria a conta, entra e sai, só
para os e-mails da variável `CONTA_TESTE_EMAILS` do Render (item AY do formulário); sem a lista, volta a
tela de demonstração. O endereço antigo `/conta/teste` leva para `/conta`. Detalhes de segurança em `docs/SEGURANCA.md`, 4.1.

**Pedido de teste, administrador e trava de 20 peças (2026-12-18):** a pedido da DT Log, o cadastro
pede o CNPJ da loja (só quem compra é loja com CNPJ), menos para os e-mails de administrador da
variável `CONTA_ADMIN_EMAILS` do Render (item BC do formulário). Com login, o catálogo, a peça e a
sacola mostram o preço da Tray, buscado no servidor. A primeira compra precisa de no mínimo 20
peças, somando as unidades: com menos, a sacola e o checkout travam o botão de seguir para o
pagamento, e o servidor recusa também. O pedido é gravado no banco como "aguardando pagamento" (o
pagamento é o boleto que a DT Log envia; o site não cobra nada) e aparece em `/conta`. O
administrador vê os pedidos de todas as lojas e muda a situação (pago, cancelado...); pedido
cancelado não conta como primeira compra, então dá para testar a trava de novo. Os textos de
pagamento passaram a dizer só "boleto da DT Log". Detalhes em `docs/SEGURANCA.md`, 4.2.

**Clique na marca abre o catálogo (2026-12-17):** a pedido da DT Log, clicar numa marca leva direto
ao catálogo filtrado por ela (`/armacoes?categoria=<marca>`), com todas as peças e cores da marca.
Vale para a vitrine "Compre por marca" da página inicial, o menu Marcas do topo, o menu do celular,
a busca e a trilha da página da peça (função `catalogoDaCategoria` em `src/data/categories.ts`). A
página da marca (`/marcas/<marca>`) continua no ar, aberta pela página "Marcas" e pelo botão
"Conhecer a marca" do catálogo. Enquanto o catálogo real não tem peças publicadas, o catálogo
filtrado mostra "As peças estão chegando", com a fotografia real de uma armação da marca. No
celular, a fileira de categorias rola sozinha até a marca escolhida.

**Segunda imagem (2026-12-10):** `tina_acenando_site01.png` (de `tina_acenando_site01.rar`;
dentro dele o arquivo se chamava `785ef9b8-be01-4908-897d-ad78eaf8dabe.png`), 1024×1536,
fundo transparente — a Tina da cintura para cima, acenando, sem óculos. Guardada sem
alteração em `assets-originais/tina/`. A foto termina no quadril e corta o cotovelo na
borda direita, então no site ela fica sempre encostada no canto inferior direito do quadro.
`scripts/recortar-tina-rosto.py` gera dela `tina-meio-corpo.webp` e o avatar redondo
`tina-rosto.webp`.

#### Novidades com a Tina (notícias e promoções)

- Home: seção "Novidades com a Tina", logo depois de Lançamentos, com as 3 mais recentes.
  Página completa em `/novidades` (link no rodapé) e uma página por item em `/novidades/[slug]`.
- **Lista vazia de propósito** (`src/data/news.ts`): nenhuma notícia ou promoção foi
  inventada. Enquanto estiver vazia, a Tina (meio corpo) avisa num balão: "Psiu! Ainda não
  tenho novidade nem promoção para contar. Quando tiver, você fica sabendo primeiro — aqui mesmo."
- Cada item: tipo (notícia ou promoção), data de início, título, resumo, fala da Tina
  (com o avatar dela), texto completo, imagem e link opcionais. Promoção exige "válida até".
- Regras automáticas: item com data futura só aparece a partir do dia marcado (horário
  de Brasília); promoção some da home e da lista no dia seguinte ao último dia válido, e a
  página dela passa a dizer "Promoção encerrada em …". As páginas se regeram a cada hora
  e o navegador confere a validade de novo, para uma promoção vencida nunca aparecer como ativa.
- Para publicar, a DT Log envia: título, texto, imagem (se houver), a data em que entra e,
  nas promoções, o que vale e até quando. A fala da Tina pode vir pronta ou ser sugerida
  e aprovada antes de ir ao ar.

#### Destaques — as mais vendidas (2026-12-11)

A DT Log enviou 4 fotos de armações (2000×2000, fundo #F0F0F0) e 4 da Tina usando
armações, pedindo para casar cada armação com a foto certa da Tina. Originais guardados
sem alteração em `assets-originais/destaques/` (as imagens vieram coladas na conversa,
sem nome de arquivo; foram nomeadas pela ordem da vitrine). `scripts/preparar-destaques.py`
só enquadra a foto da armação no formato do card (sem redimensionar nem mexer na cor) e
copia a da Tina byte a byte.

| Vitrine | Armação | Foto da Tina | Como foi conferido |
| --- | --- | --- | --- |
| Destaque 01 | Gatinho cinza translúcida, cantos superiores pretos (frente) | Ajeitando os óculos | Única cinza translúcida com cantos pretos |
| Destaque 02 | Gatinho preta brilhante (frente) | Mão no queixo | Aro preto, arredondado embaixo |
| Destaque 03 | Metal fino dourado com plaquetas transparentes (frente) | Mão no queixo | Única de metal; na foto da Tina o metal parece mais prateado |

A quarta foto de armação (óculos de sol gatinho preto de lente escura, logo "icon." na
haste) é **a mesma armação do Destaque 02**, segundo a DT Log, que pediu (2026-12-11) para
tirá-la da vitrine junto com a foto da Tina apontando. As duas ficam guardadas em
`assets-originais/destaques/fora-do-site/` e não entram no site.

Nome, marca e preço ainda não foram informados: os cards mostram "Destaque 0N",
"Preço a definir" e "Detalhes em breve" (sem página de produto), com o selo "Mais vendida".

### 2.5 Logo DT LOG

**O nome da loja é DT Log.** Em 2026-12-14 a DT Log enviou o logo oficial
(`logo_dt_log_2.rar` → `assets-originais/identidade/DT LOG - logo oficial 02.png`):
letras "DT LOG" de traço regular e o "sorriso" em pincel sob "OG". Ele substituiu a
versão anterior (vetorizada do logo "Suporte e administrativo", letras mais pesadas,
guardada em `assets-originais/identidade/DT LOG - logo.jpg`).
O site usa o desenho vetorizado (`scripts/vetorizar-logo.py` → `src/components/brand/dtlog-paths.ts`,
2,8 KB, menos de 1% de diferença em relação ao PNG): mesmas letras e mesma pincelada,
todo em preto como o original (pedido da DT Log em 2026-12-14; antes o sorriso era vermelho),
no cabeçalho, menu, rodapé, ícones e imagens de compartilhamento. O título padrão do site é
"DT Log" e a imagem de compartilhamento da página inicial traz a Tina com "Novidades com
a Tina.". O site usa somente o nome DT Log: a DT Log não tem mais relação com a
distribuidora anterior (pedido de 2026-12-14). A exceção é o rodapé, que a DT Log pediu
para manter igual (e-mail e "© DT Log · Visão de Todos Distribuidora").

"DT EYEWEAR" continua apenas como uma das 17 marcas/linhas do catálogo.

### 2.6 Fornecedores homologados (2026-12-11) — página `/fornecedores`

Fonte: planilha do cliente "Resumo de Grifes por Fornecedor" (grifes, como pedir, pedido
mínimo e pagamento de cada um). Dados em `src/data/suppliers.ts`; nada foi acrescentado
além da planilha e dos links enviados.

| Fornecedor | Acesso | Observação |
| --- | --- | --- |
| Luxottica | Solicitar cadastro à DT Log (WhatsApp) → myEssilorLuxottica (`https://my.essilorluxottica.com/`); WhatsApp da DT para grifes fora da plataforma | O link enviado era uma tela de login com códigos de sessão (expiram); usamos o endereço de entrada, que leva ao mesmo login. |
| RobSol | WhatsApp da DT Log | — |
| Marchon | Solicitar cadastro à DT Log (WhatsApp) → `https://mvp.marchon.com.br` | O endereço redireciona para um IP sem HTTPS; o navegador pode avisar. |
| HB | Solicitar cadastro à DT Log (WhatsApp) → catálogo `catalogo.hb.com.br` | Pedido mínimo: R$ 1.000,00 (a planilha trazia só "1000"; o cliente confirmou que é em reais). |
| GO Eyewear | WhatsApp da DT Log | — |
| Safilo | WhatsApp da DT Log | — |

- **Logos**: arquivos oficiais, sem alteração, guardados em `assets-originais/fornecedores/`
  e copiados com hash no nome por `scripts/preparar-fornecedores.py` (gera
  `src/data/supplier-logos.ts`). Origem: site de cada fornecedor (Marchon, RobSol, Safilo,
  HB, GO Eyewear) e Wikimedia Commons (EssilorLuxottica — luxottica.com hoje redireciona
  para o grupo). O uso das logos depende de autorização dos fornecedores.
- **Cadastro**: nas três plataformas (Luxottica, Marchon e HB) a loja só entra depois que a DT Log
  faz o cadastro dela (informado pelo cliente em 2026-12-11). Por isso o botão principal desses cartões é
  "Solicitar cadastro à DT Log" e o link da plataforma vem em segundo.
- **WhatsApp**: todos os botões abrem `wa.me/5511915652523` com uma mensagem pronta
  citando o fornecedor (`whatsappLink` em `src/lib/site.ts`).
- **Layout (2026-12-11)**: o cliente pediu a aba mais bonita e com mais animação. Foram mostrados três modelos
  (busca por grife, capítulos e vitrine); o escolhido foi **capítulos** (`src/components/suppliers/SupplierChapters.tsx`):
  passo a passo do cadastro com linha que se desenha, palco fixo com o logo que troca conforme a rolagem (computador)
  e um capítulo por fornecedor com as grifes em letras grandes. Os endereços `/fornecedores/modelo-*` levam à página.
- **Ficha de condições**: texto formal, em três linhas — *Como pedir* (passos numerados), *Pedido mínimo*
  (uma linha por grife, ex.: "Ray-Ban — 60 peças") e *Pagamento*. Na Luxottica, "Demais grifes: cerca de 25 peças
  cada", com a observação de que após o primeiro pedido a compra passa a ser unitária na plataforma.
- **Menu**: "Fornecedores" entrou no cabeçalho e no rodapé. No computador o item "Início"
  saiu do cabeçalho (a logo já leva à página inicial) para os seis itens caberem sem
  encostar na logo entre 1024 e 1280 px; no menu do celular "Início" continua.

---

## 3. Prints de referência

| Print | O que demonstra | Onde é aplicado |
|---|---|---|
| 1. Gentle Monster (primeira dobra) | Produto gigante flutuando em fundo claro, navegação mínima, nome do produto + CTA centralizados embaixo | Primeira dobra: filme contínuo em tela cheia, por trás do menu e da legenda; armações trocam sozinhas passando pelo cinza do fundo, alternando a peça inteira e detalhes de perto em vários ângulos; título curto centralizado embaixo, sobre o filme |
| 2. Gentle Monster (Explore the Tech) | Imagem grande arredondada à esquerda; à direita título, seletor em pílula e texto curto | Seção Fotossensível: filme à esquerda; à direita título curto, seletor de cor com amostras redondas (recortes reais da haste), texto sobre a lente e um gancho. Trocar a cor mantém o segundo do filme; sem controles de vídeo. Até 2026-12-10 eram duas abas ("Tecnologia das lentes" e "Qualidade e construção"), com título enorme acima |
| 3. Warby Parker (Shop by color) | Recortes de cantinhos das armações, rótulo em pílula branca, setas no canto, fundo contínuo | "Compre por marca" com as 17 marcas, em faixa lateral com setas, arrasto e barra de progresso. Em 2026-12-11 a faixa deixou de rolar na vertical (os recortes ainda não vistos ficavam 40 px abaixo e a primeira volta da roda do mouse ia para a faixa em vez da página) |
| 4. Warby Parker (recém-chegados) | Cards com foto, nome, preço, cores; favorito e "Experimentar"; ao passar o mouse aparece a pessoa usando o produto | Vitrine com troca para a Tina usando o mesmo óculos. Desde 2026-12-10, na home ela mostra **Destaques** ("As mais vendidas": armações que estão vendendo bastante, segundo a DT Log; `src/data/highlights.ts`); os lançamentos ficam em `/lancamentos` |

---

## 4. Benchmark → decisões concretas

| Pergunta | Observação nas referências | Decisão para a DT Log |
|---|---|---|
| 1. Primeira dobra | GM: um produto, enorme, sem ruído. Apple: produto protagonista | Filme real em tela cheia (desktop e mobile); legenda mínima centralizada sobre o filme, sem seletor nem arraste |
| 2. Vídeo e animação | Nike: vídeo como campanha. Apple: animação guiada pela rolagem | Hero com parallax leve na rolagem; interlúdio em vídeo com parallax |
| 3. Catálogos grandes | Ray-Ban: filtros laterais, ordenação, contagem de resultados | Catálogo com filtros reais por categoria/cor/preço/disponibilidade, busca e ordenação refletidas na URL. Desde 2026-12-11 as categorias são as marcas da DT Log (mais Essência, Acessórios, Elo e Vew) |
| 4. Marcas e coleções | Warby: navegação visual por recortes | Vitrine horizontal de 17 recortes, setas, arraste e barra de progresso |
| 5. Hover e transições | Warby: produto → pessoa usando. GM: transições suaves | Hover troca para Tina (toque no mobile); zoom suave nos recortes |
| 6. Página de produto | Ray-Ban/Oakley: galeria grande, cores, detalhes técnicos em blocos | Galeria + seletor de cor + blocos "Armação" e "Lentes" exibidos apenas quando houver dado |
| 7. Escolha de cor/modelo | Warby: bolinhas de cor no card | Swatches no card e na página do produto |
| 8. Sofisticação × compra | Aesop: editorial com respiro; Ray-Ban: compra direta | Tipografia editorial, mas CTA de compra sempre visível |
| 9. Mobile | Todas: menus em tela cheia, vitrines com rolagem lateral | Menu em tela cheia, vitrines com snap, carrinho em gaveta de altura total |
| 10. Confiança | Oakley/Apple: características explicadas | Seções explicativas usam só informação comprovada pelos materiais |

---

## 5. Direção de arte

- **Paleta**: preto `#0B0B0C`, branco `#FFFFFF`, cinzas `#F0F0F0 / #D4D4D2 / #8A8A87 / #3A3A38`,
  vermelho `#E3141B` (somente destaques, progresso, estados ativos e foco).
- **Ritmo de fundos**: hero (estúdio cinza) → Fotossensível (branco) → Marcas (#F0F0F0)
  → Em movimento (preto) → Destaques (branco) → Novidades com a Tina (#F0F0F0) → chamada final (branco)
  → Rodapé (#F0F0F0). A seção "Explore / Para cada rosto, um caminho" (categorias) saiu da home em 2026-12-11.
- **Rodapé (2026-12-11)**: simples, pela referência enviada pelo cliente. Fundo cinza-claro; atendimento em
  destaque com botão do WhatsApp; colunas Contato, Loja e Conta; formas de pagamento (crédito, débito e boleto
  à vista) e selo de segurança. Contatos iguais aos da loja virtual anterior: telefone e WhatsApp
  (11) 91565-2523, e-mail dtlog@visaodetodos.com, segunda a sexta das 9h às 18h (`CONTACT` em `src/lib/site.ts`).
  Em 2026-12-14 a DT Log pediu para manter o rodapé igual, com o e-mail e "© DT Log · Visão de Todos Distribuidora".
  Saiu o "DT LOG" gigante do fim da página, a lista das 17 marcas e as categorias. O selo é próprio e diz só
  o que é verdade (conexão HTTPS); selos de terceiros (Google, "Loja Protegida") pedem a verificação oficial
  deles no domínio do site antes de aparecer.
- **Espaços e alturas (2026-12-11)**: seções com respiro menor (80–96 px no computador) e mídias
  com altura tirada da largura da própria coluna, limitada à área útil da tela (descontado o cabeçalho).
  Assim vídeos, fotos e a Tina aparecem inteiros durante a rolagem, mesmo em telas baixas (ex.: 1268×602).
- **Voltar ao topo (2026-12-11)**: botão redondo no canto inferior direito de todas as páginas
  (`src/components/layout/BackToTop.tsx`). Aparece depois de descer ~560 px e some com menu, busca ou sacola
  abertos. Visual mínimo, a pedido da DT Log: círculo preto pequeno (44 px, o mínimo confortável para o
  toque) com a seta branca, sem o anel vermelho de progresso da primeira versão. A subida é animada quadro a quadro com curva
  suave (começa e termina devagar, 0,6–1,4 s conforme a distância), sem o salto do scroll nativo; qualquer rolagem,
  toque ou tecla no meio do caminho interrompe a animação. Com movimento reduzido, a volta é direta.
- **Fotos instantâneas (2026-12-11)**: o next/image deixou de otimizar as fotos no servidor a cada pedido
  (no Render, a conversão para AVIF levava 6–13 s por foto ainda não pedida e chegava a derrubar o site com
  erro 502). `scripts/gerar-variantes-imagens.py` gera, para cada foto de `public/media`, versões WebP em
  96/256/384/640/1080/1600 px (só as menores que o original; JPG/PNG ganham também um WebP no tamanho
  original) em `_v/` dentro da mesma pasta, com hash no nome, e o manifesto `src/data/image-variants.ts`.
  O loader `src/lib/image-loader.ts` (configurado em `next.config.ts`) aponta cada largura pedida para a
  versão pronta, servida como arquivo estático com cache de um ano. Os originais não mudam. Na home, as
  fotos da vitrine de destaques (inclusive a da Tina no hover), da faixa de marcas e da Tina carregam junto
  com a página. **Ao trocar ou incluir uma foto em `public/media`, rodar o script de novo.**
- **Seletores (2026-12-11)**: as listas de escolha nativas do navegador (azul do sistema) deram lugar a um
  seletor próprio, `src/components/ui/Select.tsx`, usado no "Ordenar por" do catálogo e no "Estado" do
  checkout (`SelectField`). Painel branco com cantos arredondados, título em caixa alta com o ponto vermelho,
  item escolhido com o círculo preto de "ok" e destaque cinza no item em foco; abre para cima quando falta
  espaço. Funciona com mouse, toque e teclado (setas, Home/End, Enter, Esc e letra inicial), como a lista
  nativa. Qualquer nova lista de escolha do site deve usar esse componente.
- **Categorias do catálogo (2026-12-11)**: a pedido da DT Log, saíram as categorias genéricas ("Armações de
  grau", "Óculos de sol", "Clip-on", "Infantil", "Teens", "Esportivo", "Leitura", "Segurança") e o filtro
  "Marca". Em `/armacoes`, tanto os botões do topo quanto o filtro "Categoria" listam as 17 marcas, na ordem da
  vitrine, e depois **Essência, Acessórios, Elo e Vew** (`src/data/categories.ts`). Essas quatro ainda não têm
  fotos nem produtos: já aparecem para receber o cadastro. Cada produto tem uma categoria só, no campo
  `category` de `src/data/catalog/products.json` (ex.: `"category": "vdt-gold"` ou `"category": "elo"`). Os
  endereços antigos com `?marca=` continuam funcionando e viram `?categoria=`. A grafia com acento
  (Essência, Acessórios) foi escolhida pelo site; ajustar em `src/data/categories.ts` se a marca for escrita de
  outro jeito.
- **Tipografia**: Archivo variável (eixos de largura e peso) — títulos expandidos, rótulos
  condensados em caixa alta. O site inteiro usa só a Archivo, **sem itálico**, inclusive nos destaques
  ("história.", "Tina", "chegando."), que seguem o estilo do texto em volta. Histórico de 2026-12-11: os
  destaques usavam a Instrument Serif itálica; a DT Log pediu uma fonte mais comercial, de loja, escolheu a
  Archivo itálica entre seis opções e, no mesmo dia, pediu para tirar o itálico.
- **Movimento**: curvas `expo-out`, revelações de 0,8–1,2 s, microinterações de 200–300 ms,
  respeito total a `prefers-reduced-motion` (vídeos não iniciam sozinhos e animações de
  transformação são desligadas).

---

## 6. Arquitetura

```
assets-originais/        materiais originais, intocados
public/media/            versões otimizadas (vídeos sem áudio, pôsteres, recortes)
scripts/                 geração reproduzível das mídias
src/app/                 rotas (home, armacoes, produto/[slug], marcas, marcas/[slug],
                         lancamentos, colecao-fotossensivel, fornecedores, favoritos,
                         checkout, conta)
src/components/          brand, layout, home, catalog, product, checkout, ui, media
src/data/                marcas, mídia, lançamentos, categorias, cores, fornecedores, produtos (JSON)
src/lib/                 catálogo (dados só no servidor; regras em catalog-rules), validação, pedidos
src/store/               carrinho, favoritos e estado de interface
```

### Preparação para a fase 2 (produtos)

- `src/data/catalog/products.json` começa **vazio**. Cada produto aceita: nome, código,
  marca, preço, fotos, cores, descrição, características, disponibilidade, estoque e
  variações (ver `src/types/catalog.ts`). O carregamento valida cada item.
- Lançamentos: `src/data/launches.ts` define os espaços; cada um recebe o `slug` do
  produto e a foto da Tina com **o mesmo óculos** (`public/media/tina/`).
- Pagamento, frete, pedidos e autenticação: estrutura de interface pronta, **sem
  simulação**. Botões que dependem dessas integrações ficam desativados e explicam o motivo.
- Itens de demonstração (catálogo e página de produto) são opcionais, sinalizados como
  "Demonstração", sem preço e sem fotos de óculos, apenas para visualizar a estrutura.

### Integração com a Tray (2026-12-14)

A DT Log começa só com a API da Tray; o SavWin (preço e estoque direto da fonte) entra
quando as chaves dele chegarem. Enquanto isso, preço e estoque vêm da Tray, que o SavWin
já atualiza.

- `src/lib/tray/` (só servidor): `config.ts` lê `TRAY_API_ADDRESS`, `TRAY_CONSUMER_KEY`,
  `TRAY_CONSUMER_SECRET` e `TRAY_CODE` (sem elas a integração fica desligada);
  `auth.ts` gera a chave de acesso com o code e a renova sozinha; `client.ts` lê a API
  respeitando o limite (180 consultas/min), em páginas de 50, renovando a chave no 401;
  `map.ts` converte a peça da Tray no produto do site: referência = sequencial do SavWin,
  categoria pelo nome/marca, sem estoque → "Indisponível", sem foto ou sem preço → nada
  é inventado, descrição em texto (o HTML da Tray nunca entra na página).
- `npm run tray:diagnostico` (só leitura): faz o login, lê peças, marcas e categorias,
  mostra um resumo e salva as respostas em `.tray-cache/` (fora do git, sem custo).
- Próximo passo, com os dados reais: conferir o encaixe nas categorias e trocar a fonte
  de `src/lib/catalog.ts` (hoje o `products.json`) pela Tray, com estoque e preço
  conferidos no servidor antes de criar o pedido. Desde 2026-12-16 o catálogo já é lido
  só no servidor: o navegador recebe os produtos pela página ou por `/api/busca` e
  `/api/catalogo/produtos` (ver `docs/AUDITORIA-GERAL.md`).
- Plugin oficial da Tray para IAs (tray-api-claude-code.tray.com.br, lido em 2026-12-14):
  chave de acesso vale 3 h, a de renovação 30 dias, e o code seria de **uso único**. Por isso
  `auth.ts` aceita um `TrayTokenStore` para guardar as chaves renovadas; o diagnóstico usa
  `.tray-cache/chaves.json`. No site no ar, o lugar das chaves (disco persistente ou banco)
  é decidido quando o catálogo for ligado. Se o code for gasto nos testes, gera-se outro no
  painel da Tray (Meus aplicativos → Acessar) para o site no ar.
- Estoque em tempo real: a Tray avisa por webhook (POST x-www-form-urlencoded) nos escopos
  `product_stock`, `product_price`, `product`, `variant_stock` e `variant_price`. Por padrão
  só `order` vem ligado; os outros pedem chamado no suporte da Tray com a URL do site. Abrir
  esse chamado só depois que a rota de aviso existir no site.
- Variações: a documentação oficial usa `/products/variants`; o plugin fala em `/variants`.
  Vale a oficial; conferir com a loja real.

### Catálogo importado da Tray, sem preço (2026-12-18)

A consulta pública da Tray (`GET https://ecommerce.visaodetodos.com.br/web_api/products`,
sem chave) já traz as peças, as fotos e a ficha técnica. A DT Log decidiu que **o preço aparece
só para a loja que entrou com login** (como na vitrine da Tray). Então:

- `npm run tray:importar` (só leitura; `scripts/tray-importar.ts`) lê as peças ativas
  (`available=1`) e a ficha de cada uma (`GET /products/:id`), no máximo ~3 consultas por segundo,
  e grava `src/data/catalog/products.json` e `src/data/catalog/importacao.json` (data e total).
  `npm run tray:importar -- --conferir` só mostra o resumo. Neste ambiente de nuvem, rode com
  `NODE_USE_ENV_PROXY=1` (o fetch do Node não usa o proxy sozinho).
- `src/lib/tray/publico.ts` converte cada peça: categoria pelo número da categoria na Tray e pelo
  começo do nome (ICON / VDT GOLD dividem a categoria 9), fotos do CDN da Tray
  (`images.tcdn.com.br`, liberado na CSP), ficha (material, formato, gênero, RX, cor, medidas de
  lente/ponte/haste como a Tray escreve). **Nenhum preço** entra: nem `price`, nem o
  "Preço Cliente Final" da descrição. Ficam de fora: peças escondidas da loja, nomes que citam a
  Visão de Todos (o nome só aparece no rodapé), MAKE (categoria 75, sem categoria no site) e
  peças cujo nome não bate com a categoria (ex.: "VDT 50128 C1" na categoria ICON / VDT GOLD).
- O teste `src/data/catalog/products.test.ts` falha se alguma peça tiver preço ou citar a rede.
- No site: "Preço para lojistas" no cartão e na página da peça; o botão vira "Compra para
  lojistas" (desligado) e um aviso diz que o acesso das lojas está em preparação. O catálogo
  mostra 24 peças por vez ("Ver mais peças") e a página da marca, 12, com link para todas.
- Próximo passo: preço vindo do servidor só para a sessão de uma loja logada (Better Auth),
  nunca no HTML de visitante nem no repositório (que é público).
- Atenção: a API pública da Tray entrega o preço a qualquer pessoa, embora a vitrine peça
  login. Vale perguntar à Tray se isso é esperado.
