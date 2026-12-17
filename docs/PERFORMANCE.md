# Performance do e-commerce — DT Log (DT Eyewear)

Relatório técnico de 15/12/2026: medições antes e depois, gargalos encontrados e melhorias aplicadas.

- **Evidências completas:** [`docs/evidencias/performance-2026-12-15/`](evidencias/performance-2026-12-15/) (todas as medições, por execução, e o resumo do Lighthouse).
- **Onde foi medido:** build de produção (`next build` + `next start`) rodando no contêiner de desenvolvimento, com o mesmo código que vai ao Render. Rede e processador foram limitados por software para simular cada aparelho (tabela da seção 2).
- **Ferramentas:** um roteiro próprio com o Chromium do Playwright (`scripts/performance/medir.cjs` e `comparar.cjs`) e o Lighthouse 12. As duas são gratuitas e rodam localmente. Nenhum serviço externo ou pago foi usado e nenhum dado de visitante saiu do contêiner.
- **No site no ar:** só leituras depois da publicação (seção 6.4).

## 1. Resumo

**Todas as páginas medidas ficaram "boas" nas três métricas do Google (LCP, CLS e INP), em todos os perfis, inclusive no celular em 3G.** Antes, 7 combinações de página e aparelho estavam fora do "bom" (4 no celular intermediário, 2 no celular em 3G e 1 no tablet).

| O que mudou | Antes | Depois |
| --- | --- | --- |
| Página inicial no celular intermediário: tempo até o maior conteúdo (LCP) | 4,90 s (ruim) | **1,10 s** |
| Página inicial no celular em 3G (LCP) | 9,63 s (ruim) | **1,78 s** |
| Coleção Fotossensível no celular (LCP) | 5,15 s (ruim) | **1,10 s** |
| Catálogo no celular / no 3G (LCP) | 3,13 s / 6,06 s | **0,74 s / 1,28 s** |
| Salto de layout (CLS): Marcas no celular / catálogo no tablet | 0,192 / 0,145 | **0 / 0** |
| Página inicial no computador: dados baixados nos primeiros 15 s | 23,2 MB | **5,5 MB** (−76%) |
| Página inicial no celular: página pronta (`load`) | 9,7 s | **3,7 s** |
| Processador ocupado na abertura (TBT), página inicial no celular | 306 ms | **194 ms** |
| Lighthouse, página inicial (nota de performance): celular / computador | 62 / 97 | **76 / 98** |

**Principais causas e soluções:** o maior texto da primeira dobra e o filme da Coleção esperavam o JavaScript para aparecer (agora vêm no HTML e aparecem no primeiro desenho); filmes e 25 fotos abaixo da dobra disputavam a conexão com a primeira dobra (agora esperam a página carregar); o catálogo era montado só no navegador (agora vem pronto do servidor); a fonte provisória era mais estreita que a da marca e fazia o texto pular (agora é calibrada); e fotos e filmes ganharam formatos modernos (AVIF: 37% menor; AV1: 46 a 78% menor), sem mudar enquadramento nem aparência.

**Nenhum elemento visual foi retirado.** As mudanças visíveis são pequenas: o aviso de cookies aparece junto com a página, em vez de subir na tela depois (seção 4.1), e, no celular, o cabeçalho tem fundo branco quase opaco em vez de vidro fosco (seção 4.4).

**Ponto de atenção:** na Coleção Fotossensível, no computador e no tablet, o número do LCP subiu (280 → 484 ms e 452 → 996 ms), ainda bem dentro do "bom". É um efeito de como o Chrome conta a entrada suave do filme: na prática, o filme começa a aparecer mais cedo do que antes (seção 5.3).

## 2. Como foi medido

Cada página foi aberta **3 vezes por perfil** (2 vezes no 3G), sempre com o navegador limpo, e o relatório usa a **mediana**. Em cada abertura o roteiro:

1. carrega a página e anota **LCP**, **FCP**, **CLS**, **TBT** e os bytes baixados até o `load` e nos primeiros 15 s;
2. rola a página até o fim, anotando quadros lentos (acima de 50 ms) e deslocamentos de layout;
3. faz as interações principais (abrir a busca, trocar a cor da Coleção Fotossensível, trocar a categoria no catálogo, avançar o trilho de marcas, a galeria do produto) e anota o **INP**.

| Perfil | Tela | Processador | Rede |
| --- | --- | --- | --- |
| Computador | 1440 × 900 | normal | 20 Mbit/s, 40 ms |
| Tablet | 820 × 1180, toque | 2× mais lento | 9 Mbit/s, 90 ms |
| Celular intermediário | 412 × 915, toque | 4× mais lento | 1,6 Mbit/s, 150 ms (4G ruim) |
| Celular em 3G | 412 × 915, toque | 4× mais lento | 0,7 Mbit/s, 300 ms |

Páginas: início (`/`), catálogo (`/armacoes`), produto (`/produto/demonstracao-01`), Coleção Fotossensível e marcas.

**Referência do Google** para as três métricas que contam (Core Web Vitals): LCP bom até 2,5 s; CLS bom até 0,1; INP bom até 200 ms. Nas tabelas, ✓ é bom, ~ é "precisa melhorar" e ✗ é ruim.

**Limites da simulação:** a rede simulada parte de um servidor local, sem o tempo de resposta do Render (no plano gratuito, a primeira visita depois de 15 minutos parado leva de 30 a 60 s para acordar o servidor, e isso nenhum ajuste no site resolve). O servidor local serve por HTTP/1.1; o Render, por HTTP/2, que divide melhor a conexão. Os números absolutos variam entre execuções; a comparação antes × depois foi feita na mesma máquina, nas mesmas condições.

## 3. Gargalos encontrados

Medidos no "antes" (versão `5ed181c`, a que estava no ar). Detalhe de cada execução em `docs/evidencias/performance-2026-12-15/antes-*.txt`.

| # | Gargalo | Evidência | Impacto |
| --- | --- | --- | --- |
| G1 | O maior texto da primeira dobra da página inicial era o **aviso de cookies**, que só era montado depois do JavaScript. A legenda do filme de abertura também esperava o JavaScript para aparecer | Lighthouse (celular): LCP 6,5 s, sendo **6,0 s de espera pelo JavaScript** ("render delay", 93%) | Página inicial: LCP de **4,9 s no celular** e **9,6 s no 3G** (ruim) |
| G2 | **Filmes baixando junto com a primeira dobra.** O filme de abertura (16,9 MB em H.264) começava a baixar na hidratação, disputando a conexão com o resto da página; os três filmes da Coleção Fotossensível (4,6 a 5,0 MB cada) tinham `preload="auto"` | Computador: **23,2 MB baixados nos primeiros 15 s** (22,7 MB de vídeo); tablet: 15,5 MB | Conexão ocupada, `load` atrasado, consumo de dados do visitante |
| G3 | **25 fotos abaixo da dobra com prioridade de primeira dobra** (`loading="eager"`): 17 marcas do trilho, 6 destaques e 2 da Tina | 25 `<link rel="preload">` no HTML da página inicial; no celular, 1,07 MB de fotos e `load` só aos **9,7 s** | Disputavam a conexão com o que aparece primeiro |
| G4 | **Catálogo montado só no navegador.** A página saía com um esqueleto cinza e era montada quando o JavaScript chegava | Celular: LCP 3,1 s (3G: **6,1 s**). Tablet: **CLS 0,145**: a troca do esqueleto pelo catálogo empurrava o rodapé, que estava à vista | Conteúdo tardio e salto de layout |
| G5 | **Filme da Coleção Fotossensível e fotos do topo das marcas invisíveis até o JavaScript** (efeito de revelação que começa com opacidade zero) | Celular: LCP **5,1 s** na Coleção e **2,5 s** em Marcas | Primeira dobra vazia por segundos |
| G6 | **Salto quando a fonte da marca chega.** Enquanto a Archivo baixa, o texto aparece numa fonte provisória. A provisória automática era uma só, calibrada para o texto normal, mas nos títulos a Archivo é **10% mais larga que o Arial (semi-expandida) e 26% (expandida)**; em aparelhos sem Arial (Android, Linux), nem essa calibração valia. Quando a Archivo chegava, o título "Compre por marca." ganhava uma linha | Celular, `/marcas`: **CLS 0,192** aos 2,5 s; o parágrafo e a grade desciam 39 px | Página "pulando" no celular |
| G7 | **Código de menu, busca, sacola lateral e preferências de cookies em todas as páginas**, mesmo que a pessoa nunca abra | ~950 KB de JavaScript (300 KB compactados) por página; **55% não chega a rodar** na visita (cobertura do Chromium). Lighthouse (celular): 4,2 s de trabalho no processador, TBT 590 ms | Processador ocupado no celular |
| G8 | **Cada toque num filtro do catálogo ia ao servidor** (`router.replace`), embora os dados já estivessem na página | Um pedido ao servidor por toque | Resposta do filtro atrasada em conexão lenta |
| G9 | **Animações com custo desnecessário:** desfoque do cabeçalho sobre o filme rolando no celular; sublinhado do menu animando a largura e pílula das marcas animando o recuo (os dois recalculam o layout a cada quadro); troca de frases do hero rodando mesmo fora da tela; `will-change` permanente em 17 fotos | Leitura do código (a rolagem medida não teve quadros lentos relevantes: 0 a 2 em ~200) | Risco de engasgo em celular fraco e bateria |
| G10 | **Formatos antigos:** fotos só em WebP; filmes só em H.264 | — | Bytes a mais em todo carregamento |

## 4. Melhorias realizadas

Nenhum elemento visual foi retirado. O filme de abertura, a legenda com as frases, o trilho das marcas, os filmes da Coleção Fotossensível, o teste virtual da lente, as revelações na rolagem e as fotos da Tina continuam iguais; o que mudou foi **quando** e **em que formato** cada coisa chega.

### 4.1 Carregamento

- **Primeira dobra sem esperar o JavaScript** (G1, G5): a legenda do filme de abertura, o filme da Coleção Fotossensível e as fotos do topo das páginas de marca entram com uma animação em CSS (`entrada-legenda` e `entrada-dobra`, em `src/app/globals.css`). O movimento é o mesmo de antes (subida curta com esmaecimento, mesma curva), mas começa no primeiro desenho da página, e não depois do JavaScript. A entrada ficou um pouco mais curta: a legenda levava 0,35 s de espera + 1,1 s; agora são 0,1 s + 0,7 s (as fotos e o filme do topo, 0,8 s em vez de 1 s). As revelações ao rolar a página continuam com a duração original.
- **Aviso de cookies no HTML, junto com a página** (G1): o aviso vai pronto do servidor e aparece no primeiro desenho, sem animação de entrada (antes, ele subia na tela depois que o JavaScript rodava). No celular, ele é o maior texto da primeira dobra, e o Chrome só conta como exibido um texto que entra esmaecendo quando o esmaecimento termina. Com uma entrada de 0,45 s, o LCP do celular ficava em 2,6 s, porque o texto só era contado quando a fonte da marca chegava; sem a entrada, cai para o primeiro desenho (medição na seção 5). A saída, ao aceitar ou recusar, continua animada. Se o aviso voltar depois (painel de preferências fechado sem decidir), entra animado.
- **Quem já respondeu não vê o aviso piscar:** um script de uma linha no `<head>` (`SCRIPT_AVISO_RESPONDIDO`, em `src/lib/consent/config.ts`) esconde o aviso antes do primeiro desenho. As regras de consentimento não mudaram: nada opcional roda antes da resposta, e o script lê o mesmo registro, com a mesma versão da política e a mesma validade (um teste automático confere que os dois concordam).
- **Catálogo montado no servidor** (G4): `/armacoes` lê os filtros da URL no servidor e vem inteiro no HTML, já com a categoria, a cor ou a busca do link. O esqueleto cinza saiu. Sem JavaScript, a página mostra o catálogo e um aviso de que os filtros precisam dele.
- **Filtros sem ida ao servidor** (G8): trocar a categoria, a cor, o preço ou a ordem atualiza o endereço com o histórico do navegador (`history.replaceState`, que o Next sincroniza), e a lista muda na hora. O link continua compartilhável.
- **Código sob demanda** (G7): menu do celular, busca, sacola lateral e preferências de cookies (`src/components/layout/CamadasSobDemanda.tsx`) só baixam depois que a página termina de carregar, ou na hora, se a pessoa tocar no botão antes disso.
- **O que não aparece de cara espera** (G2, G3): filmes e o código sob demanda esperam o `load` e um respiro do processador (`src/lib/carregamento.ts`). As 25 fotos abaixo da dobra voltaram ao carregamento sob demanda normal (`loading="lazy"`).
- **Prioridade certa**: o pôster do filme de abertura e o da Coleção Fotossensível são pedidos com prioridade alta (são o que aparece primeiro); as duas primeiras marcas da lista também.

### 4.2 Imagens

- **AVIF além do WebP** (G10): `scripts/gerar-variantes-imagens.py` gera, para cada foto e em cada largura, uma versão AVIF. A qualidade é escolhida foto a foto: a mais leve que fica **tão fiel ao original quanto a WebP** (comparação pixel a pixel por SSIM) e menor que ela. Se nenhuma serve, aquela largura fica só em WebP. Resultado: **53 das 55 fotos exibidas no site ganharam AVIF, em 254 versões: 2,1 MB, contra 3,4 MB das WebP equivalentes (37% menos)**. As duas restantes são logos sem perda, que ficam em WebP. As imagens de compartilhamento das redes sociais (`public/media/og`) ficam de fora: vão como JPG original e não aparecem nas páginas.
- **Componente `Foto`** (`src/components/media/Foto.tsx`): troca direta do `next/image`. Quando a foto tem AVIF, vira um `<picture>` com `<source type="image/avif">`; o navegador que entende AVIF baixa a AVIF, os outros seguem com a WebP. Larguras, `sizes`, `lazy`, `width`/`height` e `fill` são os mesmos do `next/image`.
- **Sem distorção:** a AVIF tem exatamente as dimensões e o enquadramento da WebP (conferido por teste e visualmente). Nenhuma foto foi recortada, esticada, retocada ou trocada; os originais em `public/media` não foram alterados (só arquivos novos em `_v/`).
- **Responsivas e sem salto:** cada foto continua com várias larguras (96 a 1600 px) e `sizes` por tela; todas têm dimensões ou caixa com proporção fixa (`aspect-*`/`fill`), então a foto não empurra o layout ao chegar.

### 4.3 Vídeos

- **AV1 além do H.264** (G10): `scripts/gerar-videos-av1.py` gera uma versão AV1 de cada filme, mesma resolução, mesmo enquadramento, mesmos quadros-chave (o teste da lente continua indo ao quadro exato) e sem áudio. Só aceita a versão se ela ficar fiel (SSIM ≥ 0,975 em relação ao H.264) e pelo menos 20% menor. Resultado:

| Filme | H.264 | AV1 | Redução | Fidelidade (SSIM) |
| --- | --- | --- | --- | --- |
| Abertura (computador, 1920 × 1080, 60 s) | 16,85 MB | 4,31 MB | 74% | 0,9969 |
| Abertura (celular, 720 × 1560; até 2026-12-17 era 720 × 1080, 4,24 MB / 1,73 MB) | 3,36 MB | 1,58 MB | 53% | 0,9984 |
| Fotossensível creme / dourada / marrom (1080p) | 4,59 / 4,97 / 4,93 MB | 1,25 / 1,59 / 1,57 MB | 68 a 73% | 0,9970 a 0,9972 |
| Fotossensível, versões de celular (720p) | 1,67 / 1,93 / 1,77 MB | 0,78 / 0,99 / 0,95 MB | 46 a 53% | 0,9967 a 0,9969 |
| "Em movimento": pingente coração / gatinho (720p) | 2,36 / 2,08 MB | 0,69 / 0,46 MB | 71 e 78% | 0,9964 e 0,9970 |
| "Em movimento", versões de celular (480p) | 0,89 / 0,78 MB | 0,48 / 0,32 MB | 47 e 59% | 0,9962 e 0,9966 |

- **Quem recebe AV1** (`src/lib/video/formato.ts`): só o navegador que diz tocar AV1 "com certeza" e, pela Media Capabilities API, **sem engasgo**. Em celular e tablet, exige também decodificação **por hardware** (para não gastar bateria); sem essa garantia, fica o H.264. Os arquivos H.264 continuam no site, intactos.
- **Sob demanda e depois do resto:** nenhum filme vem no HTML; cada um ganha o endereço só depois do `load` e quando está perto da tela (o de abertura, que já está na tela, logo depois do `load`). Na Coleção Fotossensível, só o filme da cor escolhida baixa por inteiro; as outras cores baixam o começo, e a cor que a pessoa mira (cursor, foco ou toque na amostra) passa a baixar inteira antes do clique, para a troca continuar instantânea.
- **Pôster adequado:** cada filme tem pôster (primeiro quadro), em versão de celular e de computador; o da primeira dobra vem com prioridade alta.
- **Sem áudio automático:** todos os vídeos são `muted`, sem trilha de áudio no arquivo, e não há reprodução com som.
- **Celular:** versões próprias (720 × 1560 em retrato para a abertura, na proporção da tela; 720p e 480p para os demais), agora também em AV1 onde o aparelho decodifica por hardware.
- **Economia de dados:** com "economizar dados" ligado ou em 2G, os filmes não baixam; fica o pôster.
- **Movimento reduzido:** o filme de abertura fica parado no primeiro quadro, como antes.

### 4.4 Animações

- **Só `transform` e `opacity` nas animações contínuas e de passar o mouse** (G9): o sublinhado do menu passou de largura para escala horizontal; o deslize do nome na pílula das marcas passou de recuo (padding) para deslocamento. O visual é o mesmo.
- **Cabeçalho sem desfoque no celular:** o vidro fosco (`backdrop-blur`) sobre o filme rolando por baixo pesa na placa de vídeo do celular. Lá o fundo é branco quase opaco (95%), de aparência praticamente igual; do tablet para cima o vidro fosco continua.
- **Nada calculando fora da tela:** a troca de frases do hero para quando o hero sai da tela (o filme já parava). Os `will-change` permanentes das 17 fotos do trilho saíram (o navegador cria a camada só durante a animação).
- **Movimento reduzido:** as entradas novas em CSS (legenda e primeira dobra) somem com `prefers-reduced-motion`, além da regra geral que já existia. Conferido no navegador (seção 6).
- **Rolagem:** os efeitos ligados à rolagem (filme de abertura, "Em movimento", cabeçalho) já usavam valores de movimento do Motion, sem recriar a página a cada quadro; ficaram como estavam.

### 4.5 Fonte

- **Fontes provisórias calibradas** (G6): enquanto a Archivo baixa, o texto aparece numa provisória (Arial; Liberation Sans no Linux; Helvetica; Roboto no Android) ampliada para ter **a mesma largura média da Archivo** em cada largura usada no site: texto normal, títulos semi-expandidos, títulos expandidos e rótulos condensados, cada uma com face normal e negrito (`@font-face "archivo Provisoria…"` em `src/app/globals.css`). A linha de base é a mesma. Conferido no Chromium: a provisória fica em média a menos de 1% da largura da Archivo (a frase mais distante, 3%), e o título de `/marcas` quebra nas mesmas linhas com as duas fontes. A Archivo continua sendo a fonte do site; nada muda depois que ela carrega.

## 5. Métricas antes e depois

"Antes" é a versão que estava no ar (`5ed181c`); "depois" é esta versão. Mesma máquina, mesmos perfis (seção 2), mediana de 3 aberturas (2 no 3G). ✓ bom, ~ precisa melhorar, ✗ ruim. A comparação completa, com os bytes por tipo de arquivo, está em [`comparacao-antes-depois.md`](evidencias/performance-2026-12-15/comparacao-antes-depois.md).

### 5.1 Core Web Vitals e dados baixados

| Perfil | Página | LCP | CLS | INP | TBT | Baixado em 15 s |
| --- | --- | --- | --- | --- | --- | --- |
| Computador | Início | 720 ms ✓ → **272 ms** ✓ | 0 → **0** | 64 → **64 ms** | 0 → **0 ms** | 23,2 MB → **5,5 MB** |
| Computador | Catálogo | 516 ms ✓ → **220 ms** ✓ | 0 → **0** | 40 → **32 ms** | 0 → **0 ms** | 492 → **546 KB** |
| Computador | Produto | 344 ms ✓ → **240 ms** ✓ | 0 → **0** | 40 → **32 ms** | 0 → **0 ms** | 509 → **574 KB** |
| Computador | Coleção Fotossensível | 280 ms ✓ → **484 ms** ✓ | 0 → **0** | 48 → **72 ms** | 0 → **0 ms** | 5,0 MB → **1,8 MB** |
| Computador | Marcas | 400 ms ✓ → **372 ms** ✓ | 0 → **0** | 40 → **32 ms** | 0 → **0 ms** | 661 → **756 KB** |
| Tablet | Início | 1,40 s ✓ → **480 ms** ✓ | 0 → **0** | 72 → **80 ms** | 55 → **22 ms** | 15,5 MB → **9,0 MB** |
| Tablet | Catálogo | 1,01 s ✓ → **380 ms** ✓ | 0,145 ~ → **0** ✓ | 64 → **48 ms** | 80 → **24 ms** | 472 → **528 KB** |
| Tablet | Produto | 964 ms ✓ → **392 ms** ✓ | 0 → **0** | 72 → **56 ms** | 66 → **12 ms** | 476 → **515 KB** |
| Tablet | Coleção Fotossensível | 452 ms ✓ → **996 ms** ✓ | 0 → **0** | 72 → **48 ms** | 79 → **39 ms** | 15,2 MB → **9,6 MB** |
| Tablet | Marcas | 772 ms ✓ → **784 ms** ✓ | 0 → **0** | 56 → **48 ms** | 39 → **40 ms** | 728 → **778 KB** |
| Celular intermediário | Início | 4,90 s ✗ → **1,10 s** ✓ | 0,001 → **0,001** | 96 → **104 ms** | 306 → **194 ms** | 2,8 → **2,7 MB** |
| Celular intermediário | Catálogo | 3,13 s ~ → **740 ms** ✓ | 0 → **0** | 88 → **72 ms** | 310 → **122 ms** | 439 → **489 KB** |
| Celular intermediário | Produto | 972 ms ✓ → **704 ms** ✓ | 0,007 → **0** | 96 → **72 ms** | 330 → **157 ms** | 457 → **498 KB** |
| Celular intermediário | Coleção Fotossensível | 5,15 s ✗ → **1,10 s** ✓ | 0 → **0** | 56 → **56 ms** | 288 → **175 ms** | 2,6 → **2,6 MB** |
| Celular intermediário | Marcas | 2,54 s ~ → **1,64 s** ✓ | 0,192 ~ → **0** ✓ | 96 → **72 ms** | 285 → **103 ms** | 648 → **736 KB** |
| Celular em 3G | Início | 9,63 s ✗ → **1,78 s** ✓ | 0,001 → **0,001** | 140 → **116 ms** | 380 → **228 ms** | 2,0 → **1,2 MB** |
| Celular em 3G | Catálogo | 6,06 s ✗ → **1,28 s** ✓ | 0 → **0** | 96 → **80 ms** | 438 → **181 ms** | 439 → **489 KB** |
| Celular em 3G | Produto | 1,79 s ✓ → **1,23 s** ✓ | 0,007 → **0** | 76 → **76 ms** | 335 → **236 ms** | 457 → **498 KB** |

Todas as medições de INP ficaram bem abaixo de 200 ms antes e depois: as interações já respondiam rápido; o ganho de INP é pequeno.

**Página pronta (`load`):** início no celular 9,7 → **3,7 s**; no 3G 22,3 → **8,3 s**; no computador 1,4 → **0,4 s**. Na rolagem até o fim de cada página, os quadros lentos (acima de 50 ms) ficaram entre 0 e 3 em cerca de 200, antes e depois (sem engasgo perceptível nos dois casos).

### 5.2 Lighthouse (página inicial)

| | Celular, antes | Celular, depois | Computador, antes | Computador, depois |
| --- | --- | --- | --- | --- |
| Nota de performance | 62 | **76** | 97 | **98** |
| LCP | 6,5 s | **5,1 s** | 1,2 s | **0,9 s** |
| FCP | 1,0 s | **0,9 s** | 0,3 s | **0,2 s** |
| TBT | 590 ms | **250 ms** | 20 ms | **0 ms** |
| CLS | 0 | **0** | 0 | **0** |
| Speed Index | 2,9 s | **2,4 s** | 1,0 s | 1,2 s |
| Trabalho no processador | 4,2 s | **2,5 s** | 1,2 s | **0,8 s** |
| Peso total da carga | 8,9 MB | **5,6 MB** | 19,7 MB | **6,3 MB** |
| Fotos com tamanho maior que o necessário | 167 KB | **29 KB** | 76 KB | **0** |

**Por que o Lighthouse do celular ainda mostra LCP de 5,1 s, se a medição direta deu 1,1 s:** no modo padrão, o Lighthouse não limita a carga: carrega a página sem limite e **estima** como seria no celular. Na nossa leitura, como a carga local sem limite termina o JavaScript antes do primeiro desenho, a estimativa supõe que o texto dependa de todo o JavaScript. Para tirar a dúvida, o Lighthouse foi rodado também com a limitação aplicada de verdade (modo `devtools`, mesma rede e processador do celular): **LCP 1,7 e 1,8 s, igual ao primeiro desenho, nota 78 e 82** (duas execuções). Nesse modo o Speed Index sai alto (9 s) porque o filme de abertura nunca para de mudar a tela; não indica lentidão. Detalhes em [`lighthouse-resumo.txt`](evidencias/performance-2026-12-15/lighthouse-resumo.txt).

### 5.3 Leitura dos números

- **Onde o número piorou — Coleção Fotossensível no computador e no tablet** (LCP 280 → 484 ms e 452 → 996 ms; continua "bom"). Antes, o filme entrava por uma animação de JavaScript, depois que o JavaScript carregava; o Chrome conta o primeiro quadro desse tipo de animação, e o filme levava mais 1 s para terminar de aparecer. Agora a mesma subida com esmaecimento é feita em CSS e começa no primeiro desenho (284 ms no computador, 488 ms no tablet), com 0,8 s; o Chrome conta o fim dela. Pelas durações, o filme termina de aparecer cerca de 0,2 s antes do que antes. No celular, onde o JavaScript demorava, a mesma mudança levou o LCP de 5,15 s para 1,10 s. A entrada foi mantida porque faz parte da apresentação do filme.
- **Aviso de cookies e LCP:** com a entrada animada do aviso na primeira pintura, a página inicial no celular ficava em 2,57 s (rodada intermediária, [`depois-intermediario-aviso-com-entrada.txt`](evidencias/performance-2026-12-15/depois-intermediario-aviso-com-entrada.txt)): o Chrome só contava o texto do aviso quando a página era redesenhada com a fonte da marca. Sem a entrada, o texto é contado no primeiro desenho (1,10 s). Diagnóstico em [`diagnostico-lcp-aviso-cookies.txt`](evidencias/performance-2026-12-15/diagnostico-lcp-aviso-cookies.txt).
- **Páginas sem filme baixam de 40 a 90 KB a mais** (+7 a 14%): o catálogo vem completo no HTML, as fotos da primeira dobra chegam dentro da janela medida e o JavaScript total da visita cresceu cerca de 7% (318 → 340 KB compactados na página inicial). Esse acréscimo vem do mapa das versões AVIF (o site precisa saber quais fotos têm AVIF), da escolha do formato de vídeo e da divisão do código em partes sob demanda. O que mudou foi **quando** ele roda: menu, busca, sacola e preferências saíram do carregamento inicial, e o processador ficou menos ocupado (TBT no celular intermediário caiu de 37 a 64% em todas as páginas; Lighthouse: 4,2 → 2,5 s de trabalho no processador). Depois da medição, as imagens de compartilhamento das redes sociais saíram do mapa de fotos, porque o site não as exibe (−2 KB compactados em todas as páginas).
- **JavaScript não usado:** continua em ~55% do que é baixado na visita; a maior parte é do React, do Next e da biblioteca de animação, que vêm inteiros (seção 7).
- **Vídeo no celular:** a página inicial baixa o mesmo total em 15 s (2,8 → 2,7 MB), mas a divisão mudou: fotos 1,0 MB → 229 KB e filme de abertura 1,3 → 2,0 MB. Sem as fotos de baixo disputando a conexão, o filme que está na tela chega antes.

## 6. Testes

### 6.1 Aparelhos e conexões

| Onde | Como | Resultado |
| --- | --- | --- |
| Computador, tablet, celular intermediário e celular em 3G | Medição completa (seção 5), com rede e processador limitados | Tudo "bom" nas três métricas |
| iPhone 13, Pixel 7, iPad Mini e computador 1440 px | Roteiro de estabilidade: páginas sem erro, sem rolagem lateral, aviso de conexão cabendo na tela | Aprovado |
| Computador, iPad Mini e Pixel 7 | Capturas de tela de início, catálogo, Coleção Fotossensível, marcas e produto; console do navegador | Visual igual ao anterior; nenhum erro no console |
| Celular com "economizar dados" ou 2G | Regra de código (`conexaoEconomica`, em `src/lib/video/formato.ts`); não simulado no navegador | Filmes não baixam; fica o pôster |

Limite: os testes usam o Chromium com limitação por software. Não houve teste em aparelho físico nem em Safari/iPhone real; o AV1 só é usado onde o navegador garante decodificação suave (e, no celular e tablet, por hardware), e os demais recebem o H.264 de sempre.

### 6.2 Testes de regressão

Detalhe completo em [`testes-regressao.txt`](evidencias/performance-2026-12-15/testes-regressao.txt).

| Bateria | Resultado |
| --- | --- |
| Testes automáticos (Vitest) e verificação de tipos | **259 de 259**; tipos sem erro |
| Conferência das melhorias (roteiro próprio) | **23 de 23**: aviso de cookies no HTML; nenhum filme no HTML; filme de abertura em AV1 no computador, pedido depois do `load` e tocando; todos os vídeos sem som; 25 fotos com AVIF; aviso não pisca para quem já respondeu; menu e busca abrem antes do `load`; celular recebe a versão de celular do filme; catálogo pronto no HTML com o filtro do link; filtro troca o endereço sem ir ao servidor; nenhum erro no console |
| Estabilidade no navegador (`scripts/estabilidade/verificar-navegador.cjs`) | **30 de 30** |
| Segurança no navegador (`scripts/seguranca/verificar-navegador.cjs`) | **10 de 10** |
| Segurança no servidor de demonstração (`scripts/seguranca/teste-demonstracao.sh`) | **87 de 87** |

Um teste de estabilidade foi ajustado: o que confere se o texto aparece **sem JavaScript** passou a esperar as entradas em CSS terminarem (no máximo 3 s) antes de procurar texto invisível. Sem o ajuste, ele pegava a entrada no meio; 1,5 s depois, todos os textos estavam visíveis, mesmo com o JavaScript desligado. O teste continua reprovando texto que só aparece com JavaScript.

### 6.3 Movimento reduzido

Com `prefers-reduced-motion: reduce`, conferido no navegador: a legenda, o aviso de cookies e as peças da primeira dobra (página de marcas) aparecem sem animação, e o filme de abertura fica parado no primeiro quadro. As revelações ao rolar seguem a regra geral de movimento reduzido que já existia (`MotionConfig`), que não foi alterada.

### 6.4 No site no ar

Depois da publicação (versão `aa9a64e`, conferida em `/api/saude`), só leituras: pedidos GET e aberturas da página inicial, sem formulários, sem login e sem carga.

| Conferência | Resultado |
| --- | --- |
| Aviso de cookies no HTML, sem entrada animada | Sim |
| `src` de vídeo no HTML | Nenhum (os filmes só vêm depois do `load`) |
| Fotos com `<source type="image/avif">` na página inicial | 25; a AVIF é servida como `image/avif` |
| Filme de abertura em AV1 e em H.264 | Os dois servidos (`video/mp4`, cache de 1 ano) |
| Catálogo com filtro no link (`/armacoes?categoria=dt-eyewear`) | Pronto no HTML, já filtrado, sem esqueleto |
| Imagem de compartilhamento (`/media/og/…jpg`) | Servida como antes |

LCP da página inicial no site publicado (Render, com a mesma limitação de rede e processador dos perfis): **celular intermediário 0,99 e 1,02 s; computador 0,82 s; celular em 3G 1,69 s**, sempre igual ao primeiro desenho. No computador, o número é maior que no servidor local porque inclui a ida e volta até o Render.

## 7. O que não foi feito, e por quê

| Item | Por que ficou de fora |
| --- | --- |
| Biblioteca de animação em versão reduzida (`LazyMotion` do Motion) | O site usa animações de layout e arraste, que exigem o pacote completo; a economia seria de ~15 a 20 KB compactados, mexendo em 28 arquivos. O ganho não compensa o risco agora. O código que só é usado depois de um toque (menu, busca, sacola, preferências) já saiu do carregamento inicial |
| Animações de altura nos painéis que abrem e fecham (filtros, menu, detalhes do produto, checkout) | Só acontecem quando a pessoa toca, duram menos de meio segundo e mexem numa área pequena. Trocar por `transform` mudaria o visual do painel; não apareceram quadros lentos na medição |
| "Puxar para atualizar" no catálogo usa um ouvinte de toque não passivo | É o que permite segurar o gesto nativo do Chrome (que recarregaria a página inteira). Ele só age com a página no topo e o gesto para baixo; o INP medido no catálogo ficou bom em todos os perfis |
| Fotos da Tina um pouco maiores que o necessário em alguns celulares | O Lighthouse aponta ~165 KB: a largura ideal cai entre duas versões prontas (384 e 640 px). Criar uma versão intermediária exige refazer todas as versões de todas as fotos; o ganho é pequeno e ficou para quando houver fotos novas |
| Primeira visita depois de o servidor "dormir" | No plano gratuito do Render, o servidor dorme depois de 15 minutos sem visitas, e a primeira visita espera de 30 a 60 s. Não é código: é plano de hospedagem (item Y do formulário de pendências) |
| Pôster do filme de abertura como métrica de LCP | O Chrome não conta imagens que cobrem a tela inteira como "maior conteúdo"; por isso o LCP da página inicial é o texto da legenda ou do aviso de cookies. O pôster, que é o que a pessoa vê primeiro, já vem com prioridade alta |

## 8. Como repetir a medição

```bash
npm run build
```

```bash
npx next start -p 3400
```

Em outro terminal (o roteiro só lê páginas e abre e fecha menus; ele bloqueia o envio ao monitoramento do site para a medição não gerar avisos de lentidão):

```bash
node scripts/performance/medir.cjs http://localhost:3400 --perfis desktop,tablet,celular --repeticoes 3 --rotulo depois --saida depois.json
```

```bash
node scripts/performance/comparar.cjs antes.json depois.json
```

Lighthouse (gratuito; usa o Chromium já instalado):

```bash
CHROME_PATH=/opt/pw-browsers/chromium npx -y lighthouse@12 http://localhost:3400/ --only-categories=performance --chrome-flags="--headless=new --no-sandbox"
```

Fotos e filmes novos: depois de acrescentar uma foto em `public/media`, rode `python3 scripts/gerar-variantes-imagens.py` (WebP e AVIF). Depois de trocar um filme, rode `python3 scripts/gerar-videos-av1.py` (gera a versão AV1 ao lado do H.264, confere a qualidade e só aceita se ficar fiel e menor). Os originais nunca são alterados.
