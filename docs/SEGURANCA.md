# Segurança e proteção contra abuso — DT Log

Auditoria técnica de 15/12/2026, com as correções feitas e os testes de validação.

- **Evidências completas:** [`docs/evidencias/teste-seguranca-2026-12-15.txt`](evidencias/teste-seguranca-2026-12-15.txt).
- **Onde os testes rodaram:** no ambiente de demonstração, uma cópia de produção montada no contêiner de desenvolvimento.
- **No site no ar:** nenhum teste de ataque. Só leitura de cabeçalhos, antes e depois da publicação.

## 1. Resumo

**Como a loja está hoje.** O site é uma vitrine com páginas prontas. Não há no servidor:
- contas, login ou sessões;
- pedidos, pagamento ou banco de dados de clientes.

Login, cadastro e checkout **conferem o preenchimento no navegador e não enviam nada**, e a própria tela avisa isso. Por isso, hoje não existe dado de cliente no servidor que possa vazar ou ser lido por outra pessoa.

**Riscos que existiam de fato:**
- **Falta de cabeçalhos de segurança.** Faltava a política de conteúdo (CSP), a proteção contra o site ser embutido em outro (clickjacking) e o HTTPS obrigatório (HSTS).
- **Disco cheio por endereços inventados.** Endereços de produto inventados eram montados e gravados em disco. Um robô conseguia encher o disco do servidor e derrubar o site.
- **Escape do JSON-LD.** Os dados para o Google eram escritos na página sem o escape correto. Isso vira injeção de código no dia em que o catálogo vier da plataforma.
- **Log inundável.** Pedidos falsos de "Server Action" enchiam o log do servidor.
- **Nenhum limite pronto.** Não havia limite de tentativas para as rotas que vão existir: login, cadastro, recuperação de senha, formulários, busca, administração e checkout.

**Situação:**
- Todos esses riscos foram corrigidos.
- As rotas futuras nascem protegidas: o guarda com limites, bloqueio da área administrativa e proteção contra CSRF já está ativo para os endereços onde elas vão existir.
- O que depende de decisões (plataforma de login, domínio próprio, gateway) está na seção 11.
- Este relatório descreve medidas técnicas. **Não é parecer jurídico nem afirma conformidade legal.**

## 2. Vulnerabilidades encontradas

| # | Vulnerabilidade | Risco | Situação |
| --- | --- | --- | --- |
| V1 | Endereço de produto inventado (`/produto/qualquer-coisa`) era montado e gravado em disco: 6 arquivos e cerca de 110 KB a cada pedido. Um robô com endereços aleatórios enchia o disco do servidor | **Alto** (site fora do ar) | **Corrigido.** Só os produtos do build abrem; o resto vai direto para 404, sem montar nada |
| V2 | Nenhum cabeçalho de segurança: sem CSP, sem HSTS, sem X-Frame-Options, sem nosniff, sem Referrer-Policy, sem Permissions-Policy | **Médio** | **Corrigido.** Cabeçalhos em todas as respostas; CSP testada em 25 páginas sem bloquear nada do site |
| V3 | Sem limite de tentativas nem guarda para as rotas sensíveis que vão existir (login, cadastro, recuperação, formulários, busca, admin, checkout) | **Médio** (risco futuro) | **Corrigido.** Guarda ativo, com limite proporcional ao risco de cada rota (seção 3) |
| V4 | JSON-LD (dados para o Google) escrito sem escapar `<`. Um nome de produto com `</script>` vindo da plataforma injetaria código | **Baixo hoje**, **Alto** com o catálogo vindo da plataforma | **Corrigido.** Escape de `<`, `>`, `&` e quebras especiais |
| V5 | Pedido falso de "Server Action" (cabeçalho `Next-Action`) gravava um rastro de erro de cerca de 10 linhas no log. Era um jeito barato de inundar o registro | **Baixo** | **Corrigido.** Recusado na entrada, com limite e sem rastro |
| V6 | Workflow "Manter site acordado" sem permissões declaradas (herdava as padrão do repositório) | **Baixo** | **Corrigido.** `permissions: contents: read` |
| V7 | Campos de formulário sem tamanho máximo, com regras presas na tela (não reaproveitáveis no servidor) | **Baixo** | **Corrigido.** Regras comuns em `src/lib/formularios.ts`, tamanho máximo em todos os campos |
| V8 | IP real do visitante: a documentação do Render não diz em qual cabeçalho ele chega. `X-Forwarded-For` pode ser forjado se o pedido chegar direto ao servidor | **Médio** | **Reduzido.** Todo limite por IP tem um teto geral que não depende de IP (testado). Falta confirmar o cabeçalho no Render (seção 11) |
| V9 | Preço do item guardado no navegador (sacola) | **Alto** quando houver checkout de verdade | **Não explorável hoje**, porque nada é enviado. Requisito para o checkout: o servidor recalcula preço e estoque e ignora o que vem do navegador |
| V10 | CSP com `'unsafe-inline'` em scripts | **Baixo** | **Aceito.** Sem isso, toda página teria de ser montada a cada visita, deixando o site lento no plano atual. Domínios externos continuam bloqueados (seção 4.1) |
| V11 | Cabeçalhos `x-nextjs-*` mostram que o site usa Next.js | **Informativo** | **Aceito.** Não abrem nenhuma porta |

**Conferido e sem problema:**
- Dependências: `npm audit` com 0 vulnerabilidades.
- Arquivos internos: `/.env`, `/.git`, a pasta do token da Tray e caminhos com `../` dão 404.
- Otimizador de imagens: não está exposto (`/_next/image` dá 404).
- Código-fonte: nenhum mapa de código publicado.
- Busca com `<script>`: o texto não volta para a página.
- Respostas de erro: sem rastro interno.
- Cookies: o site não cria nenhum.
- Endereços com letras codificadas (`%61dmin`): não alcançam rota nenhuma.

## 3. Limite de requisições (rate limiting)

**Onde fica:** o guarda está em `src/proxy.ts` e roda no servidor antes das rotas `/api/*`, `/admin*` e de qualquer pedido de "Server Action".

**Como conta:** cada tipo de rota tem dois limites, contados numa janela deslizante:
- **por cliente (IP):** quanto uma pessoa ou robô pode pedir;
- **teto geral:** todos os clientes somados. Segura ataques vindos de muitos endereços ou com IP forjado.

| Rota (endereço) | Por cliente | Teto geral | Por quê |
| --- | --- | --- | --- |
| Login (`/api/conta/entrar`) | 20 a cada 15 min | 600 a cada 15 min | Barra adivinhação de senha. Cabem várias pessoas reais no mesmo IP |
| Cadastro (`/api/conta/cadastro`) | 5 por hora | 120 por hora | Barra criação de contas em massa |
| Recuperação de senha (`/api/conta/recuperar-senha`) | 5 por hora | 60 por hora | Barra disparo de e-mails e descoberta de quem tem conta |
| Formulários (`/api/formularios/*`, `/api/contato`, `/api/newsletter`) | 10 a cada 10 min | 300 a cada 10 min | Barra spam |
| Busca (`/api/busca`) | 60 por minuto | 1.200 por minuto | Uso normal é intenso, e o custo é baixo |
| Checkout (`/api/checkout/*`, `/api/pedidos`, `/api/frete`, `/api/pagamento`, `/api/carrinho`) | 30 a cada 10 min | 600 a cada 10 min | Barra teste de cartões e consulta de frete em massa |
| Área administrativa (`/admin*`, `/api/admin*`) | 10 a cada 10 min e **sempre 404** | 200 a cada 10 min | Fica fechada até existir login de administrador |
| Painel técnico (`/admin/saude`, só esse endereço) | 30 a cada 10 min | 300 a cada 10 min | Única exceção da área administrativa: abre só com a senha `PAINEL_TECNICO_TOKEN`; sem ela configurada, 404 como o resto. Senha errada é registrada. Ver [`OBSERVABILIDADE.md`](OBSERVABILIDADE.md) |
| Saúde do site (`/api/saude*`) | 60 por minuto | 600 por minuto | Sinal de vida público; detalhes só com `Authorization: Bearer` (por isso sem checagem de origem: o navegador não manda esse cabeçalho sozinho) |
| Relatórios da CSP (`/api/seguranca/csp`) | 30 por minuto | 600 por minuto | Rota que existe e recebe dados do navegador |
| Server Action falsa (cabeçalho `Next-Action`) | 30 por minuto e **sempre 400** | 600 por minuto | A loja não usa Server Actions |
| Outras rotas `/api` | 120 por minuto | 3.000 por minuto | Padrão |

**Para não prejudicar quem usa de verdade:**
- **IP compartilhado:** muita gente no Brasil sai para a internet pelo mesmo IP (CGNAT das operadoras de celular). Por isso os limites por IP são folgados, e os apertados ficam nas ações raras: cadastro e recuperação.
- **Páginas da loja:** não passam pelo limite. Elas são prontas, baratas de servir e ficam atrás da proteção contra DDoS do Render (Cloudflare).
- **Quando o limite estoura:** a resposta é `429`, com a mensagem "Muitas tentativas em pouco tempo. Aguarde um pouco e tente de novo." e o cabeçalho `Retry-After`, que diz em quantos segundos tentar de novo.
- **Pedido bloqueado não conta:** o bloqueio termina sozinho quando a janela passa.

**Limites técnicos:**
- **Memória do servidor:** a contagem fica na memória, o que é correto para uma instância só (o plano atual).
- **Reinício:** um reinício zera as contagens.
- **Mais de uma instância:** se o site passar a rodar em mais de uma, troque por um armazenamento compartilhado (Redis ou similar). A interface `LimitadorJanela` foi feita para isso.
- **Login também por conta:** quando o login existir, a própria rota precisa limitar também **por conta (e-mail)**, além do IP. Sugestão: 5 tentativas a cada 15 min por conta, com o mesmo `LimitadorJanela`. Isso barra quem tenta a senha de uma pessoa a partir de muitos IPs.

## 4. Autenticação

**Como está hoje:** a loja não tem login no servidor. Item por item:

| Item | Como está |
| --- | --- |
| Proteção de rotas privadas | Não existe rota privada no servidor. `/conta`, `/sacola`, `/favoritos` e `/checkout` são páginas iguais para todos, com dados só no navegador da pessoa, e ficam fora do Google (`noindex` e `robots.txt`). A área administrativa está bloqueada por padrão |
| Sessões | Não existem: o site não cria cookie nenhum (testado) |
| Expiração | Não se aplica hoje (sem sessão) |
| Recuperação de senha | Não existe. O endereço futuro já tem o limite mais apertado |
| Controle de tentativas | Pronto no guarda (seção 3). A tela de login não envia nada: 30 tentativas na tela, zero envios ao servidor (testado no navegador) |
| Logout | Não se aplica hoje |
| Permissões | Área administrativa fechada (404) até existir login de administrador de verdade. A trava fica no servidor, não na tela |

**Requisitos para quando o login existir.** O ideal é usar o login da plataforma de e-commerce escolhida (item 7 das pendências) ou uma biblioteca mantida, nunca um sistema feito do zero.
- **Senhas:** guardadas com hash forte (Argon2id ou bcrypt), nunca em texto. Aceitar de 8 a 128 caracteres; as regras já estão em `formularios.ts`.
- **Cookie de sessão:** `HttpOnly`, `Secure`, `SameSite=Lax`, com nome `__Host-`; o identificador é trocado a cada login.
- **Expiração:**
  - por inatividade: cerca de 30 min no checkout, até 7 dias para "continuar conectado";
  - absoluta: no máximo 30 dias.
- **Logout:** apaga a sessão **no servidor**, não só o cookie.
- **Recuperação de senha:**
  - token aleatório de uso único, guardado só como hash, válido por 30 min;
  - a mesma resposta exista ou não a conta;
  - ao trocar a senha, encerra as outras sessões.
- **Tentativas:** por IP (já pronto) e por conta, com espera crescente. Avisar a pessoa por e-mail quando houver muitas tentativas.
- **Administrador:** contas separadas, com verificação em duas etapas. Liberar `/admin` no guarda só depois disso.

### 4.1 Login das lojas — fase de testes (2026-12-18)

Ligado com a **Better Auth** (biblioteca mantida, de código aberto, coleta de uso desligada), no banco
de `DATABASE_URL`. A página `/conta` usa o login quando o teste está ligado (banco + lista
`CONTA_TESTE_EMAILS`); sem a lista, mostra a tela de demonstração, que não envia nada. `/conta/teste`
redireciona para `/conta`.
Código: `src/lib/conta/` e `src/app/api/auth/[...all]/route.ts`.

| Requisito | Como ficou |
| --- | --- |
| Quem entra | Só e-mails da variável `CONTA_TESTE_EMAILS` do Render, conferidos na rota e de novo na hora de gravar. Sem a lista, cadastro e login ficam fechados |
| Senhas | Hash **scrypt** com sal (o padrão da biblioteca; alternativa ao Argon2id/bcrypt também recomendada pela OWASP). De 10 a 128 caracteres. Conferido no banco: nada em texto |
| Cookie de sessão | `dtlog.session_token`, `HttpOnly`, `SameSite=Lax` e, em HTTPS, `Secure` com prefixo `__Secure-` (não `__Host-`, que a biblioteca não usa). Sessão nova a cada login |
| Expiração | 7 dias, renovada uma vez por dia de uso. **Pendente:** limite absoluto de 30 dias |
| Logout | Apaga a sessão no banco (testado) |
| Tentativas | Por IP no guarda (login 20/15 min, cadastro 5/h, demais 60/10 min) e **por conta**: 5 a cada 15 min, mesmo vindo de IPs diferentes (testado) |
| Origem | Guarda do site + conferência da própria biblioteca: pedido de outro site recebe 403 (testado) |
| Superfície | Só 4 caminhos respondem (`sign-up/email`, `sign-in/email`, `sign-out`, `get-session`); os outros dão 404 (testado) |
| Recuperação de senha e confirmação de e-mail | **Ainda não existem**: dependem do serviço de e-mail (item AR) |
| Registros | Nenhum e-mail, senha ou token nos logs (testado) |
| Segredo da sessão | `BETTER_AUTH_SECRET` se existir; senão, derivado do `DATABASE_URL` (HKDF), para o teste não exigir mais uma variável |

As tabelas (`usuarios`, `sessoes`, `contas_de_acesso`, `verificacoes`) são criadas quando o servidor
sobe (`src/lib/conta/tabelas.ts`): só cria o que falta, nunca apaga, e recusa mudança insegura.

### 4.2 Administrador, CNPJ, preço com login e pedidos de teste (2026-12-18)

| Requisito | Como ficou |
| --- | --- |
| Administrador | E-mails da variável `CONTA_ADMIN_EMAILS` do Render (nunca no código). Entram mesmo fora de `CONTA_TESTE_EMAILS`, compram sem CNPJ, veem os pedidos de todas as lojas e mudam a situação deles. A conferência é feita no servidor a cada pedido (`ehAdmin`, `src/lib/conta/acesso-teste.ts`) |
| CNPJ | Obrigatório no cadastro de quem não é administrador. Conferido no servidor (dígitos verificadores, numérico e alfanumérico, `src/lib/conta/cnpj.ts`) e gravado só com números e letras |
| Preço | Vem da Tray **no servidor** (`src/lib/tray/precos.ts`, guardado por 10 min; se a Tray falhar, usa a última tabela boa por até 1 h, depois recusa). Só sai para a loja com login (`GET /api/conta/loja`); o visitante recebe `{logado:false}` e a Tray nem é chamada |
| Pedido | `POST /api/pedidos` (só JSON, até 32 KB, sem login: 401). O navegador manda só peça, quantidade, contato e endereço: **nenhum preço**; campo a mais é recusado. O servidor refaz o preço, confere disponibilidade e o mínimo |
| Mínimo de 20 peças | Primeira compra da loja (soma das unidades), conferido no servidor dentro da mesma transação, com trava por loja (`pg_advisory_xact_lock`) para dois pedidos ao mesmo tempo não escaparem. Vale também para o administrador. Pedido cancelado ou recusado não conta como compra |
| Situação do pedido | `POST /api/pedidos/status`: só administrador (os outros: 403). Só as mudanças previstas em `src/lib/pedidos/regras.ts`; cada mudança fica registrada em `eventos_do_pedido`. Nada é apagado |
| Pagamento | Nenhuma cobrança no site. O pedido fica "aguardando pagamento" e a DT Log envia o boleto |
| Limites | `/api/pedidos` e `/api/pedidos/status`: 30 a cada 10 min por IP; `/api/conta/loja`: 30 por minuto. POST só da mesma origem |
| Cache | Respostas com preço ou pedido: `private, no-store`, `Vary: Cookie` |
| Registros | `pedido_criado`, `pedido_recusado` e `pedido_falhou` só com número do pedido, código e contagem; sem e-mail, CNPJ, telefone ou endereço |

As tabelas `pedidos`, `itens_do_pedido` e `eventos_do_pedido` são criadas quando o servidor sobe
(`src/lib/pedidos/banco.ts`), só com `create table if not exists`. Testado de ponta a ponta num
Postgres descartável: administrador sem CNPJ, trava com 5 peças (sacola, checkout e 422 na API),
pedido de 20 peças criado, cancelado pelo administrador, loja sem CNPJ recusada e loja comum
recebendo 403 ao tentar mudar a situação.

## 5. Autorização

**Hoje:** o servidor guarda só as contas de teste e os pedidos de teste (seção 4.2). A loja vê só os próprios pedidos (busca sempre pelo `usuario_id` da sessão); só o administrador vê todos e muda a situação. Antes disso, não havia dados de clientes no servidor. As tentativas típicas de acessar dados de outra pessoa (`/api/conta/1`, `/api/pedidos/1001`, `/api/usuarios/2`, a mesma página com o cookie ou o token de outra pessoa) não devolvem nada (testado).

**Regra para tudo que vier.** Toda rota que devolve ou altera dado de cliente confere **no servidor** se o dado é da pessoa da sessão:
- busca sempre "pedido X **do cliente da sessão**", nunca só "pedido X";
- o número que vem no endereço nunca basta;
- a tela esconder um botão não é proteção.

**Requisitos ligados a isso:**
- **Preço e estoque:** recalculados no servidor no checkout (V9).
- **Teste obrigatório antes de publicar:** duas contas de teste, A e B, e a conta A tentando ler e alterar pedidos, endereços e dados da B por todas as rotas (IDOR). O roteiro `scripts/seguranca/teste-demonstracao.sh` já tem a seção 10 para isso.

## 6. Proteção das APIs

| Item | O que foi feito |
| --- | --- |
| Validação de entradas | `src/lib/seguranca/entrada.ts` cuida da leitura: tipo de conteúdo esperado (senão 415); tamanho máximo conferido também durante a leitura, porque o `Content-Length` pode mentir ou faltar (senão 413); texto UTF-8 válido e JSON bem formado (senão 400). O conteúdo de cada campo segue as regras comuns de `src/lib/formularios.ts` |
| Sanitização | Campos de texto perdem caracteres de controle e espaços nas pontas. A proteção contra injeção de código na página é o escape do React, ao mostrar o dado, mais o escape do JSON-LD (V4). Nada que vem de fora vira HTML |
| Campos permitidos | `camposPermitidos` recusa qualquer campo fora da lista. Ninguém consegue mandar `"preco": 0` ou `"admin": true` junto com o formulário (testado, inclusive `__proto__`) |
| Controle de permissões | Área administrativa fechada no guarda. Cada rota futura confere permissão na própria rota (seção 5) |
| Injeções | Não há banco de dados nem comando de sistema montado com dado do visitante. Os IDs do Google e do Meta só entram no código se tiverem o formato exato. Quando houver banco, use sempre consultas parametrizadas |
| CORS | Nenhuma resposta libera leitura por outro site (sem `Access-Control-Allow-Origin`, testado) |
| CSRF | Pedidos que alteram dados (POST, PUT, PATCH, DELETE) em `/api` só passam vindos do próprio site: conferência de `Origin` e `Sec-Fetch-Site`, senão 403. Testado com outro site, `Origin: null` e `cross-site`. Quando houver cookie de sessão, `SameSite=Lax` soma mais uma camada |
| Exposição de informações | Erros com mensagem curta e sem detalhe interno; sem `X-Powered-By`; sem mapas de código-fonte; respostas da API com `Cache-Control: no-store` |

### 6.1 Cabeçalhos de segurança (todas as páginas)

| Cabeçalho | Valor | Para quê |
| --- | --- | --- |
| `Content-Security-Policy` | `default-src 'self'`; scripts, imagens e conexões só do próprio site (mais Google e Meta, se configurados); `frame-ancestors 'none'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `report-uri /api/seguranca/csp` | Script injetado de outro domínio não roda (testado), e cada bloqueio é relatado e registrado |
| `Strict-Transport-Security` | `max-age=31536000` | O navegador passa a usar só HTTPS. Sem `includeSubDomains`/`preload` até o domínio próprio estar decidido |
| `X-Frame-Options` | `DENY` | O site não pode ser embutido em outro (clickjacking, testado) |
| `X-Content-Type-Options` | `nosniff` | O navegador não "adivinha" o tipo de arquivo |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Outro site não recebe o endereço completo da página de onde a pessoa veio |
| `Permissions-Policy` | câmera, microfone, localização, pagamento, USB e browsing-topics desligados | Nada no site usa isso |
| `Cross-Origin-Opener-Policy` | `same-origin` | Isola a janela do site de janelas abertas por outros sites |

**Google Analytics e Meta Pixel:** os domínios deles só entram na política quando `NEXT_PUBLIC_GA4_ID` e `NEXT_PUBLIC_META_PIXEL_ID` estão configurados. A política é montada na compilação, então mudar essas variáveis no Render pede um novo deploy (o Render oferece "salvar e fazer deploy"). Foi testado com IDs fictícios e os pedidos a Google e Meta respondidos localmente, sem contato real: nada bloqueado.

## 7. Formulários

- **Mesmas regras no navegador e no servidor.** Nome, e-mail, senha, telefone, CPF, CEP, endereço e estado (`src/lib/formularios.ts`). A tela usa essas regras para orientar quem preenche; a rota do servidor, quando existir, chama as mesmas regras de novo.
- **Tamanho máximo em todos os campos.** Nome 120, e-mail 254, senha 128, busca 80 caracteres, e assim por diante. A tela não aceita mais que isso e a regra recusa no servidor.
- **Mensagens claras:**
  - "Informe um e-mail válido."
  - "A senha precisa ter pelo menos 8 caracteres."
  - "Use no máximo 120 caracteres."
  - "Estado inválido." (estado manipulado fora da lista)
- **Envios abusivos.** Os limites da seção 3 valem para formulários, login, cadastro e checkout. Hoje as telas não enviam nada, então não existe envio a abusar; o guarda age assim que as rotas existirem.
- **E-mail gigante não trava a validação.** O tamanho é conferido antes da expressão regular (testado com 100 mil caracteres).

## 8. Monitoramento

**Onde ver.** Cada evento de segurança vira uma linha JSON na saída do servidor. No Render: serviço → **Logs**, e filtre por `"evento":"seguranca"`.

| Evento (`tipo`) | Quando |
| --- | --- |
| `limite_excedido` | Primeiro bloqueio de uma sequência (não repete a cada pedido, para não encher o log) |
| `admin_bloqueado` | Tentativa de abrir a área administrativa |
| `origem_recusada` | Pedido de outro site barrado (CSRF) |
| `entrada_invalida` | Tipo, tamanho ou formato errado numa rota |
| `csp_violacao` | O navegador bloqueou algo pela CSP (mesmo bloqueio repetido: no máximo 1 linha a cada 10 min) |

Exemplo:

```json
{"evento":"seguranca","tipo":"limite_excedido","em":"2026-12-15T12:41:07.144Z","caminho":"/api/conta/entrar","cliente":"bb7a78d2fa0e5398","fonteIp":"x-forwarded-for","metodo":"POST","politica":"login","alcance":"cliente","limite":20,"janelaSegundos":900}
```

**O que nunca entra no registro (testado):**
- senha, token, cookie, cabeçalho de autorização;
- CPF, cartão, e-mail;
- o texto depois de `?` no endereço;
- o IP em claro. `cliente` é um resumo (HMAC) do IP que só serve para ver se vários eventos vieram do mesmo lugar.

**O segredo desse resumo:**
- vem de `SEGURANCA_SAL`, se configurada (mínimo de 16 caracteres);
- sem ela, é sorteado a cada início do servidor.

Mesmo assim, o resumo é dado pseudonimizado, e o tempo de guarda segue o do log do Render.

## 9. Testes de validação

| Conjunto | Resultado |
| --- | --- |
| Testes automáticos de segurança (`src/lib/seguranca/*.test.ts`, `src/lib/formularios.test.ts`) | 44 aprovados |
| Suíte completa do projeto | 133 aprovados |
| Ataques no ambiente de demonstração (`scripts/seguranca/teste-demonstracao.sh`) | 87 aprovados, 0 reprovados |
| Navegador Chromium (`scripts/seguranca/verificar-navegador.cjs`) | 11 aprovados, mais 2 com Google e Meta simulados |
| `npm audit` | 0 vulnerabilidades |

**O que os testes de ataque cobriram:**
- **Login repetido:** 20 tentativas passam; a 21ª do mesmo IP recebe `429` com `Retry-After`; outro IP segue normal.
- **Limites de cada rota:** cadastro, recuperação, formulários, checkout, busca e admin bloquearam exatamente no limite.
- **IP trocado a cada pedido:** o teto geral segurou.
- **Acesso não autorizado:** `/admin`, `/api/admin` e variações bloqueados.
- **CSRF e CORS:** pedidos vindos de outro site recusados; nenhuma resposta liberada para leitura por outro site.
- **Requisições inválidas:** 415, 413 (inclusive envio em partes), 400 e 405; nenhuma resposta com detalhe interno.
- **Manipulação de parâmetros:** busca com `<script>`, busca com 10 mil caracteres, filtros inválidos, preço na URL do checkout, produto inventado (agora sem gravar nada em disco), arquivos internos e otimizador de imagens.
- **Dados de outro usuário:** nenhuma rota devolve dados, e `/conta` é igual com o cookie de outra pessoa.
- **Registro:** todos os tipos de evento gravados, sem senha, e-mail, IP ou token no log.

**Para rodar de novo:**

```bash
npm run build
```

```bash
npx next start -p 3311 > servidor.log 2>&1 &
```

```bash
bash scripts/seguranca/teste-demonstracao.sh http://127.0.0.1:3311 servidor.log
```

O roteiro recusa qualquer endereço que não seja local. Não rode testes de rajada contra o site no ar.

## 10. Configuração

| Variável (Render → Environment) | Obrigatória? | Para quê |
| --- | --- | --- |
| `SEGURANCA_CABECALHO_IP` | Não | Nomes dos cabeçalhos que trazem o IP real, em ordem (padrão: `cf-connecting-ip, true-client-ip, x-forwarded-for, x-real-ip`). Veja a seção 11 |
| `SEGURANCA_SAL` | Não | Segredo do resumo do IP nos logs (16+ caracteres aleatórios). Sem ela, um segredo novo a cada início |
| `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_META_PIXEL_ID`, `NEXT_PUBLIC_CONSENTIMENTO_LOG_URL`, `NEXT_PUBLIC_SITE_URL` | Já existiam | Também ajustam a CSP (domínios liberados e HTTPS) |

**Arquivos:**
- `src/proxy.ts` — o guarda;
- `src/lib/seguranca/` — limites, IP, origem, entrada, registro, cabeçalhos, relatórios da CSP;
- `src/lib/formularios.ts` — regras dos formulários;
- `src/app/api/seguranca/csp/route.ts` — recebe os relatórios da CSP;
- `next.config.ts` — aplica os cabeçalhos.

## 11. Pendências e decisões

1. **Confirmar o cabeçalho do IP no Render** (item U do documento de pendências). Para gerar um evento, abra `/admin` do site no navegador (aparece "Não encontrado"). Depois, em Render → Logs, procure `"evento":"seguranca"` e veja o campo `fonteIp`:
   - `cf-connecting-ip` ou `true-client-ip`: está certo;
   - `x-forwarded-for`: os limites por IP podem ser contornados por quem forja esse cabeçalho, e só o teto geral segura. Nesse caso, o Render precisa informar o cabeçalho certo, para ajustar `SEGURANCA_CABECALHO_IP`.
2. **Plataforma de login e checkout** (item 7 da lista de pendências). Os requisitos das seções 4 e 5 valem para qualquer escolha.
3. **Domínio próprio.** Quando entrar, decidir se o HSTS passa a cobrir os subdomínios (`includeSubDomains`) e se entra na lista de pré-carregamento dos navegadores. Isso só pode ser feito com todos os subdomínios já em HTTPS.
4. **Gateway de pagamento.** Rever `payment=()` e `Cross-Origin-Opener-Policy` se o gateway usar a Payment Request API ou janelas próprias. Incluir os domínios dele na CSP.
5. **Produtos em tempo real** (vindos da plataforma sem novo build). Reativar `dynamicParams` na página de produto **junto com** uma checagem no guarda, para a página só ser montada se o produto existir. Sem essa checagem, o risco V1 volta.
6. **Mais de uma instância.** Trocar a contagem em memória por um armazenamento compartilhado (seção 3).
