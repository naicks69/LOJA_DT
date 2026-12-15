# Estabilidade, resiliência e prevenção de falhas — DT Log

Relatório técnico de 15/12/2026: problemas encontrados, correções aplicadas e cenários testados.

- **Evidências completas:** [`docs/evidencias/teste-estabilidade-2026-12-15.txt`](evidencias/teste-estabilidade-2026-12-15.txt).
- **Onde os testes rodaram:** no ambiente de demonstração (cópia de produção montada no contêiner de desenvolvimento). As falhas foram forçadas só lá: rede cortada, respostas lentas, erros 500, arquivos sumindo, armazenamento corrompido.
- **No site no ar:** só leituras depois da publicação.
- **Roteiro reutilizável:** `scripts/estabilidade/verificar-navegador.cjs` (30 cenários; recusa rodar fora de `localhost`).

## 1. Resumo

O site é uma vitrine com páginas prontas. Não há API de pedidos, login ou pagamento no servidor; a sacola, os favoritos e o rascunho do checkout ficam no navegador. Por isso, a maior parte da instabilidade estava **no navegador do visitante**, e era grave:

- um dado salvo quebrado na sacola **derrubava o site inteiro** (tela branca em todas as páginas);
- navegador com cookies bloqueados **derrubava o site inteiro**;
- iPhone antigo (sem `IntersectionObserver`) **derrubava a página inicial**;
- sem internet, um clique trocava a loja pela **tela de erro do navegador**;
- atualizar o checkout **apagava tudo o que foi digitado**.

**Situação:** tudo corrigido e testado. Rodada final no navegador: **30 de 30 cenários aprovados**. Testes de código: **196 aprovados**. Os testes de segurança da auditoria anterior continuam passando (**87/0** e **10/0**).

## 2. Problemas encontrados e correções

| # | Problema | Impacto | Correção |
| --- | --- | --- | --- |
| E1 | Sacola salva no navegador com formato quebrado (lista em texto, item nulo, versão futura) | **Crítico**: tela branca "Application error" em **todas** as páginas, até limpar o navegador | Todo dado lido do navegador é conferido item a item (`src/lib/estado-salvo.ts`). Item inválido some sozinho; o resto continua |
| E2 | Quantidade salva como texto | Sacola mostrava "0muito itens" | Mesma conferência: quantidade inteira de 1 ao máximo do produto |
| E3 | Favoritos salvos como número | `/favoritos` quebrava | Mesma conferência para a lista de favoritos |
| E4 | Navegador com "bloquear todos os cookies" (o `localStorage` lança erro) | **Crítico**: o site inteiro caía na tela de erro | Camada de armazenamento que nunca lança erro (`src/lib/armazenamento-seguro.ts`). Sem acesso, a sacola funciona enquanto a página estiver aberta |
| E5 | Navegador sem `IntersectionObserver`/`ResizeObserver` (iOS 12.1 ou anterior) | **Alto**: a página inicial inteira ia para a tela de erro | Substituto mínimo em `src/instrumentation-client.ts`: trata tudo como visível (sem animação de rolagem, com conteúdo) |
| E6 | Clique em link sem internet | A loja sumia e aparecia a tela de erro do navegador | A página atual fica; o clique espera a internet voltar e abre sozinho. Aviso "Sem conexão" e, ao voltar, "Conexão restabelecida" |
| E7 | Checkout preenchido + atualizar (F5), queda de rede ou ida a outra página | Tudo o que foi digitado se perdia | Rascunho salvo só nesta aba (`sessionStorage`), por até 2 horas, **sem o CPF**. Aviso "Recuperamos o que você digitou" e botão "Limpar dados digitados" |
| E8 | Nenhum Error Boundary nem tela de erro própria | Um erro em qualquer parte derrubava a página inteira | Tela de erro da página (`app/error.tsx`), tela de erro geral (`app/global-error.tsx`) e limites por seção (`LimiteDeErro`): cabeçalho, menu, busca, sacola lateral, avisos e cada seção da página inicial falham sozinhos, sem levar a página junto |
| E9 | Publicação nova no meio da visita (arquivo de JavaScript antigo sumiu) | Erro sem explicação | Reconhecido e tratado: aviso "Nova versão no ar" com "Recarregar a página", ou a página abre inteira |
| E10 | Fotos que falham | Ícone de imagem quebrada e texto alternativo por cima do layout | A imagem quebrada some e fica o fundo cinza do cartão; o texto alternativo continua para leitores de tela |
| E11 | Vídeo que não carrega | Indicador de carregamento girando para sempre | Para de girar quando o vídeo falha |
| E12 | Teste virtual da lente sem os quadros | Nenhum aviso; a lente não mudava | Aviso "Os quadros do teste não carregaram" com "Tentar novamente", que recupera |
| E13 | "Puxar para atualizar" sem internet | Mostrava **"Conteúdo atualizado"** (sucesso falso) | Sem conexão: "Sem conexão. O conteúdo não foi atualizado." "Atualizado" só depois da resposta real |
| E14 | Aviso de falha ao copiar link com ícone de "ok" | Falha parecia sucesso | Avisos de erro com ícone e cor próprios |
| E15 | Esqueleto global de carregamento (`app/loading.tsx`, criado nesta tarefa e retirado) | Sem JavaScript, **todas** as páginas mostravam só blocos cinza | Retirado: o HTML volta a trazer a página inteira. Troca de página lenta mostra uma barra fina vermelha no topo depois de 250 ms, com aviso para leitores de tela |
| E16 | `/armacoes` sem JavaScript | Blocos cinza para sempre | Aviso claro de que o catálogo precisa de JavaScript, com links que funcionam sem ele |
| E17 | Sacola, checkout e favoritos "pulavam" ao abrir no computador | Deslocamento de layout (CLS) de 0,17 a 0,38; o bom é até 0,1 | Mesma altura nos estados "carregando", "vazia" e "com itens", cada um como elemento próprio. Agora 0 em todas as medições. **Achado pelo próprio monitoramento novo** |
| E18 | Nenhum monitoramento de falhas | Ninguém sabia quando algo quebrava para o visitante | Monitoramento próprio, sem ferramenta externa e sem dados pessoais (seção 4) |

## 3. Estados de interface

Cada área dinâmica tem carregamento, sucesso, erro, vazio e "tentar novamente", nas cores da marca (preto, branco, cinza e o vermelho de sinal):

| Área | Carregando | Vazio | Erro e nova tentativa |
| --- | --- | --- | --- |
| Troca de página | Barra fina vermelha no topo (só se passar de 250 ms) + "Carregando a página…" para leitores de tela | — | Página inteira carregada de novo; sem internet, espera a conexão |
| Sacola (página e painel) | Bloco cinza da mesma altura | "Sua sacola está vazia" | Dado salvo quebrado é descartado sem derrubar nada |
| Checkout | Bloco cinza da mesma altura | "Sua sacola está vazia" | Rascunho recuperado; erros de preenchimento por campo |
| Favoritos | Cartões cinza | "Sua lista está vazia" | Idem sacola |
| Catálogo | Cartões cinza | (sem resultados nos filtros) | Sem JavaScript: aviso claro |
| Teste virtual da lente | Quadros carregando | — | Aviso + "Tentar novamente" |
| Seções da página inicial | — | — | Aviso "Esta parte da página não carregou" + "Tentar novamente"; o resto da página continua |
| Página inteira | — | — | "Algo saiu de foco." + "Tentar novamente" + código do erro |

Animações respeitam **movimento reduzido**: os blocos cinza não pulsam e a barra de carregamento fica parada.

## 4. Monitoramento

Sem nenhuma ferramenta externa: o próprio site recebe os relatos e escreve uma linha no **log do servidor do Render**.
Desde 15/12/2026 esses relatos também alimentam contadores, alertas e o painel técnico — ver
[`OBSERVABILIDADE.md`](OBSERVABILIDADE.md).

**O que é registrado:**

| Tipo | Quando |
| --- | --- |
| `erro_frontend` | Erro de JavaScript não tratado no navegador |
| `erro_renderizacao` | Uma parte da tela quebrou (Error Boundary) |
| `erro_servidor` | Erro ao montar uma página no servidor |
| `recurso_falhou` | Foto, vídeo, script ou estilo que não carregou |
| `api_falha` / `autenticacao_falha` | Falha de chamada a uma API (pronto para quando houver API; ver seção 6) |
| `lentidao` | Métricas da web fora do limite bom (LCP, INP, CLS, FCP, TTFB) e troca de página acima de 3 s |
| `navegacao` | Sem conexão, página não encontrada (e de qual página do site veio o link quebrado), arquivo de uma versão antiga |

**O que nunca sai do navegador:** e-mail, CPF, telefone, nome, texto digitado, consulta da URL (`?email=...`), cookies, IP. Cada relato é montado só com campos técnicos de uma lista fechada, e texto livre passa pela mesma limpeza dos registros de segurança. Os testes conferem isso (cenário "Relatos de falha").

**Proteções do próprio monitoramento:**
- no máximo 20 relatos por página, enviados em lotes;
- o mesmo problema entra no log uma vez por minuto, com a contagem de repetições;
- limite de 60 envios por minuto por visitante, como nas demais rotas;
- se o monitoramento cair, o site não percebe e não entra em repetição (testado).

**Como ver no Render:** painel do serviço → **Logs** → buscar `"evento":"monitoramento"`. Exemplo:

```json
{"evento":"monitoramento","em":"2026-12-15T15:05:44.690Z","tipo":"navegacao","rota":"/pagina-que-nao-existe","detalhe":"404-link-interno","alvo":"/atendimento","conexao":"online","aparelho":"computador","versao":"a1b2c3d"}
```

**Ferramenta externa (opcional):** dá para mandar esses logs para um serviço de logs pelo recurso *Log Streams* do Render, sem mudar o código. Isso só deve ser feito depois de escolher o fornecedor, conferir o contrato (onde os dados ficam, por quanto tempo) e atualizar a política de privacidade. Nada foi contratado nem ligado.

## 5. Cenários testados

Rodada final no navegador (Chromium), **30/30**:

| Pedido | Cenário | Resultado |
| --- | --- | --- |
| Navegação entre páginas | 9 trocas pelos links reais | Sem erro, sem tela branca, sem recarregar a página |
| Atualização da página | F5 com sacola e favoritos | Tudo mantido |
| Estado inconsistente | 6 tipos de dado salvo quebrado | Site abre normal em todos |
| Estado inconsistente | Armazenamento bloqueado pelo navegador | 3 páginas abrem; a sacola funciona |
| Perda de conexão | Clique sem internet | Fica na página; abre sozinha quando a rede volta |
| Perda de conexão | Puxar para atualizar sem internet | Avisa a falha; "atualizado" só com resposta real |
| Respostas lentas | Troca de página com 4 s de atraso | Barra em 255 ms, some ao abrir, relato de 4 s |
| Lentidão visual | Sacola, checkout e favoritos: 18 medições | Deslocamento de layout 0 |
| Falha de serviço | Página respondendo 500 | Página abre inteira |
| Falha de serviço | Arquivos de JavaScript sumindo | Aviso "Nova versão no ar" ou página inteira; nunca branco |
| Falha de serviço | Fotos e vídeos falhando | Sem ícone quebrado; falhas relatadas |
| Falha de serviço | Quadros da lente falhando | Aviso + "Tentar novamente" que recupera |
| Falha de serviço | Monitoramento respondendo 500 | Site normal; 2 envios em lote, sem repetição |
| Renderização | Navegador sem `IntersectionObserver` | Página inteira (2155 caracteres), sem erro |
| Renderização | JavaScript bloqueado | 6 páginas completas no HTML; catálogo com aviso claro |
| Aparelhos | iPhone 13, Pixel 7, iPad Mini, computador 1440 | Sem erro, sem rolagem lateral; aviso de conexão cabe |
| Fluxo incompleto | Checkout pela metade + F5 | Dados voltam, CPF não; "Limpar" apaga |
| Fluxo incompleto | Rascunho em outra aba | Outra aba começa vazia |
| Duas abas | Item adicionado numa aba | Aparece na outra sem recarregar |
| Navegação | Página inexistente | Tela 404 da DT e relato com a página de origem |
| Monitoramento | Envio pelo `sendBeacon` | Servidor respondeu 204 |
| Privacidade | Todos os relatos | Só campos técnicos; sem e-mail, CPF, consulta de URL |

**Não simulamos sucesso:** os testes conferem que "Conteúdo atualizado" só aparece depois da resposta real, que o checkout continua dizendo que nada é enviado, e que os avisos de falha usam o ícone de erro.

## 6. O que fica pronto para quando houver API

O site hoje não chama API. Ficaram prontos e testados (20 testes) para os formulários e chamadas que virão:

- **`requisitar()`** (`src/lib/rede/requisicao.ts`): tempo-limite de 12 s, confere se está sem internet antes de enviar, repete só leituras (até 3 vezes, com espera crescente e respeitando `Retry-After`), recusa resposta que não é JSON válido, separa falha de autenticação (401/403) e limite (429), evita pedidos duplicados e relata falhas e lentidão sem dados pessoais. Mensagens prontas em português para cada tipo de falha.
- **`useEnvio()`** (`src/hooks/useEnvio.ts`): estado do envio de formulário (parado, enviando, sucesso, erro). Ignora o segundo clique enquanto envia e nunca mostra sucesso se a ação falhou.

## 7. Pontos de atenção

- **Base legal do monitoramento:** a política de privacidade ganhou uma linha "Relatos técnicos de falha" com a base "legítimo interesse". O texto deve passar por revisão jurídica. Este relatório **não é parecer jurídico nem afirma conformidade legal**.
- **Recurso experimental do Next.js:** a espera pela conexão usa `experimental.useOffline` (em `next.config.ts`). Ao atualizar o Next.js, rodar o roteiro de estabilidade de novo.
- **Sem armazenamento no navegador** (cookies bloqueados): a sacola funciona, mas some ao fechar a página. É o comportamento correto: não há onde guardar.

## 8. Como repetir os testes

```bash
npm run build
```

```bash
npx next start -p 3311
```

Em outro terminal:

```bash
node scripts/estabilidade/verificar-navegador.cjs http://localhost:3311
```

O Playwright não é dependência do projeto: o roteiro usa o que estiver instalado na máquina.
