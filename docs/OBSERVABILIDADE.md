# Monitoramento e diagnóstico contínuo — DT Log

Estrutura de observabilidade do site: o que é acompanhado, como ficam os logs, quais alertas
existem e por onde chegam, como diagnosticar um problema, o painel técnico restrito, o teste
controlado que provou o funcionamento, custos e limitações.

Data: 15/12/2026. Evidências: [`docs/evidencias/teste-observabilidade-2026-12-15.txt`](evidencias/teste-observabilidade-2026-12-15.txt).

---

## 1. Resumo para a gerência

- **Sem custo e sem serviço novo.** Tudo roda no próprio site (Render) e no GitHub, que a
  empresa já usa. Nenhuma biblioteca foi adicionada. As opções pagas ou externas estão na
  seção 9 só como proposta, **não instaladas**.
- **O site se vigia por dentro.** Conta erros de tela, erros do servidor, falhas de API,
  lentidão, fotos e vídeos que não carregam e tentativas de acesso indevido. Minuto a minuto,
  mede se o servidor está travando e quanta memória usa.
- **Uma rotina vigia de fora.** A rotina "Saúde do site", no GitHub, abre o site como um
  visitante. Confere se ele está no ar, quanto tempo cada página leva, se as mídias principais
  carregam, se o backup rodou e, quando existir, se o banco responde.
- **Os alertas chegam sozinhos.** Cada alerta vira uma *Issue* no GitHub (o GitHub manda e-mail)
  e fecha sozinha quando o problema some. Com um canal configurado (Slack, Google Chat ou
  Discord), chega também uma mensagem.
- **Painel técnico restrito** em `/admin/saude`, separado da loja e protegido por senha. Fica
  **desligado** até a senha ser criada (seção 7).
- **Logs sem dado pessoal.** Senha, token, cartão, e-mail, CPF e IP são apagados antes de
  gravar. O teste controlado confirmou isso e achou um caso que escapava (`senha=` dentro de
  uma mensagem de erro). Esse caso foi corrigido.
- **Limitação importante, medida:** o GitHub não respeita o horário das rotinas agendadas. A
  "Manter site acordado", marcada para cada 10 minutos, rodou só **10 vezes de 9 a 15/12**
  (de 1 a 2 por dia). Então a vigilância de fora é uma rede de segurança, não um monitor de minuto a
  minuto, e o site continua "dormindo" no plano gratuito. Os detalhes e as opções estão nas
  seções 9 e 10.

## 2. Como funciona

```
 Navegador do visitante                     Servidor (Render)                          Fora (GitHub Actions)
 ──────────────────────                     ─────────────────                          ─────────────────────
 erros de tela, mídia que     ──relato──▶   /api/monitoramento ──┐                     Rotina "Saúde do site"
 falhou, lentidão, API que                                        │                     (marcada a cada 15 min)
 falhou (sem dado pessoal)                  erro em página/API ───┤                      │
                                            (onRequestError)      ├─▶ log JSON (Render)  ├─ /api/saude (no ar?)
                                            guarda de entrada ────┤   + contadores       ├─ páginas e mídias
                                            (limites, senha) ─────┘     │                ├─ /api/saude/detalhes ◀─┐
                                                                        ▼                ├─ backup (API do GitHub) │
                                            amostragem a cada minuto: memória,           ├─ banco (psql, se houver)│
                                            travamento → avalia alertas                  │                         │
                                              │                                          ├─▶ Issue por alerta      │
                                              ├─▶ linha "evento":"alerta" no log         ├─▶ webhook (opcional)    │
                                              ├─▶ webhook (opcional, ALERTA_WEBHOOK_URL) └─▶ resumo da rodada ─────┘
                                              └─▶ painel /admin/saude (senha)                (aparece no painel)
```

| Peça | Arquivo |
| --- | --- |
| Formato dos logs | `src/lib/observabilidade/log.ts` |
| Contadores por minuto (24 h, em memória) | `src/lib/observabilidade/indicadores.ts` |
| Catálogo e regras dos alertas | `src/lib/observabilidade/alertas.ts` |
| Avaliação, registro dos alertas e resumo | `src/lib/observabilidade/saude.ts` |
| Aviso imediato pelo webhook (servidor) | `src/lib/observabilidade/notificacao.ts` |
| Amostragem do servidor (memória e travamento) | `src/lib/observabilidade/processo.ts`, ligada em `src/instrumentation.ts` |
| Senha do painel | `src/lib/observabilidade/acesso.ts`, conferida em `src/proxy.ts` |
| Painel (HTML sem JavaScript) | `src/lib/observabilidade/painel.ts`, rota `src/app/admin/saude/route.ts` |
| Sinal de vida público | `src/app/api/saude/route.ts` |
| Conferência do banco do site (`DATABASE_URL`) | `src/lib/banco/verificar.ts`, mostrada em `/api/saude` |
| Detalhes, resumo da rotina e simulação (com token) | `src/app/api/saude/{detalhes,verificacao,simular}/route.ts` |
| Rotina externa | `scripts/observabilidade/verificar-saude.ts` + `lib.ts` + `alvos.json`, `.github/workflows/saude-do-site.yml` |
| Diagnóstico pelos logs | `scripts/observabilidade/diagnosticar.ts` + `diagnostico.ts` |
| Teste controlado | `scripts/observabilidade/teste-controlado.cjs` |

Os relatos do navegador já existiam desde a entrega de estabilidade
([`ESTABILIDADE.md`](ESTABILIDADE.md)). Os eventos de segurança já existiam desde a auditoria
([`SEGURANCA.md`](SEGURANCA.md)). Agora os dois seguem o mesmo formato de log e alimentam os
mesmos contadores e alertas.

## 3. O que é acompanhado

| Pedido | Como | Onde ver |
| --- | --- | --- |
| **Disponibilidade** | Rotina externa: `/api/saude` em até 3 tentativas, com 20 s entre elas. Se falhar, confere a página inicial: página no ar com a API fora é "Falha de API", não site fora do ar | Issue `site-indisponivel`, painel (verificações OK nas últimas 24 h), resumo da execução no GitHub |
| **Tempo de resposta** | Rotina: tempo de cada página principal. Também mede a primeira resposta, que inclui o site "acordando" | Painel (tabela "Última verificação externa"), resumo da execução |
| **Erros de servidor** | `onRequestError` do Next.js: toda página ou API que lança erro vira `erro_servidor`. A rotina também confere as páginas (5xx) | Log `"tipo":"erro_servidor"`, painel, alerta `erros-no-servidor` |
| **Erros de frontend** | Erros de JavaScript e partes da tela que quebraram, relatados pelo navegador | Log `erro_frontend` / `erro_renderizacao`, alerta `aumento-de-erros` |
| **Falhas de requisições** | Chamadas de API que falharam no navegador (rede, tempo esgotado, status de erro) e erros em rotas `/api` | Log `api_falha`, alerta `falha-de-api` |
| **Lentidão em páginas** | Navegador: métricas da web (LCP, INP, CLS, TTFB, FCP) "ruins", trocas de página e APIs acima de 3 s. Servidor: travamento (atraso do laço de eventos). Rotina: páginas acima de 4 s | Log `lentidao`, painel (atraso p99), alerta `lentidao-anormal` |
| **Mídia sem carregar** | Navegador: foto, vídeo, script ou estilo que falhou. Rotina: as mídias principais de `alvos.json` existem e são imagem/vídeo | Log `recurso_falhou`, alerta `midia-falhando` |
| Memória do servidor | Amostragem a cada minuto (o plano gratuito tem 512 MB) | Painel, alerta `memoria-alta` |
| Acesso indevido | Senha errada no painel, limites de tentativas estourados, área administrativa | Log `"evento":"seguranca"`, alertas `falhas-de-autenticacao` e `possivel-abuso` |
| Backup | Última execução do "Backup do repositório" no GitHub | Alertas `falha-de-backup` e `backup-atrasado` |
| Banco de dados | Rotina: resume no relatório o `banco` que o site informa em `/api/saude`; com `BANCO_MONITORAMENTO_URL`, também consulta simples, conexões e espaço. Site: com `DATABASE_URL`, o próprio servidor confere se o banco responde, em segundo plano, no máximo a cada 6 horas (10 min depois de uma falha), para não manter acordado o banco grátis do Neon | `/api/saude` → `banco` (`estado`, `motivo` em uma palavra, `provedor`, `regiao`, `ms` e `tabelas` da conta: `prontas`, `aguardando`, `falha` ou `sem_banco`; nunca endereço, usuário ou senha), log `"tipo":"banco_conferido"`, alertas `banco-indisponivel` e `banco-no-limite` (rotina) |

Páginas e mídias conferidas pela rotina: `scripts/observabilidade/alvos.json`. Ao trocar o nome
de um arquivo de mídia principal, atualize esse arquivo (um teste em `scripts/observabilidade/lib.test.ts`
falha se uma mídia listada não existir mais).

## 4. Logs estruturados

Uma linha JSON por acontecimento, na saída do servidor. No Render: serviço → **Logs**.

**Campos de toda linha**

| Campo | Exemplo | Para quê |
| --- | --- | --- |
| `evento` | `monitoramento`, `seguranca`, `alerta`, `servidor`, `verificacao_externa` | O que é |
| `nivel` | `info`, `aviso`, `erro`, `critico` | Gravidade |
| `em` | `2026-12-15T17:42:17.986Z` | Quando (UTC; Brasília = UTC−3) |
| `servico` | `site` | Origem |
| `versaoServidor` | `6242b20` | Commit publicado: liga o log ao código exato |
| `tipo` | `erro_servidor`, `erros-no-servidor`… | Subtipo |

**Contexto técnico por evento** (só o que ajuda a achar o problema): `rota`/`caminho` (sem o que
vem depois de `?`), `detalhe`, `nome` e `mensagem` do erro, `local` (arquivo:linha), `alvo`
(recurso ou API), `status`, `metodo`, `duracaoMs`, `valor`/`classificacao` (métricas), `digest`
(o código que aparece na tela de erro), `aparelho` (celular/tablet/computador, pela largura da
tela), `versao` (a do navegador), `repetidosNoMinutoAnterior`.

Exemplo real do teste controlado:

```json
{"evento":"monitoramento","nivel":"erro","em":"2026-12-15T17:42:17.986Z","servico":"site","versaoServidor":"local","tipo":"erro_servidor","rota":"/api/saude/simular","detalhe":"route","nome":"Error","mensagem":"Falha simulada no ambiente de demonstração (observabilidade)","metodo":"POST","versao":"local"}
```

**O que nunca entra.** Senha, token, cookie, cabeçalho de autorização, dados de pagamento
(número de cartão, CVV), e-mail, CPF, telefone e IP. Três travas, em
`src/lib/seguranca/limpeza.ts`:

1. Campo com nome sensível (`senha`, `token`, `cartao`, `cvv`, `email`, `cpf`, `ip`…) vira
   `[omitido]`.
2. Dentro dos textos são apagados: e-mails, CPF, números de 13 a 19 dígitos, `Bearer …` e
   valores de `senha=`, `password:`, `token=`, `api_key` e afins.
3. Os relatos do navegador passam por uma lista fechada de campos: campo desconhecido não
   chega ao log. Do visitante, só um resumo do IP (não reversível) no limite de tentativas.

**Como filtrar no Render (Logs → busca):**

| Procurando | Busque |
| --- | --- |
| Tudo que é problema | `"nivel":"erro"` ou `"nivel":"critico"` |
| Alertas que começaram ou terminaram | `"evento":"alerta"` |
| Erros do servidor | `"tipo":"erro_servidor"` |
| Um erro que o cliente viu na tela (código "Ref.") | o próprio código, ex.: `1234567890` |
| Reinícios do servidor | `"evento":"servidor"` |
| Uma página | `"rota":"/sacola"` |

**Repetição:** o mesmo relato repetido vira, no máximo, uma linha por minuto, com
`repetidosNoMinutoAnterior`. Os contadores e alertas contam todas as ocorrências.

## 5. Alertas

| Alerta (id) | Severidade | Dispara quando | Quem vê |
| --- | --- | --- | --- |
| `site-indisponivel` | crítico | Nem `/api/saude` nem a página inicial responderam em 3 tentativas seguidas | Rotina |
| `erros-no-servidor` | crítico | 3 ou mais erros do servidor em 15 min, ou página principal com erro 5xx ou sem abrir | Servidor e rotina |
| `falha-de-api` | crítico | 5 ou mais falhas de API em 15 min, ou páginas no ar com `/api/saude` falhando | Servidor e rotina |
| `aumento-de-erros` | atenção | Erros de tela em 15 min ≥ o maior entre **5** e **3×** a média das últimas 24 h | Servidor |
| `lentidao-anormal` | atenção | Em 15 min: 5 trocas de página ou 5 APIs acima de 3 s, ou 10 medições "ruins"; ou servidor travando acima de 300 ms em 3 dos últimos 5 minutos; ou 2 páginas acima de 4 s vistas de fora | Servidor e rotina |
| `midia-falhando` | atenção | 60 fotos/vídeos falhando em 15 min nos navegadores, ou mídia principal sumida/errada vista de fora | Servidor e rotina |
| `memoria-alta` | atenção | 435 MB ou mais (85% dos 512 MB do plano gratuito) | Servidor |
| `falhas-de-autenticacao` | atenção | 10 ou mais acessos recusados em 15 min (inclui senha errada no painel) | Servidor |
| `possivel-abuso` | atenção | 10 ou mais bloqueios por excesso de tentativas em 15 min | Servidor |
| `falha-de-backup` | crítico | A última execução do "Backup do repositório" falhou | Rotina |
| `backup-atrasado` | atenção | Nenhum backup bem-sucedido em 30 h, ou a rotina de backup foi desligada pelo GitHub | Rotina |
| `banco-indisponivel` | crítico | O banco não respondeu a `select` simples (com tempo limite de 10 s) | Rotina |
| `banco-no-limite` | atenção | 80% das conexões ou 80% do espaço do plano em uso | Rotina |
| `monitoramento-incompleto` | atenção | A senha do painel no GitHub é diferente da do Render, ou falta no Render | Rotina |

Os limites ficam em `LIMITES` (`src/lib/observabilidade/alertas.ts`) e em `LIMITES_ROTINA`
(`scripts/observabilidade/lib.ts`). Revise-os quando o tráfego crescer.

**Por onde chegam**

| Canal | Quando | Como ligar |
| --- | --- | --- |
| Log do Render (`"evento":"alerta"`, `situacao` `ativo`/`resolvido`) | Sempre | Já ligado |
| Painel `/admin/saude` | Sempre | Criar a senha (seção 7) |
| Issue no GitHub (etiqueta `alerta-monitoramento`) + e-mail do GitHub | Quando a rotina roda | Já ligado: o workflow cria as etiquetas. Quem "Watch" o repositório recebe e-mail |
| Mensagem no canal (Slack, Google Chat, Discord) | Na hora, pelo servidor; e pela rotina | Segredo `ALERTA_WEBHOOK_URL` no GitHub **e** variável de mesmo nome no Render |

**Contra enxurrada:**

- Uma Issue por alerta.
- Lembrete na Issue no máximo a cada 3 h.
- A Issue fecha sozinha com "Resolvido".
- O servidor manda no máximo uma mensagem por alerta a cada 30 min e 12 por hora.
- O que a rotina já avisou, o servidor não repete.

**Se o próprio alerta falhar** (o GitHub recusou a Issue ou o canal não respondeu): a execução
da rotina termina em erro, fica vermelha no GitHub e o GitHub manda o e-mail de falha.

**Repositório público.** As Issues e os resumos das execuções podem ser vistos por qualquer
pessoa. Por isso levam só texto técnico: título, contagem, caminho de página e versão. O
detalhe fica no painel restrito e nos logs do Render.

## 6. Diagnóstico

### 6.1 Procedimento geral

Para qualquer alerta ou reclamação de cliente:

1. **Onde ocorreu.** Abra o painel (`/admin/saude`) → "Problemas mais frequentes". Ele mostra o
   tipo, a página, o local técnico, as vezes, a primeira e a última ocorrência, as versões e os
   aparelhos. Para mais contexto, use os logs do Render no mesmo horário.
2. **Qual operação foi afetada.** O `tipo` diz: montar página (`erro_servidor`/render), responder
   API (`erro_servidor`/route), interação na tela (`erro_frontend`), carregar mídia
   (`recurso_falhou`), chamar API (`api_falha`), trocar de página (`navegacao`/`lentidao`).
3. **Se é recorrente.** Mesmo problema em horas diferentes ou em mais de uma versão = recorrente.
   O relatório automático (abaixo) responde isso sozinho.
4. **Se há impacto para o usuário.** `erro_servidor` em página = tela de erro. Em API = ação não
   concluída. `erro_renderizacao` = só uma parte da tela. `recurso_falhou`/imagem = foto
   escondida. `navegacao`/offline = conexão do visitante, não falha do site.
5. **Como reproduzir.** Mesma página, mesmo tipo de aparelho, mesma versão. Localmente:
   `npm run build && npm start`. Falhas do servidor: `digest` ou horário nos logs.
6. **Como corrigir.** Corrija, rode `npm test`, publique e confira no painel que a contagem parou
   de subir. A Issue fecha sozinha.

**Relatório automático** a partir dos logs (responde as 6 perguntas para cada problema):

1. Render → Logs → copie ou baixe o período e salve num arquivo.
2. Rode:

   ```bash
   npm run saude:diagnosticar -- logs.txt --saida diagnostico.md
   ```

Exemplo gerado no teste controlado:
[`evidencias/diagnostico-exemplo-2026-12-15.md`](evidencias/diagnostico-exemplo-2026-12-15.md).

### 6.2 Por alerta

| Alerta | Primeiro passo | Causas comuns | Resolver |
| --- | --- | --- | --- |
| `site-indisponivel` | Abrir o site no celular (4G) e no computador. No Render: Events e Logs | Publicação que falhou, falta de memória, Render fora | Voltar a versão anterior no Render (Rollback) ou corrigir e publicar. Ver status.render.com |
| `erros-no-servidor` | Logs: `"tipo":"erro_servidor"` → rota, `nome`, `mensagem`, e a linha `⨯ Error` logo ao lado (com o arquivo) | Dado inesperado, publicação nova com defeito | Corrigir, ou Rollback se começou logo após uma publicação (compare `versaoServidor`) |
| `falha-de-api` | Logs: `api_falha` e `erro_servidor` com `"detalhe":"route"` | Rota quebrada, servidor lento (timeout) | Igual ao anterior. Se for `timeout`, ver `lentidao-anormal` |
| `aumento-de-erros` | Painel → problemas `erro_frontend`: página, local, aparelho | Publicação nova, navegador específico | Reproduzir na página e aparelho indicados. Corrigir e publicar |
| `lentidao-anormal` | Painel: atraso p99. Resumo da rotina: tempos | Site acordando (plano gratuito), servidor travando, imagem pesada | Ver métrica no relatório (6.1). Se for o site dormindo, seção 9 |
| `midia-falhando` | `curl -I https://dt-log-f99u.onrender.com/<arquivo>` | Arquivo renomeado ou apagado, publicação incompleta | Restaurar o arquivo em `public/` ou atualizar a referência e o `alvos.json` |
| `memoria-alta` | Painel: memória. Logs: reinícios (`"evento":"servidor"`) | Vazamento, pico de tráfego | Reiniciar o serviço no Render (alívio) e investigar a versão |
| `falhas-de-autenticacao` | Logs: `painel_acesso_negado` | Alguém tentando a senha do painel | Se não foi a equipe: trocar o `PAINEL_TECNICO_TOKEN` (Render e GitHub) |
| `possivel-abuso` | Logs: `limite_excedido` → política e alcance | Robô, varredura | Os limites já bloqueiam. Se clientes reais forem barrados, ajustar `src/lib/seguranca/politicas.ts` |
| `falha-de-backup` | GitHub → Actions → Backup do repositório → execução com falha | Credencial do armazenamento, espaço | [`PROTECAO-DE-DADOS-E-BACKUP.md`](PROTECAO-DE-DADOS-E-BACKUP.md), seções 7 e 8 |
| `backup-atrasado` | GitHub → Actions → Backup do repositório | O GitHub pulou o agendamento ou desligou a rotina (60 dias sem atividade) | "Run workflow" à mão. Se estiver desligada: "Enable workflow" |
| `banco-indisponivel` | Render → banco → Metrics e Logs | Banco parado, senha trocada, limite do plano | Proteção de dados, seção 8 |
| `banco-no-limite` | Render → banco → Metrics | Crescimento, conexões presas | Aumentar o plano ou o disco. Revisar o pool de conexões |
| `monitoramento-incompleto` | Comparar `PAINEL_TECNICO_TOKEN` no Render e no GitHub | Senha trocada só de um lado | Colocar a mesma senha nos dois |

## 7. Painel técnico restrito

**Endereço:** `https://dt-log-f99u.onrender.com/admin/saude`.

**Separação da loja:**

- É uma página própria, fora do layout da loja: sem cabeçalho, sacola nem rodapé.
- Não tem JavaScript, não aparece em buscadores e não fica em cache.
- Atualiza sozinha a cada 60 s.
- O resto de `/admin` continua bloqueado (404).

**Mostra:**

- estado geral e alertas ativos;
- versão, tempo no ar, memória e travamento do servidor;
- disponibilidade nas últimas 24 h;
- os contadores de 15 min, 1 h e 24 h por tipo de problema;
- os problemas mais frequentes;
- a última verificação externa, com o tempo de cada página e mídia.

**Ligar o painel** (desligado até existir a senha; sem ela, `/admin/saude` responde 404):

1. No **seu computador**, gere uma senha longa e aleatória:

   ```bash
   openssl rand -base64 33
   ```

   Ou use um gerador de senhas, com pelo menos 32 caracteres. **Não mande a senha por chat ou
   e-mail.**
2. **Render** → serviço → *Environment* → adicionar `PAINEL_TECNICO_TOKEN` com a senha → salvar
   (o Render publica de novo).
3. **GitHub** → repositório → *Settings* → *Secrets and variables* → *Actions* → *New repository
   secret* → `PAINEL_TECNICO_TOKEN` com **a mesma** senha. É assim que a rotina lê os contadores.
4. Abra `/admin/saude`. O navegador pede usuário e senha: **qualquer usuário**; a senha é a do
   passo 1.

**Proteções:**

- Só por HTTPS; a senha é conferida em tempo constante.
- 30 tentativas a cada 10 min por endereço.
- Toda senha errada é registrada sem a senha, e 10 em 15 min geram alerta.
- Sem cookie e sem sessão.
- As rotas `/api/saude/detalhes` e `/api/saude/verificacao` aceitam só `Authorization: Bearer`.
  O navegador não manda esse cabeçalho sozinho (proteção contra CSRF).
- A rota de simulação de falhas só existe com `OBSERVABILIDADE_SIMULACAO=1`. **Nunca ligue isso
  no Render.**

**Trocar a senha:** repita os passos 1 a 3. **Desligar:** apague a variável no Render.

## 8. Validação: teste controlado

```bash
npm run build && npm run saude:teste-controlado
```

O teste roda **só neste computador**: o site compilado sobe numa porta local com uma senha
gerada na hora e a simulação ligada. O GitHub e o canal de avisos são imitações locais, e o
PostgreSQL é temporário. O site no ar, o GitHub de verdade e qualquer banco real não são
tocados.

Cenários e resultado:
[`evidencias/teste-observabilidade-2026-12-15.txt`](evidencias/teste-observabilidade-2026-12-15.txt).

| | Cenário | O que confere |
| --- | --- | --- |
| A | Subida | Sinal de vida mínimo, sem cache; linha de início no log |
| B | Painel | 401 sem senha, 401 com senha errada (registrada sem a senha), 200 com a certa; sem script; separado da loja; resto de `/admin` em 404; API só com Bearer |
| C | Linha de base | Rotina sem alerta, sem Issue, resumo gerado |
| D | Erros de frontend (Chromium de verdade) | 6 erros de JavaScript e uma foto quebrada chegam ao log; alerta `aumento-de-erros` no log e no canal |
| E | Erro do servidor | Rota que lança erro → 500 sem detalhe interno; `erro_servidor` no log; alertas críticos `erros-no-servidor` e `falha-de-api` |
| F | Senha errada 10× | `falhas-de-autenticacao`; nenhuma senha tentada no log |
| G | Servidor travando | Atraso medido; `lentidao-anormal` |
| H | Rotina → Issues | Uma Issue por alerta, sem dado sensível; sem duplicar; lembrete após o prazo |
| I | Dados sensíveis | E-mail, CPF, cartão, Bearer, `senha=` e a senha do painel fora do log; nenhum IP |
| J | Reinício | Alertas resolvidos; Issues fechadas com "Resolvido"; aviso no canal |
| K | Site lento visto de fora | `lentidao-anormal` pela rotina, e resolvido |
| L | Mídia sumida | `midia-falhando`; o servidor não repete o aviso da rotina |
| M | Backup | Falha, atraso de 40 h e rotina desligada; volta ao normal |
| N | Banco (PostgreSQL temporário) | Medidas, `banco-no-limite`, `banco-indisponivel`, senha fora da saída |
| O | Senha diferente entre GitHub e Render | `monitoramento-incompleto` |
| P | Site fora do ar | `site-indisponivel` crítico após 3 tentativas, Issue e aviso; fecha quando volta |
| Q | Alerta que não pôde ser entregue | A rotina sai com erro (o GitHub avisa da execução falha) |
| R | Diagnóstico | Relatório com as 6 respostas para cada problema |

Testes automáticos: `src/lib/observabilidade/observabilidade.test.ts`,
`scripts/observabilidade/lib.test.ts`, `scripts/observabilidade/diagnostico.test.ts` e
`src/lib/seguranca/politicas.test.ts`.

## 9. Custos e dependências

**Instalado nesta entrega: nada pago, nenhum serviço novo, nenhuma biblioteca nova.**

| Peça | Custo | Observação |
| --- | --- | --- |
| Logs, contadores, alertas e painel no próprio site | R$ 0 | Roda no Render que já existe |
| Rotina "Saúde do site" no GitHub Actions | R$ 0 em repositório público | Se o repositório virar **privado**, passa a consumir minutos da cota gratuita. Esta rotina sozinha usaria mais do que a cota se o GitHub rodasse tudo o que está agendado. Nesse caso, espaçar para 30 ou 60 min |
| Issues e e-mails do GitHub | R$ 0 | |
| Canal de avisos (webhook) | Depende do plano que a empresa já usa | Slack, Google Chat e Discord têm webhook. Conferir o plano |

**Opções externas (não instaladas: precisam da sua decisão).** Preços e termos mudam; confirme no
site de cada um antes de contratar.

| Opção | Resolve | Custo de referência | Cuidado |
| --- | --- | --- | --- |
| Monitor de disponibilidade externo (ex.: UptimeRobot, Better Stack, Healthchecks.io) apontando para `/api/saude` | Vigia de minuto em minuto, sem depender do horário do GitHub. De quebra, mantém o site acordado | UptimeRobot anuncia plano gratuito com 50 monitores a cada 5 min, e os termos atuais aceitam uso comercial (conferir) | Recebe só o endereço público do site. Nenhum dado de cliente |
| Plano pago do Render para o site | Acaba o "dormir": a primeira visita deixa de esperar cerca de 1 min | Cerca de US$ 7/mês na instância de entrada (conferir em render.com/pricing) | |
| Ferramenta de erros (ex.: Sentry) | Pilha completa dos erros do navegador, agrupamento automático | Há plano gratuito com limites | Envia dados para fora do Brasil. Exige configuração de privacidade e menção na política de privacidade antes de ligar |

## 10. Limitações (sem rodeio)

1. **O GitHub não garante horário.** A rotina está marcada para cada 15 min, mas medimos a
   "Manter site acordado", marcada para cada 10 min: 10 execuções de 9 a 15/12, de 1 a 2 por dia.
   O "Backup do repositório" diário também não rodou na manhã de 15/12. Na prática, um site fora
   do ar pode levar horas para virar Issue. Para vigiar de verdade, ver o monitor externo na
   seção 9. (A rotina também acusa quando o próprio backup atrasa.)
2. **O site dorme.** No plano gratuito, o Render desliga o site após cerca de 15 min sem visitas,
   e a primeira visita espera cerca de 1 min. A rotina mede isso ("primeira resposta") mas não
   alerta, porque é o comportamento do plano.
3. **Contadores em memória.** Zeram a cada publicação ou reinício. O histórico fica nos logs do
   Render (o tempo de guarda depende do plano; confirme no painel do Render).
4. **Site dormindo = sem amostragem.** Mas também sem visitante afetado.
5. **Uma instância.** Se o site passar a rodar em mais de uma, cada uma terá seus contadores; os
   logs continuam completos.
6. **Painel com senha única** (sem usuário individual nem segundo fator). Suficiente para
   indicadores técnicos sem dado de cliente. Quando houver área administrativa de verdade, o
   painel deve ir para trás desse login.
7. **Banco ainda não existe.** A conferência está pronta e testada num PostgreSQL temporário. Ao
   criar o banco: usuário **só de leitura** em `BANCO_MONITORAMENTO_URL` e o tamanho do plano em
   `SAUDE_BANCO_LIMITE_MB`.
8. **Repositório público.** Issues e resumos das execuções são públicos. Só levam texto técnico,
   mas a decisão sobre tornar o repositório privado continua pendente
   ([`PROTECAO-DE-DADOS-E-BACKUP.md`](PROTECAO-DE-DADOS-E-BACKUP.md), seção 16).

## 11. Pendências da gerência (monitoramento)

1. **Criar a senha do painel** e cadastrá-la no Render e no GitHub (seção 7).
2. **Escolher o canal de avisos** e cadastrar `ALERTA_WEBHOOK_URL` no GitHub (Secrets) e no
   Render (Environment). É a mesma pendência 4 da proteção de dados.
3. **Acompanhar o repositório** (botão *Watch* → *All activity* ou *Custom → Issues*) para
   receber os e-mails das Issues de alerta.
4. **Decidir sobre o monitor externo e/ou o plano pago do Render** (seção 9).
5. **Quando houver banco:** criar o usuário só de leitura e o segredo `BANCO_MONITORAMENTO_URL`.
