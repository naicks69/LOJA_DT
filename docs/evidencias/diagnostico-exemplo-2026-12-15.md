# Diagnóstico pelos logs — DT Log

Período: 2026-12-15T17:44:17.448Z a 2026-12-15T17:45:12.301Z (UTC) · 63 linhas lidas · info: 22 · aviso: 29 · erro: 8 · critico: 4

## Alertas no período

- 2026-12-15T17:44:20.315Z — COMEÇOU: **Aumento de erros no navegador** (`aumento-de-erros`) — 6 erros de tela em 15 min (normal: 0.0 a cada 15 min).
- 2026-12-15T17:44:20.381Z — COMEÇOU: **Erros no servidor** (`erros-no-servidor`) — 5 erros do servidor em 15 min.
- 2026-12-15T17:44:20.381Z — COMEÇOU: **Falha de API** (`falha-de-api`) — 5 falhas de API em 15 min (relatadas pelo navegador ou erro em rota /api).
- 2026-12-15T17:44:20.476Z — COMEÇOU: **Muitas falhas de autenticação** (`falhas-de-autenticacao`) — 11 acessos recusados em 15 min.
- 2026-12-15T17:44:29.450Z — COMEÇOU: **Lentidão anormal** (`lentidao-anormal`) — servidor engasgando em 3 dos últimos 5 minutos (atraso acima de 300 ms).
- 2026-12-15T17:44:58.564Z — COMEÇOU: **Lentidão anormal** (`lentidao-anormal`) — Apontado pela rotina externa "Saúde do site" (detalhes na execução do GitHub Actions).
- 2026-12-15T17:44:58.815Z — RESOLVIDO: **Lentidão anormal** (`lentidao-anormal`) — durou 0 min
- 2026-12-15T17:44:58.935Z — COMEÇOU: **Fotos ou vídeos sem carregar** (`midia-falhando`) — Apontado pela rotina externa "Saúde do site" (detalhes na execução do GitHub Actions).
- 2026-12-15T17:45:03.350Z — RESOLVIDO: **Fotos ou vídeos sem carregar** (`midia-falhando`) — durou 0 min
- 2026-12-15T17:45:03.637Z — COMEÇOU: **Falha no backup** (`falha-de-backup`) — Apontado pela rotina externa "Saúde do site" (detalhes na execução do GitHub Actions).
- 2026-12-15T17:45:03.931Z — COMEÇOU: **Backup atrasado** (`backup-atrasado`) — Apontado pela rotina externa "Saúde do site" (detalhes na execução do GitHub Actions).
- 2026-12-15T17:45:03.931Z — RESOLVIDO: **Falha no backup** (`falha-de-backup`) — durou 0 min
- 2026-12-15T17:45:04.936Z — RESOLVIDO: **Backup atrasado** (`backup-atrasado`) — durou 0 min
- 2026-12-15T17:45:05.976Z — COMEÇOU: **Banco de dados perto do limite** (`banco-no-limite`) — Apontado pela rotina externa "Saúde do site" (detalhes na execução do GitHub Actions).
- 2026-12-15T17:45:06.281Z — COMEÇOU: **Banco de dados indisponível** (`banco-indisponivel`) — Apontado pela rotina externa "Saúde do site" (detalhes na execução do GitHub Actions).
- 2026-12-15T17:45:06.281Z — RESOLVIDO: **Banco de dados perto do limite** (`banco-no-limite`) — durou 0 min
- 2026-12-15T17:45:06.790Z — RESOLVIDO: **Banco de dados indisponível** (`banco-indisponivel`) — durou 0 min

## Reinícios do servidor

4 início(s): 2026-12-15T17:44:17.448Z (versão local); 2026-12-15T17:44:37.932Z (versão local); 2026-12-15T17:45:09.334Z (versão local); 2026-12-15T17:45:12.301Z (versão local). Reinício fora de uma publicação costuma ser queda por memória — veja o alerta "memoria-alta".

Verificações externas recebidas: 19 (12 sem alerta).

## Problemas, do mais grave ao menos

### 1. Erro de JavaScript no navegador — / (erro)

- **Onde ocorreu:** no navegador do visitante, página/rota `/`, erro `Error` — "Falha simulada de teste numero 1".
- **Operação afetada:** Alguma interação ou carregamento na página /.
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:44 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Provável: a página abriu, mas a função que falhou (botão, filtro, sacola...) pode não ter respondido. Aparelhos: computador 1.
- **Como reproduzir:**
  1. Abra http://127.0.0.1:3331/ num computador (versão local) com o Console do navegador aberto (F12).
  1. Procure a mensagem "Falha simulada de teste numero 1".
  1. O local arquivo:linha aponta o trecho; rode `npm run dev` para ver o nome real do arquivo.
- **Como corrigir:**
  1. Trate o caso que gerou o erro (valor vazio, item que sumiu, recurso que não carregou).
  1. Rode `npm test` e `node scripts/estabilidade/verificar-navegador.cjs`, publique e acompanhe no painel.

### 2. Erro de JavaScript no navegador — / (erro)

- **Onde ocorreu:** no navegador do visitante, página/rota `/`, erro `Error` — "Falha simulada de teste numero 2".
- **Operação afetada:** Alguma interação ou carregamento na página /.
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:44 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Provável: a página abriu, mas a função que falhou (botão, filtro, sacola...) pode não ter respondido. Aparelhos: computador 1.
- **Como reproduzir:**
  1. Abra http://127.0.0.1:3331/ num computador (versão local) com o Console do navegador aberto (F12).
  1. Procure a mensagem "Falha simulada de teste numero 2".
  1. O local arquivo:linha aponta o trecho; rode `npm run dev` para ver o nome real do arquivo.
- **Como corrigir:**
  1. Trate o caso que gerou o erro (valor vazio, item que sumiu, recurso que não carregou).
  1. Rode `npm test` e `node scripts/estabilidade/verificar-navegador.cjs`, publique e acompanhe no painel.

### 3. Erro de JavaScript no navegador — / (erro)

- **Onde ocorreu:** no navegador do visitante, página/rota `/`, erro `Error` — "Falha simulada de teste numero 3".
- **Operação afetada:** Alguma interação ou carregamento na página /.
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:44 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Provável: a página abriu, mas a função que falhou (botão, filtro, sacola...) pode não ter respondido. Aparelhos: computador 1.
- **Como reproduzir:**
  1. Abra http://127.0.0.1:3331/ num computador (versão local) com o Console do navegador aberto (F12).
  1. Procure a mensagem "Falha simulada de teste numero 3".
  1. O local arquivo:linha aponta o trecho; rode `npm run dev` para ver o nome real do arquivo.
- **Como corrigir:**
  1. Trate o caso que gerou o erro (valor vazio, item que sumiu, recurso que não carregou).
  1. Rode `npm test` e `node scripts/estabilidade/verificar-navegador.cjs`, publique e acompanhe no painel.

### 4. Erro de JavaScript no navegador — / (erro)

- **Onde ocorreu:** no navegador do visitante, página/rota `/`, erro `Error` — "Falha simulada de teste numero 4".
- **Operação afetada:** Alguma interação ou carregamento na página /.
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:44 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Provável: a página abriu, mas a função que falhou (botão, filtro, sacola...) pode não ter respondido. Aparelhos: computador 1.
- **Como reproduzir:**
  1. Abra http://127.0.0.1:3331/ num computador (versão local) com o Console do navegador aberto (F12).
  1. Procure a mensagem "Falha simulada de teste numero 4".
  1. O local arquivo:linha aponta o trecho; rode `npm run dev` para ver o nome real do arquivo.
- **Como corrigir:**
  1. Trate o caso que gerou o erro (valor vazio, item que sumiu, recurso que não carregou).
  1. Rode `npm test` e `node scripts/estabilidade/verificar-navegador.cjs`, publique e acompanhe no painel.

### 5. Erro de JavaScript no navegador — / (erro)

- **Onde ocorreu:** no navegador do visitante, página/rota `/`, erro `Error` — "Falha simulada de teste numero 5".
- **Operação afetada:** Alguma interação ou carregamento na página /.
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:44 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Provável: a página abriu, mas a função que falhou (botão, filtro, sacola...) pode não ter respondido. Aparelhos: computador 1.
- **Como reproduzir:**
  1. Abra http://127.0.0.1:3331/ num computador (versão local) com o Console do navegador aberto (F12).
  1. Procure a mensagem "Falha simulada de teste numero 5".
  1. O local arquivo:linha aponta o trecho; rode `npm run dev` para ver o nome real do arquivo.
- **Como corrigir:**
  1. Trate o caso que gerou o erro (valor vazio, item que sumiu, recurso que não carregou).
  1. Rode `npm test` e `node scripts/estabilidade/verificar-navegador.cjs`, publique e acompanhe no painel.

### 6. Erro de JavaScript no navegador — / (erro)

- **Onde ocorreu:** no navegador do visitante, página/rota `/`, erro `Error` — "Falha simulada de teste numero 6".
- **Operação afetada:** Alguma interação ou carregamento na página /.
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:44 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Provável: a página abriu, mas a função que falhou (botão, filtro, sacola...) pode não ter respondido. Aparelhos: computador 1.
- **Como reproduzir:**
  1. Abra http://127.0.0.1:3331/ num computador (versão local) com o Console do navegador aberto (F12).
  1. Procure a mensagem "Falha simulada de teste numero 6".
  1. O local arquivo:linha aponta o trecho; rode `npm run dev` para ver o nome real do arquivo.
- **Como corrigir:**
  1. Trate o caso que gerou o erro (valor vazio, item que sumiu, recurso que não carregou).
  1. Rode `npm test` e `node scripts/estabilidade/verificar-navegador.cjs`, publique e acompanhe no painel.

### 7. Erro no servidor ao responder uma API — /api/saude/simular (erro)

- **Onde ocorreu:** no servidor, página/rota `/api/saude/simular`, erro `Error` — "Falha simulada no ambiente de demonstração (observabilidade)".
- **Operação afetada:** Responder a API /api/saude/simular (POST).
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:44 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Sim: quem fez a ação recebeu erro 500 e viu o aviso de falha com "Tentar de novo". Nada foi salvo pela metade, mas a ação não aconteceu.
- **Como reproduzir:**
  1. Repita a chamada (POST /api/saude/simular) no ambiente de demonstração com os mesmos dados.
  1. Procure nos logs do Render a linha de erro do Next.js no mesmo horário.
- **Como corrigir:**
  1. Leia o nome e a mensagem do erro e a linha do código apontada no log completo.
  1. Corrija, crie um teste que reproduz o caso, rode `npm test` e publique.
  1. Confira no painel (/admin/saude) que "Erros do servidor" parou de subir.

### 8. Erro de JavaScript no navegador — /checkout (erro)

- **Onde ocorreu:** no navegador do visitante, página/rota `/checkout` — "Falha para [e-mail] cpf [cpf] cartao [numero] [omitido] senha=[omitido]".
- **Operação afetada:** Alguma interação ou carregamento na página /checkout.
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:44 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Provável: a página abriu, mas a função que falhou (botão, filtro, sacola...) pode não ter respondido. Aparelhos: celular 1.
- **Como reproduzir:**
  1. Abra http://127.0.0.1:3331/checkout num celular (versão local) com o Console do navegador aberto (F12).
  1. Procure a mensagem "Falha para [e-mail] cpf [cpf] cartao [numero] [omitido] senha=[omitido]".
  1. O local arquivo:linha aponta o trecho; rode `npm run dev` para ver o nome real do arquivo.
- **Como corrigir:**
  1. Trate o caso que gerou o erro (valor vazio, item que sumiu, recurso que não carregou).
  1. Rode `npm test` e `node scripts/estabilidade/verificar-navegador.cjs`, publique e acompanhe no painel.

### 9. Senha errada no painel técnico — /api/saude/detalhes (aviso)

- **Onde ocorreu:** no servidor, página/rota `/api/saude/detalhes`.
- **Operação afetada:** Tentativa de abrir /admin/saude ou /api/saude/* com senha/token errado. Rota: /api/saude/detalhes.
- **É recorrente?** **Repetido** (concentrado num período curto) — 11 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:45 (UTC), em 2 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Nenhum para clientes. Muitas seguidas: troque o PAINEL_TECNICO_TOKEN no Render e no GitHub.
- **Como reproduzir:**
  1. Ambiente de demonstração: `bash scripts/seguranca/teste-demonstracao.sh` reproduz cada recusa.
- **Como corrigir:**
  1. Detalhes em docs/SEGURANCA.md.

### 10. Senha errada no painel técnico — /admin/saude (aviso)

- **Onde ocorreu:** no servidor, página/rota `/admin/saude`, local técnico `painel`.
- **Operação afetada:** Tentativa de abrir /admin/saude ou /api/saude/* com senha/token errado. Rota: /admin/saude.
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:44 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Nenhum para clientes. Muitas seguidas: troque o PAINEL_TECNICO_TOKEN no Render e no GitHub.
- **Como reproduzir:**
  1. Ambiente de demonstração: `bash scripts/seguranca/teste-demonstracao.sh` reproduz cada recusa.
- **Como corrigir:**
  1. Detalhes em docs/SEGURANCA.md.

### 11. Acesso à área administrativa bloqueado — /admin/produtos (aviso)

- **Onde ocorreu:** no servidor, página/rota `/admin/produtos`, local técnico `admin`.
- **Operação afetada:** Alguém tentou abrir /admin. Rota: /admin/produtos.
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:44 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Nenhum. É varredura comum de robôs.
- **Como reproduzir:**
  1. Ambiente de demonstração: `bash scripts/seguranca/teste-demonstracao.sh` reproduz cada recusa.
- **Como corrigir:**
  1. Detalhes em docs/SEGURANCA.md.

### 12. Foto ou vídeo sem carregar — / (aviso)

- **Onde ocorreu:** no navegador do visitante, página/rota `/`, local técnico `/media/arquivo-que-nao-existe-teste.webp`.
- **Operação afetada:** Carregar /media/arquivo-que-nao-existe-teste.webp na página /.
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:44 e 2026-12-15 17:44 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Sim, visual: a foto ficou escondida (sem ícone de imagem quebrada). Aparelhos: computador 1.
- **Como reproduzir:**
  1. Abra o arquivo direto: `curl -I http://127.0.0.1:3331/media/arquivo-que-nao-existe-teste.webp` (esperado: 200 e tipo imagem/vídeo).
  1. Abra http://127.0.0.1:3331/ num computador (versão local) com a aba Rede (Network) do navegador aberta.
- **Como corrigir:**
  1. Confira se o arquivo existe em public/ com esse nome exato e se foi publicado.
  1. Se o nome mudou, atualize a referência no código e em scripts/observabilidade/alvos.json.
  1. Se for muito pesado e só falha no celular, gere uma versão menor.

### 13. Senha errada no painel técnico — /api/saude/verificacao (aviso)

- **Onde ocorreu:** no servidor, página/rota `/api/saude/verificacao`.
- **Operação afetada:** Tentativa de abrir /admin/saude ou /api/saude/* com senha/token errado. Rota: /api/saude/verificacao.
- **É recorrente?** Isolado até agora — 1 vez(es) entre 2026-12-15 17:45 e 2026-12-15 17:45 (UTC), em 1 minuto(s) diferente(s) e 1 hora(s) diferente(s); versões: local.
- **Impacto para o usuário:** Nenhum para clientes. Muitas seguidas: troque o PAINEL_TECNICO_TOKEN no Render e no GitHub.
- **Como reproduzir:**
  1. Ambiente de demonstração: `bash scripts/seguranca/teste-demonstracao.sh` reproduz cada recusa.
- **Como corrigir:**
  1. Detalhes em docs/SEGURANCA.md.

