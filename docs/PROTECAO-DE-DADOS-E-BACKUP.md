# Proteção de dados e estratégia de backup — DT Log

Auditoria e plano de 14/12/2026. Ferramentas em `scripts/banco/` (banco de dados) e
`scripts/repositorio/` (código). Evidências dos testes em `docs/evidencias/`.

## 1. Resumo

- **Hoje o site não tem banco de dados.** Nenhum dado de cliente ou pedido é gravado no
  servidor. Por isso nada no banco de produção foi alterado: ele não existe.
- O que a DT Log tem hoje e precisa proteger é o **repositório de código**: o site, as fotos,
  os vídeos, o catálogo e os materiais originais (`assets-originais`). Ele só existe no
  GitHub, sem cópia fora dele.
- O que foi feito:
  1. **Cópia diária do repositório** (GitHub Actions, 02:37 de Brasília), conferida antes
     de ser guardada, com restauração testada.
  2. **Kit de backup do banco** pronto para quando o banco existir: backup diário e antes de
     operações de risco, criptografado, com retenção, alertas, registro de operações,
     restauração em banco separado e validação. O teste controlado passou em 66 de 66
     conferências.
  3. Este documento: arquitetura, frequência, retenção, restauração, contingência,
     responsáveis e evidências.
- **Pendências da gerência** (seção 16): escolher onde guardar as cópias (armazenamento
  externo), criar a chave de criptografia e definir quem guarda, e o canal de alertas.
- A regra que protege o ramo do GitHub contra `force push` e exclusão está **ativa** desde
  15/12/2026.

## 2. Auditoria: onde estão os dados hoje

| Dado | Onde fica | Cópia hoje | Risco |
| --- | --- | --- | --- |
| Código, imagens, vídeos, catálogo (`src/data`) | Repositório `naicks69/LOJA_DT` no GitHub | Só o GitHub | Perda da conta ou do repositório; histórico reescrito por engano (o ramo não tem proteção) |
| Materiais originais (`assets-originais`, 87 arquivos, ~123 MB) | Mesmo repositório | Só o GitHub | O mesmo |
| Site publicado | Render, plano gratuito | Não precisa: é reconstruído a partir do repositório | O disco do plano gratuito é temporário: nada gravado lá sobrevive a um reinício |
| Variáveis do site (`NEXT_PUBLIC_SITE_URL`; no futuro, as da Tray) | Painel do Render | Nenhuma | Anotar num cofre de senhas da empresa |
| Sacola, favoritos, escolha de cookies | Navegador de cada cliente (`localStorage`) | Nenhuma, de propósito | É do cliente; some se ele limpar o navegador. Não é dado do servidor |
| Checkout e pedidos | Nada é enviado: o botão final está desativado | — | Nada a proteger hoje |
| Produtos, clientes e pedidos da loja antiga | Tray e SavWin | Responsabilidade dos fornecedores | Integração desligada. Pedir a eles uma exportação periódica |

### Achados

1. **Nenhuma cópia fora do GitHub.** Resolvido em parte: a cópia diária roda, mas só fica
   guardada depois que o armazenamento externo for configurado (seção 16, item 1).
2. **O único ramo (`claude/vibrant-sagan-29isp6`) não tinha proteção.** Um `force push` ou a
   exclusão do ramo apagaria o histórico no GitHub, e o Render publica a partir dele.
   **Resolvido em 15/12/2026:** a regra "Proteger o ramo do site" (Settings → Rules →
   Rulesets) está ativa no ramo padrão, bloqueia exclusão e `force push`, e não tem
   exceções. As publicações normais continuam funcionando.
3. **O repositório é público.** Todo o código e os materiais originais estão visíveis. Não
   é risco de perda, mas é decisão de sigilo. Se ficar privado: as execuções do GitHub
   Actions passam a contar na cota paga, e o "manter acordado" (a cada 10 minutos, umas
   4.300 execuções por mês) passaria do limite gratuito de US$ 12 por mês do plano.
4. **Rotinas agendadas param sozinhas:** em repositório público, o GitHub desliga os
   agendamentos depois de 60 dias sem atividade no repositório (commits, por exemplo). Se
   o site ficar mais de dois meses sem nenhuma mudança, confira em Actions se as rotinas
   continuam ligadas.
5. **Avisos de falha do GitHub** de rotina agendada vão por e-mail para quem alterou o
   agendamento por último, não necessariamente para a gerência. Por isso existe o alerta
   próprio por webhook (seção 12).
6. **Banco gratuito do Render não serve para dados reais:** expira 30 dias depois de criado
   (apagado após mais 14 dias), tem 1 GB e nenhum tipo de backup.
7. **Credenciais:** conferido que nenhum nome de credencial aparece no código enviado ao
   navegador (`.next/static`). A integração com a Tray só roda no servidor
   (`src/lib/tray`). Arquivos `.env*` estão fora do git. Regra: nada com prefixo
   `NEXT_PUBLIC_` pode ser segredo, porque esse prefixo vai para o navegador.

## 3. Arquitetura de proteção

### 3.1 Repositório (vale hoje)

```
GitHub (original) ──todo dia 02:37──► cópia conferida (git bundle) ──► armazenamento externo
      │                                                                 (quando configurado)
      ├─ regra do ramo: sem force push e sem exclusão (ativa)
      ├─ Render: volta a uma publicação anterior (rollback) se uma publicação der problema
      └─ cópia mensal offline no computador ou HD da gerência (npm run repositorio:backup)
```

A cópia leva tudo: todo o histórico, todos os ramos e etiquetas, inclusive
`assets-originais`. Antes de guardar, a rotina confere a cópia de três jeitos (`git bundle
verify`, um clone de teste com `git fsck --full`, e todas as referências iguais às do
GitHub). Com chave pública configurada, o arquivo é guardado criptografado.

**Por que não guardar a cópia no próprio GitHub (artefatos):** o plano gratuito inclui
500 MB de armazenamento de artefatos, e a cópia tem uns 255 MB. Duas cópias já passariam do
limite. Além disso, uma cópia dentro do GitHub some junto com o repositório. A rotina guarda
no GitHub só o manifesto (lista de ramos e commits, poucos KB, por 90 dias).

### 3.2 Banco de dados (quando existir)

Quatro camadas, da mais rápida para a mais independente:

1. **Banco PostgreSQL pago no Render**, nunca o gratuito. O acesso de fora fica
   **desligado**: o site e o backup usam o endereço interno, na mesma região.
2. **Recuperação a um ponto no tempo (PITR) do Render:** volta o banco a qualquer momento
   recente, num banco novo. Cobre os últimos 3 dias no workspace Hobby e 7 dias no Pro ou
   acima. Só existe nos planos pagos.
3. **Backup lógico diário, independente e criptografado**, fora do Render (armazenamento
   S3 compatível: Backblaze B2, Cloudflare R2, Amazon S3…). Roda como Cron Job no Render,
   pelo endereço interno. É o que protege contra problema no próprio Render, na conta ou
   numa operação que só foi notada depois de 7 dias.
4. **Backup antes de operações de risco** (`banco:proteger`): antes de migração,
   atualização crítica ou operação que apaga dados. Se o backup falhar, a operação não roda.

**Por que o backup do banco não roda no GitHub Actions:** o repositório é público. Os
registros das execuções ficam visíveis e os artefatos podem ser baixados por qualquer
pessoa com conta no GitHub. Além disso, o banco precisaria ficar aberto para a internet.

**Criptografia:** o backup é criptografado com `age` usando só a chave **pública**. Quem faz
o backup não consegue ler os backups. A chave **privada** fica offline, com dois
responsáveis (seção 9), e só é usada para verificar e restaurar.

## 4. Frequência e retenção

| Tipo | Quando | Fica guardado por |
| --- | --- | --- |
| Diário | Todo dia (repositório: 02:37 de Brasília) | 8 dias |
| Semanal | A cópia de domingo | 36 dias (5 semanas) |
| Mensal | A cópia do dia 1º | 400 dias (13 meses) |
| Antes de operação | Antes de migração, atualização crítica, operação destrutiva ou pedido manual | 90 dias |
| PITR do Render (banco) | Contínuo | 3 dias (Hobby) ou 7 dias (Pro ou acima) |

- As datas seguem o horário de Brasília.
- Cada cópia fica numa pasta da sua classe: `diario/`, `semanal/`, `mensal/`,
  `pre-operacao/`. As cópias do repositório ficam em `repositorio/` (mesmas classes).
- **Numa pasta local**, a própria rotina apaga o que venceu e nunca apaga a cópia mais
  recente.
- **No armazenamento externo**, quem apaga é a regra de ciclo de vida do bucket, uma regra
  por pasta, com os prazos da tabela. A credencial da rotina só grava e lê: ela não
  consegue apagar nada (testado). Ligue também o versionamento e, se o provedor oferecer, o
  bloqueio de objetos (object lock) com o mesmo prazo.
- Nada é sobrescrito: cada cópia tem um nome único e a rotina recusa gravar um nome que já
  existe.
- **Repositório:** a cópia diária é pulada quando nada mudou desde a última, desde que a
  última ainda exista e tenha menos de 7 dias. As semanais, mensais e as de antes de
  operação são sempre feitas.

## 5. O que cada backup confere

**Banco** (`npm run banco:backup`):

1. Confere as ferramentas (`pg_dump` precisa ser da mesma versão do servidor ou mais nova).
2. Conecta. Se não conseguir, dispara o alerta `erro-conexao`.
3. Confere o espaço livre (o maior entre 1 GB e 2 vezes o tamanho do banco). Se faltar,
   dispara `espaco-insuficiente` e não grava nada.
4. Congela um instante do banco (transação somente leitura) e faz o `pg_dump` desse
   instante. As contagens e checksums do manifesto saem do mesmo instante.
5. Confere o arquivo (`pg_restore --list` acha os dados de cada tabela com linhas).
6. Criptografa e apaga a versão sem criptografia.
7. Compara com o backup anterior. Se uma tabela sumiu ou perdeu mais de 20% das linhas
   (tabelas com 50 linhas ou mais), dispara `operacao-suspeita`. O backup é guardado mesmo
   assim, e o anterior continua guardado.
8. Envia o arquivo e o manifesto (sem dado de cliente: só nomes de tabelas, contagens e
   checksums), aplica a retenção e registra a operação.

**Repositório** (`npm run repositorio:backup`): clone espelho do GitHub, `git bundle`,
`git bundle verify`, clone de teste a partir da cópia, `git fsck --full`, referências
iguais às da origem, criptografia (se houver chave), envio, retenção e registro.

## 6. Configuração

Só nomes, nunca valores neste documento. No Render (Cron Job do banco) ficam nas variáveis
do serviço. No GitHub (cópia do repositório) ficam em Settings → Secrets and variables →
Actions → **Secrets**.

| Variável | Para que serve |
| --- | --- |
| `BACKUP_DATABASE_URL` | Endereço interno do banco com o usuário `dt_backup` (só leitura) |
| `DATABASE_URL` | Endereço do banco do site. O kit se recusa a restaurar por cima dele |
| `BACKUP_AGE_RECIPIENTS` | Chave(s) pública(s) `age1…` para criptografar |
| `BACKUP_AGE_IDENTITY` | Caminho da chave **privada**. Só no computador de quem verifica ou restaura, nunca no servidor |
| `BACKUP_S3_BUCKET`, `BACKUP_S3_ENDPOINT`, `BACKUP_S3_REGIAO` | Onde guardar (armazenamento externo) |
| `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` | Credencial que só grava e lê |
| `BACKUP_S3_ESTILO`, `BACKUP_S3_PREFIXO` | Opcionais: `virtual` para endereço por subdomínio; subpasta no bucket |
| `BACKUP_DESTINO` | Alternativa ao S3: uma pasta (HD externo, por exemplo) |
| `BACKUP_NOME` | Nome do banco nos arquivos e alertas (ex.: `producao`) |
| `ALERTA_WEBHOOK_URL` | Para onde vão os alertas (Slack, Google Chat ou Discord) |
| `BACKUP_MIN_LIVRE_MB`, `BACKUP_QUEDA_SUSPEITA`, `BACKUP_TMP`, `PG_BIN`, `BACKUP_OPERADOR` | Ajustes opcionais (padrões: 1024 MB, 20%, pasta temporária do sistema) |
| `CONFIRMAR_BANCO` | Só na hora de uma operação destrutiva: o nome exato do banco |

## 7. Procedimento de restauração

### 7.1 Banco de dados

**Antes de começar:** um dos responsáveis com a chave privada; um banco **novo e vazio**.
O kit nunca restaura por cima do banco do site e recusa banco que não esteja vazio.

1. **Entender o que aconteceu e escolher o ponto de volta.** Se foi nos últimos 3 ou 7
   dias, o PITR do Render é o caminho mais rápido: no painel do banco, Recovery, escolha o
   momento (Point-in-Time Recovery → Restore database). O Render cria um banco novo com o
   estado daquele momento; o original continua como está. Se foi antes disso, ou
   o problema é no Render, use o backup lógico.
2. **Criar o banco novo e vazio** (Render: New → PostgreSQL, mesma região, plano pago).
3. **Verificar o backup escolhido:**
   `npm run banco:verificar -- --id <id>`
   (baixa, confere o sha256, descriptografa e confere o conteúdo).
4. **Restaurar no banco novo:**
   `npm run banco:restaurar -- --id <id> --para <endereço do banco novo>`
   A restauração é uma transação só: se falhar, o banco novo continua vazio.
5. **Validação automática:** cada tabela com o mesmo número de linhas e o mesmo checksum de
   conteúdo do manifesto, as sequências no mesmo valor e a mesma quantidade de índices,
   restrições, visões, funções, gatilhos e tipos. A saída mostra `OK` tabela por tabela.
   Saída 0 = idêntico ao momento do backup.
6. **Validação manual depois da restauração:**
   - abrir o site apontando para o banco novo num serviço de teste e conferir catálogo,
     login e um pedido de teste (sem pagamento real);
   - conferir os últimos pedidos e clientes do período com a equipe;
   - anotar o que se perdeu entre o backup e o problema (pedidos desse intervalo).
7. **Trocar:** mudar `DATABASE_URL` do site para o banco novo e publicar de novo. O banco
   antigo fica parado, sem apagar, por pelo menos 7 dias, para investigação.
8. **Registro:** a restauração fica no registro de operações. Anote também o incidente
   (data, causa, ponto de volta, perda) e rode um backup novo do banco restaurado.

### 7.2 Repositório

1. `npm run repositorio:restaurar -- --para ./restaurado.git`
   (a mais recente; `--id <id>` para outra). Precisa de `BACKUP_AGE_IDENTITY` se a cópia
   for criptografada, e das variáveis do destino (seção 6).
2. A restauração confere sozinha: sha256, descriptografia, `git bundle verify`,
   `git fsck --full` e todas as referências iguais às do manifesto. A pasta restaurada não
   aponta para o GitHub, para nenhum `git push` sair dela por engano.
3. Para trabalhar nos arquivos: `git clone ./restaurado.git pasta-de-trabalho`.
4. **Republicar no GitHub** (passo manual, decidido por um responsável): crie um
   repositório **novo e vazio** e rode `git -C restaurado.git push --mirror <endereço do
   repositório novo>`. Nunca faça `push --mirror` para um repositório que tem conteúdo sem
   antes fazer uma cópia dele: o comando substitui todos os ramos.
5. Se o repositório mudou de endereço, aponte o serviço do Render para ele (Settings →
   Build & Deploy).

**Publicação ruim no site** (não é perda de dados): no Render, volte a uma publicação
anterior que deu certo (Rollback). Isso desliga a publicação automática; religue depois de
corrigir.

### 7.3 Verificação de integridade periódica

| Quando | O quê | Quem |
| --- | --- | --- |
| Todo backup | As conferências da seção 5, automáticas | Rotina |
| Todo mês | Teste de restauração: restaurar o backup mais recente num banco temporário (`banco:restaurar`) e a cópia do repositório numa pasta temporária (`repositorio:restaurar`); apagar os temporários depois; anotar data e resultado | Responsável com a chave privada |
| Todo mês | Conferir que a rotina diária rodou nos últimos dias (registro de operações e Actions) | Gerência |
| Depois de cada restauração real | Validação manual (7.1, passo 6) | Responsável |

A verificação completa precisa da chave privada, que não fica no servidor. Por isso a
rotina automática confere o arquivo **antes** de criptografar, e o teste mensal com a chave
fecha o ciclo.

## 8. Plano de contingência

| Situação | O que fazer |
| --- | --- |
| Banco apagado ou corrompido | PITR do Render (até 3 ou 7 dias) ou restauração do backup lógico num banco novo (7.1) |
| Exclusão acidental de linhas ou de uma tabela | Restaurar o backup de antes num banco **novo**, conferir e trazer de volta só o que foi perdido, com `banco:proteger` |
| Migração que deu errado | Restaurar o backup de antes da migração (o id vem no alerta `falha-migracao`) num banco novo e trocar o `DATABASE_URL`; ou aplicar a migração de volta já escrita (seção 11) |
| Render fora do ar por muito tempo | O backup é PostgreSQL padrão: restaura em qualquer outro PostgreSQL. O site pode ser publicado em outro serviço a partir do repositório |
| Repositório apagado, conta perdida ou histórico reescrito | Restaurar a cópia do repositório (7.2). Qualquer clone recente também serve |
| Chave privada perdida | Backups antigos ficam ilegíveis. Por isso: duas cópias offline com duas pessoas. Se acontecer: gerar um par novo, trocar `BACKUP_AGE_RECIPIENTS` e fazer um backup imediatamente |
| Chave privada vazada | Gerar um par novo, trocar a chave pública, trocar também a credencial do armazenamento e fazer um backup novo |
| Senha do banco ou do armazenamento vazada | Trocar no Render ou no provedor e atualizar as variáveis. Conferir o registro de operações |
| Armazenamento externo fora do ar | O backup falha e o alerta chega. O PITR do Render continua cobrindo. Se demorar, fazer um backup manual para uma pasta local |
| Alerta de falha de backup | Ler a mensagem (ela diz o motivo), corrigir e rodar `npm run banco:backup` à mão. Dois dias seguidos sem backup é incidente |
| Dados da loja antiga (Tray, SavWin) | Pedir a exportação aos fornecedores |

## 9. Responsáveis e permissões

| Papel | Quem | O que pode |
| --- | --- | --- |
| Responsável principal | A definir (gerência) | Guarda a cópia 1 da chave privada; autoriza restauração em produção e operações destrutivas; acesso de administrador ao Render, ao GitHub e ao armazenamento |
| Responsável substituto | A definir | Guarda a cópia 2 da chave privada; pode restaurar na ausência do principal |
| Técnico / desenvolvedor | A definir | Roda migrações com `banco:proteger`; não precisa da chave privada para fazer backups |

**Permissões no banco** (`scripts/banco/papeis.sql`):

- `dt_app` (o site): só lê e grava linhas; não cria, não altera e não apaga tabelas;
  20 conexões; consultas limitadas a 30 s.
- `dt_backup` (o backup): só leitura, e toda transação dele já começa somente leitura;
  5 conexões.
- Dono do banco: só para migrações, via `banco:proteger`.

**Outras permissões:**

- Armazenamento: uma credencial da rotina que só grava e lê; a credencial de administrador
  fica só com os responsáveis.
- GitHub, Render e armazenamento: verificação em duas etapas ligada para todos.
- Operação destrutiva em produção: duas pessoas (quem roda e quem confirma o nome do banco
  em `CONFIRMAR_BANCO`).

## 10. Segurança

| Pedido | Como está |
| --- | --- |
| Nenhuma credencial no navegador | Conferido no código publicado. A Tray só roda no servidor. Nada secreto com prefixo `NEXT_PUBLIC_` |
| Variáveis de ambiente | Todas as credenciais do kit vêm de variáveis; `.env*` fora do git; senhas do banco passadas por `PGPASSWORD`, nunca na linha de comando; a chave do armazenamento vai pela entrada padrão do `curl`; o token do GitHub vai por variável de configuração do git |
| Restringir permissões | Papéis de menor privilégio (seção 9); credencial do armazenamento sem permissão de apagar; workflow do GitHub só com permissão de leitura |
| Sem acesso público ao banco | No Render, página Info do banco, seção Networking: o padrão `0.0.0.0/0` aceita qualquer IP; trocar por uma lista restrita ou desligar o acesso de fora. Site e backup usam o endereço interno. Conexões de fora, quando existirem, são sempre com TLS |
| Proteger operações administrativas | `banco:proteger`: backup antes, análise do SQL, ensaio num banco separado, `CONFIRMAR_BANCO` para operações destrutivas. O site não tem área administrativa hoje |
| Registrar operações críticas | Cada backup, verificação, restauração, recusa e comando protegido vira uma linha no registro (`registro/` no destino), com data, operador, máquina e resultado, sem senhas |
| Segurança do site (limites de tentativas, cabeçalhos, CSRF, registro de eventos) | Auditoria de 2026-12-15 em [`docs/SEGURANCA.md`](SEGURANCA.md) |
| Estabilidade e monitoramento de falhas (telas de erro, sem conexão, dados salvos conferidos, relatos sem dados pessoais) | Relatório de 2026-12-15 em [`docs/ESTABILIDADE.md`](ESTABILIDADE.md) |
| Monitoramento contínuo (logs estruturados, alertas, painel técnico restrito, diagnóstico) | [`docs/OBSERVABILIDADE.md`](OBSERVABILIDADE.md) |

## 11. Migrações

1. Escrever a migração em arquivo `.sql`, dentro de uma transação (`BEGIN` … `COMMIT`)
   sempre que possível.
2. Verificar compatibilidade e perda de dados: `npm run banco:analisar -- migracao.sql`.
   Saída 1 = há comando que apaga dados; 2 = só avisos de compatibilidade (renomear coluna,
   tornar obrigatória, coluna obrigatória sem valor padrão); 0 = nada de risco.
3. Escrever **antes** a migração de volta (rollback) e guardar junto.
4. Testar em ambiente separado e só depois na produção, com backup antes, numa linha só:
   `npm run banco:proteger -- --motivo pre-migracao --analisar migracao.sql --ensaio <banco vazio de ensaio> -- psql -v ON_ERROR_STOP=1 -f migracao.sql`
   O kit faz o backup, restaura esse backup no banco de ensaio, roda a migração lá e só
   então roda na produção. Se falhar no ensaio, a produção não é tocada.
5. Evitar perda de dados com o padrão "expandir e depois contrair": primeiro adicionar (coluna
   nova opcional), publicar o site que usa as duas, copiar os dados, e só numa migração
   seguinte, com backup antes, remover o que ficou velho.
6. Comando que apaga dados só roda com `--motivo pre-operacao-destrutiva` e
   `CONFIRMAR_BANCO=<nome do banco>`.

## 12. Monitoramento e alertas

Todo alerta sai no registro da execução (com a palavra `ALERTA`) e, com
`ALERTA_WEBHOOK_URL`, chega no canal escolhido. Nenhum alerta leva senha.

| Alerta | Quando dispara | O que fazer |
| --- | --- | --- |
| `falha-backup` | O backup não foi feito ou não foi guardado | Ler o motivo, corrigir, rodar à mão |
| `erro-conexao` | O backup não conseguiu conectar ao banco | Ver se o banco está no ar, a senha e o endereço interno |
| `espaco-insuficiente` | Falta espaço para fazer o backup | Liberar espaço. No banco pago do Render, ligar o Storage Autoscaling: com 90% de uso, o disco cresce 50% (e não diminui depois) |
| `falha-migracao` | Migração falhou no ensaio ou na produção | Seção 8 (vem com o id do backup de antes) |
| `operacao-suspeita` | Tabela sumiu ou perdeu mais de 20% das linhas desde o backup anterior | Conferir se foi intencional; se não, restaurar (seção 8) |
| `falha-verificacao` | Backup corrompido, chave errada ou arquivo que não confere | Rodar `banco:verificar` no backup anterior e investigar |
| `falha-restauracao` | A restauração falhou ou não bateu com o manifesto | Não trocar o banco; tentar o backup anterior |

**O que não gera alerta sozinho:** uma rotina que **não roda** (agendamento desligado,
serviço parado). Por isso a conferência mensal da seção 7.3. Opcional: um serviço de
"batimento" que avisa quando o sinal diário não chega.

**Cópia do repositório:** além do webhook, o GitHub manda e-mail de falha para quem alterou
o agendamento por último.

**Backup que não rodou:** a rotina "Saúde do site" confere a última execução do "Backup do
repositório" e abre uma Issue `falha-de-backup` ou `backup-atrasado` (sem sucesso em 30 h, ou
rotina desligada pelo GitHub) — ver [`docs/OBSERVABILIDADE.md`](OBSERVABILIDADE.md). Quando
houver banco, a mesma rotina confere se ele responde e se está perto do limite.

## 13. Rotina do banco em produção: Cron Job no Render (modelo, ainda não testado lá)

Quando o banco existir:

1. Render → New → **Cron Job**, mesma região do banco, a partir deste repositório, com uma
   imagem Docker que tenha Node 22, `age` e o cliente do PostgreSQL na versão do servidor.
   Modelo de `Dockerfile` (troque `17` pela versão do banco):

   ```dockerfile
   FROM node:22-bookworm-slim
   RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl age postgresql-common \
    && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y \
    && apt-get install -y --no-install-recommends postgresql-client-17 \
    && rm -rf /var/lib/apt/lists/*
   WORKDIR /app
   COPY package.json ./
   COPY scripts ./scripts
   CMD ["node", "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/banco/backup.ts"]
   ```

2. Agendamento: `17 5 * * *` (o Render usa UTC: 02:17 de Brasília).
3. Variáveis: as da seção 6, com `BACKUP_DATABASE_URL` no endereço **interno** e o usuário
   `dt_backup`. Sem `BACKUP_AGE_IDENTITY`.
4. Custo: o Cron Job do Render cobra a partir de US$ 1 por mês. Cada execução pode durar até
   12 horas. Ele não acessa disco persistente, por isso as cópias vão para o armazenamento
   externo.
5. Antes de confiar na rotina: rodar uma vez à mão, ver o backup no bucket e fazer o teste
   de restauração (seção 7.3).

## 14. Evidências dos testes

Nenhum teste tocou dado real. Arquivos completos, sem edição:

- `docs/evidencias/teste-backup-restauracao-banco-2026-12-14.txt`
- `docs/evidencias/teste-backup-restauracao-repositorio-2026-12-14.txt`

**Banco: 66 de 66 conferências OK.** Ambiente: dois servidores PostgreSQL 16 descartáveis
nesta máquina de desenvolvimento, um como "produção" e outro como "restauração", com dados
**sintéticos** (40.053 linhas em 11 tabelas, uma delas particionada em 3 partes, com enum,
jsonb, bytea, visão, gatilho e chaves estrangeiras). O que foi provado:

- permissões: `dt_backup` só lê; `dt_app` grava linhas, mas não cria nem apaga tabelas;
- backup criptografado (356 KB); nenhum e-mail de cliente legível no arquivo; manifesto sem
  dado de cliente; arquivo só legível pelo dono; nenhum arquivo sem criptografia sobra;
- restauração num servidor separado, validada pelo kit e por três conferências
  independentes (conteúdo de cada tabela e sequências, estrutura idêntica, dados idênticos
  linha a linha); o banco de origem não mudou;
- travas: recusa restaurar por cima da origem (inclusive escrita de outro jeito) e em banco
  que não está vazio;
- arquivo com 1 byte alterado e chave errada são rejeitados;
- alertas: banco fora do ar, pouco espaço, migração com erro, backup corrompido, queda de
  40% dos pedidos;
- migração com erro barrada no ensaio, sem tocar a produção; migração que quebra no meio
  revertida restaurando o backup de antes; migração correta passa;
- operação destrutiva recusada sem motivo e sem `CONFIRMAR_BANCO`; com eles, backup antes e
  a tabela apagada foi recuperada do backup (1.500 linhas);
- retenção (vencidos apagados, mensal mantido), dois backups ao mesmo tempo sem conflito;
- armazenamento S3 **simulado**: envio, verificação e restauração a partir dele; chave
  errada rejeitada; a credencial da rotina não consegue apagar (HTTP 403);
- nenhuma senha em registros, alertas, manifestos ou saídas.

**Repositório: 26 de 26 conferências OK.** Origem: o repositório real no GitHub, só
leitura. Cópia de 255 MB criptografada; restauração numa pasta nova com o ramo principal no
mesmo commit do GitHub (mesmos arquivos e histórico), `git fsck --full` sem erro, 87
arquivos em `assets-originais`; cópia diária sem mudança não duplica; travas (pasta não
vazia, id inválido, chave errada, 1 byte alterado, origem fora do ar) com alertas; envio e
restauração pelo S3 simulado; registro de operações; chave privada fora de registros e
saídas.

**Testes automáticos:** 89 testes (`npm test`), entre eles os do kit (endereços, retenção
em horário de Brasília, comparação, detecção de queda, análise de migração, alertas sem
senha, token do git fora dos argumentos). A checagem de tipos passa.

## 15. Limites, sem rodeio

- **Não há banco hoje.** O kit está pronto e testado, mas não roda em produção. A rotina do
  Render (seção 13) é um modelo que ainda não foi testado no Render.
- **A cópia diária do repositório só fica guardada** quando o armazenamento externo estiver
  configurado. Até lá, ela é feita e conferida todo dia, mas não fica guardada.
- O armazenamento S3 foi testado com um **simulador**, não com um provedor real. O primeiro
  envio real deve ser conferido com uma restauração.
- O PITR e as exportações do Render não foram testados (exigem banco pago).
- Este documento descreve medidas técnicas. Ele **não** atesta conformidade com a LGPD nem
  com outra norma.

## 16. Pendências da gerência

1. **Armazenamento externo** (Backblaze B2, Cloudflare R2, Amazon S3 ou similar), em
   conta da empresa: criar o bucket, ligar versionamento (e bloqueio de objetos, se houver),
   criar as regras de ciclo de vida da seção 4 e duas credenciais (rotina: grava e lê;
   administrador: com os responsáveis). Cadastrar as `BACKUP_S3_*` nos Secrets do GitHub.
2. **Chave de criptografia:** no computador da gerência, `age-keygen -o chave-backup-dtlog.txt`.
   Guardar duas cópias offline com duas pessoas (por exemplo, pendrive em cofre e cofre de
   senhas). Cadastrar só a linha `age1…` (a chave pública) em `BACKUP_AGE_RECIPIENTS`.
3. **Responsáveis:** nomes do principal e do substituto (seção 9).
4. **Canal de alertas:** criar um webhook (Slack, Google Chat ou Discord) e cadastrar em
   `ALERTA_WEBHOOK_URL` (nos Secrets do GitHub e, para os avisos imediatos do site, também nas
   variáveis do Render).
5. ~~Proteção do ramo no GitHub~~: feito em 15/12/2026 (regra "Proteger o ramo do site").
6. **Repositório público ou privado:** decidir (achado 3).
7. **Cópia offline mensal:** rodar `npm run repositorio:backup` com `BACKUP_DESTINO`
   apontando para um HD externo.
8. **Loja antiga:** pedir à Tray e à SavWin a exportação dos dados.
9. **Quando for criar o banco:** plano pago, acesso externo desligado, `papeis.sql` e a
   rotina da seção 13.
10. **Monitoramento:** criar a senha do painel técnico e as demais pendências de
    [`docs/OBSERVABILIDADE.md`](OBSERVABILIDADE.md), seção 11.
