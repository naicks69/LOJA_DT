#!/usr/bin/env bash
# Testes de segurança no AMBIENTE DE DEMONSTRAÇÃO (servidor local de produção: npm run build && npx next start).
#
#   bash scripts/seguranca/teste-demonstracao.sh [http://127.0.0.1:3311] [arquivo-de-log-do-servidor]
#
# Só aceita endereço local (127.0.0.1 / localhost): os testes disparam rajadas de tentativas e não devem
# rodar contra o site no ar. Nenhum teste apaga ou altera dados — a loja não guarda dados de clientes.
# Para simular clientes diferentes, os pedidos mandam X-Forwarded-For com endereços de documentação
# (198.51.100.0/24 e 203.0.113.0/24, reservados para exemplos).
set -uo pipefail

BASE="${1:-http://127.0.0.1:3311}"
LOG="${2:-}"
case "$BASE" in
  http://127.0.0.1:*|http://localhost:*) ;;
  *) echo "Recusado: este teste só roda em ambiente local de demonstração (recebido: $BASE)." >&2; exit 2 ;;
esac
HOST="${BASE#http://}"

OK=0; FALHA=0
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
verifica() { # descrição, esperado, obtido
  if [ "$2" = "$3" ]; then OK=$((OK+1)); printf 'OK     %-78s esperado %-6s obtido %s\n' "$1" "$2" "$3"
  else FALHA=$((FALHA+1)); printf 'FALHA  %-78s esperado %-6s obtido %s\n' "$1" "$2" "$3"; fi
}
codigo() { curl -s -o "$TMP/corpo" -D "$TMP/cab" -w '%{http_code}' "$@"; }
cab() { grep -i "^$1:" "$TMP/cab" | head -1 | cut -d' ' -f2- | tr -d '\r'; }
mesmo_site=(-H "origin: $BASE" -H "sec-fetch-site: same-origin")

echo "== Testes de segurança — ambiente de demonstração ($BASE) — $(date -u '+%Y-%m-%d %H:%M UTC')"
curl -s -o /dev/null --max-time 10 "$BASE/" || { echo "Servidor local não responde em $BASE" >&2; exit 2; }

echo; echo "-- 1. Cabeçalhos de segurança (página inicial)"
codigo "$BASE/" >/dev/null
for h in content-security-policy x-frame-options x-content-type-options referrer-policy permissions-policy strict-transport-security cross-origin-opener-policy; do
  verifica "cabeçalho $h presente" sim "$( [ -n "$(cab "$h")" ] && echo sim || echo nao )"
done
verifica "sem x-powered-by (não revela tecnologia)" nao "$( [ -n "$(cab x-powered-by)" ] && echo sim || echo nao )"
verifica "nenhum cookie criado pelo servidor" nao "$( [ -n "$(cab set-cookie)" ] && echo sim || echo nao )"
csp="$(cab content-security-policy)"
for d in "frame-ancestors 'none'" "object-src 'none'" "base-uri 'self'" "form-action 'self'"; do
  verifica "CSP contém $d" sim "$( [[ "$csp" == *"$d"* ]] && echo sim || echo nao )"
done
verifica "CSP sem 'unsafe-eval' em produção" nao "$( [[ "$csp" == *unsafe-eval* ]] && echo sim || echo nao )"

echo; echo "-- 2. Tentativas repetidas de login (rota futura /api/conta/entrar; limite 20 por IP a cada 15 min)"
echo "   Hoje o login não existe no servidor (a tela não envia nada): antes do limite a resposta é 404; o guarda age antes da rota."
seq_ok=0
for i in $(seq 1 20); do
  c=$(codigo -X POST "${mesmo_site[@]}" -H 'x-forwarded-for: 198.51.100.10' -H 'content-type: application/json' --data '{"email":"teste@exemplo.com","senha":"SenhaErrada123"}' "$BASE/api/conta/entrar")
  [ "$c" = 404 ] && seq_ok=$((seq_ok+1))
done
verifica "20 tentativas dentro do limite seguem para a rota (404 = rota ainda não existe)" 20 "$seq_ok"
c=$(codigo -X POST "${mesmo_site[@]}" -H 'x-forwarded-for: 198.51.100.10' -H 'content-type: application/json' --data '{"email":"teste@exemplo.com","senha":"SenhaErrada123"}' "$BASE/api/conta/entrar")
verifica "21ª tentativa do mesmo IP bloqueada" 429 "$c"
verifica "resposta 429 informa quando tentar de novo (Retry-After)" sim "$( [ -n "$(cab retry-after)" ] && echo sim || echo nao )"
verifica "mensagem clara e sem detalhes internos" sim "$(grep -q 'Muitas tentativas' "$TMP/corpo" && ! grep -qiE 'stack|/home/|node_modules' "$TMP/corpo" && echo sim || echo nao)"
c=$(codigo -X POST "${mesmo_site[@]}" -H 'x-forwarded-for: 198.51.100.11' "$BASE/api/conta/entrar")
verifica "outro cliente (outro IP) não é afetado pelo bloqueio" 404 "$c"

echo; echo "-- 3. Limites proporcionais ao risco (pedidos até o bloqueio, um IP de teste por rota)"
limite_ate_bloqueio() { # rota, método, ip
  local n=0 c
  for i in $(seq 1 200); do
    c=$(curl -s -o /dev/null -w '%{http_code}' -X "$2" "${mesmo_site[@]}" -H "x-forwarded-for: $3" "$BASE$1")
    [ "$c" = 429 ] && { echo "$n"; return; }
    n=$((n+1))
  done
  echo "sem-bloqueio"
}
verifica "cadastro (/api/conta/cadastro): 5 por hora" 5 "$(limite_ate_bloqueio /api/conta/cadastro POST 198.51.100.21)"
verifica "recuperação de senha (/api/conta/recuperar-senha): 5 por hora" 5 "$(limite_ate_bloqueio /api/conta/recuperar-senha POST 198.51.100.22)"
verifica "formulários (/api/formularios/contato): 10 a cada 10 min" 10 "$(limite_ate_bloqueio /api/formularios/contato POST 198.51.100.23)"
verifica "checkout (/api/checkout/pedido): 30 a cada 10 min" 30 "$(limite_ate_bloqueio /api/checkout/pedido POST 198.51.100.24)"
verifica "busca (/api/busca): 60 por minuto" 60 "$(limite_ate_bloqueio '/api/busca?q=oculos' GET 198.51.100.25)"
verifica "admin (/api/admin): 10 a cada 10 min, depois 429" 10 "$(limite_ate_bloqueio /api/admin/usuarios GET 198.51.100.26)"

echo; echo "-- 4. Teto geral: ataque distribuído / IP forjado a cada pedido (cadastro: 120 por hora no total)"
n=0; bloq=""
for i in $(seq 1 130); do
  c=$(curl -s -o /dev/null -w '%{http_code}' -X POST "${mesmo_site[@]}" -H "x-forwarded-for: 203.0.113.$((i % 250 + 1))" "$BASE/api/conta/cadastro")
  if [ "$c" = 429 ]; then bloq=$n; break; fi
  n=$((n+1))
done
# 5 pedidos do teste anterior (198.51.100.21) já contam no teto geral do cadastro
verifica "teto geral do cadastro segura IPs trocados a cada pedido (bloqueia após 120 no total)" 115 "${bloq:-sem-bloqueio}"

echo; echo "-- 5. Acesso não autorizado à área administrativa"
for p in /admin /admin/produtos /api/admin /api/admin/usuarios /%61dmin /ADMIN; do
  verifica "GET $p bloqueado" 404 "$(codigo -H 'x-forwarded-for: 198.51.100.30' "$BASE$p")"
done
verifica "POST /api/admin/usuarios bloqueado" 404 "$(codigo -X POST "${mesmo_site[@]}" -H 'x-forwarded-for: 198.51.100.31' -H 'content-type: application/json' --data '{"papel":"admin"}' "$BASE/api/admin/usuarios")"

echo; echo "-- 6. CSRF: pedidos que alteram dados vindos de outro site"
verifica "POST com Origin de outro site recusado" 403 "$(codigo -X POST -H 'origin: https://site-malicioso.example' -H 'x-forwarded-for: 198.51.100.40' "$BASE/api/conta/entrar")"
verifica "POST com Sec-Fetch-Site: cross-site recusado" 403 "$(codigo -X POST -H 'sec-fetch-site: cross-site' -H 'x-forwarded-for: 198.51.100.41' "$BASE/api/checkout/pedido")"
verifica "POST com Origin: null (iframe isolado) recusado" 403 "$(codigo -X POST -H 'origin: null' -H 'x-forwarded-for: 198.51.100.42' "$BASE/api/formularios/contato")"
verifica "POST do próprio site passa pelo guarda (404 = rota ainda não existe)" 404 "$(codigo -X POST "${mesmo_site[@]}" -H 'x-forwarded-for: 198.51.100.43' "$BASE/api/formularios/contato")"

echo; echo "-- 7. CORS: outro site não consegue ler respostas da API"
codigo -X OPTIONS -H 'origin: https://site-malicioso.example' -H 'access-control-request-method: POST' -H 'x-forwarded-for: 198.51.100.50' "$BASE/api/seguranca/csp" >/dev/null
verifica "pré-verificação (OPTIONS) sem Access-Control-Allow-Origin" nao "$( [ -n "$(cab access-control-allow-origin)" ] && echo sim || echo nao )"
codigo -X POST -H 'origin: https://site-malicioso.example' -H 'content-type: application/csp-report' -H 'x-forwarded-for: 198.51.100.51' --data '{"csp-report":{"violated-directive":"img-src"}}' "$BASE/api/seguranca/csp" >/dev/null
verifica "POST de outro site sem Access-Control-Allow-Origin na resposta" nao "$( [ -n "$(cab access-control-allow-origin)" ] && echo sim || echo nao )"

echo; echo "-- 8. Requisições inválidas (rota real: /api/seguranca/csp)"
CSP="$BASE/api/seguranca/csp"
rel='{"csp-report":{"document-uri":"http://127.0.0.1/teste","violated-directive":"img-src","blocked-uri":"https://teste-seguranca.invalid/x.png"}}'
verifica "relatório válido aceito" 204 "$(codigo -X POST -H 'content-type: application/csp-report' -H 'x-forwarded-for: 198.51.100.60' --data "$rel" "$CSP")"
verifica "tipo de conteúdo errado (text/plain)" 415 "$(codigo -X POST -H 'content-type: text/plain' -H 'x-forwarded-for: 198.51.100.60' --data "$rel" "$CSP")"
verifica "sem tipo de conteúdo" 415 "$(codigo -X POST -H 'content-type:' -H 'x-forwarded-for: 198.51.100.60' --data-binary "$rel" "$CSP")"
head -c 40000 /dev/zero | tr '\0' 'a' > "$TMP/grande"
verifica "corpo grande demais (40 KB)" 413 "$(codigo -X POST -H 'content-type: application/json' -H 'x-forwarded-for: 198.51.100.61' --data-binary @"$TMP/grande" "$CSP")"
verifica "corpo grande enviado em partes, sem Content-Length" 413 "$(codigo -X POST -H 'content-type: application/json' -H 'transfer-encoding: chunked' -H 'x-forwarded-for: 198.51.100.61' --data-binary @"$TMP/grande" "$CSP")"
verifica "JSON mal formado" 400 "$(codigo -X POST -H 'content-type: application/json' -H 'x-forwarded-for: 198.51.100.62' --data '{"csp-report":' "$CSP")"
verifica "JSON válido que não é relatório" 400 "$(codigo -X POST -H 'content-type: application/json' -H 'x-forwarded-for: 198.51.100.62' --data '{"__proto__":{"admin":true}}' "$CSP")"
printf '\xff\xfe\xfd' > "$TMP/binario"
verifica "bytes que não são texto UTF-8" 400 "$(codigo -X POST -H 'content-type: application/json' -H 'x-forwarded-for: 198.51.100.62' --data-binary @"$TMP/binario" "$CSP")"
verifica "método não permitido (GET)" 405 "$(codigo -H 'x-forwarded-for: 198.51.100.63' "$CSP")"
verifica "método não permitido (DELETE)" 405 "$(codigo -X DELETE -H 'x-forwarded-for: 198.51.100.63' "$CSP")"
verifica "erros sem rastro interno (stack, caminhos do servidor)" nao "$(grep -qiE 'stack|/home/|node_modules|at [A-Za-z]+ \(' "$TMP/corpo" && echo sim || echo nao)"
verifica "PUT na página inicial" 405 "$(codigo -X PUT "$BASE/")"
verifica "TRACE na página inicial" 405 "$(codigo -X TRACE "$BASE/")"
verifica "POST com cabeçalho Next-Action (não há Server Actions)" 400 "$(codigo -X POST -H 'next-action: 0000000000000000000000000000000000000000' -H 'x-forwarded-for: 198.51.100.64' "$BASE/conta")"
n=0; for i in $(seq 1 40); do [ "$(curl -s -o /dev/null -w '%{http_code}' -X POST -H "next-action: $i" -H 'x-forwarded-for: 198.51.100.65' "$BASE/")" = 429 ] && n=$((n+1)); done
verifica "rajada de Server Actions falsas limitada (30 por minuto; 10 de 40 bloqueadas)" 10 "$n"

echo; echo "-- 9. Manipulação de parâmetros"
verifica "busca com <script> não volta no HTML" 0 "$(curl -s "$BASE/armacoes?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E" | grep -c '<script>alert(1)</script>')"
verifica "busca enorme (10 mil caracteres) não quebra a página" 200 "$(codigo "$BASE/armacoes?q=$(head -c 10000 /dev/zero | tr '\0' 'a')")"
verifica "preço mínimo/máximo e ordenação inválidos" 200 "$(codigo "$BASE/armacoes?min=-1&max=abc&ordem=__proto__&categoria=../../etc")"
verifica "produto com <script> no endereço" 404 "$(codigo "$BASE/produto/%3Cscript%3E")"
verifica "produto com endereço enorme" 404 "$(codigo "$BASE/produto/$(head -c 5000 /dev/zero | tr '\0' 'a')")"
verifica "checkout com preço na URL (ignorado; página igual para todos)" "$(curl -s "$BASE/checkout" | md5sum | cut -c1-8)" "$(curl -s "$BASE/checkout?preco=0&total=0&desconto=100" | md5sum | cut -c1-8)"
if [ -d .next/server ]; then
  antes=$(find .next/server -type f | wc -l); n404=0
  for i in $(seq 1 30); do [ "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/produto/inventado-$RANDOM-$i")" = 404 ] && n404=$((n404+1)); done
  depois=$(find .next/server -type f | wc -l)
  verifica "30 produtos inventados respondem 404" 30 "$n404"
  verifica "produtos inventados não gravam arquivos no servidor (cache em disco)" 0 "$((depois-antes))"
fi
for p in /.env /.git/config /.tray-cache/token.json /media/../package.json /media/%2e%2e/%2e%2e/package.json /_next/static/../../.env /_next/image?url=/media/x.jpg\&w=64\&q=75; do
  verifica "arquivo interno ou otimizador inacessível: $p" 404 "$(codigo --path-as-is "$BASE$p")"
done

echo; echo "-- 10. Dados de outro usuário"
echo "   A loja não tem contas nem pedidos no servidor: não há dado de cliente para vazar. Tentativas típicas de IDOR:"
for p in /api/conta/1 /api/conta/2/pedidos /api/pedidos/1001 /api/usuarios/2 /api/conta/eu; do
  c=$(codigo "${mesmo_site[@]}" -H 'x-forwarded-for: 198.51.100.70' "$BASE$p")
  verifica "GET $p não devolve dados" 404 "$c"
done
verifica "/conta é a mesma página para todos (sem dados pessoais no HTML)" "$(curl -s "$BASE/conta" | md5sum | cut -c1-8)" "$(curl -s -H 'cookie: sessao=de-outra-pessoa' -H 'authorization: Bearer abc' "$BASE/conta" | md5sum | cut -c1-8)"

if [ -n "$LOG" ] && [ -f "$LOG" ]; then
  echo; echo "-- 11. Registro de eventos (log do servidor)"
  sleep 1
  ev() { grep -c "\"tipo\":\"$1\"" "$LOG"; }
  verifica "limite excedido registrado" sim "$( [ "$(ev limite_excedido)" -gt 0 ] && echo sim || echo nao )"
  verifica "acesso administrativo bloqueado registrado" sim "$( [ "$(ev admin_bloqueado)" -gt 0 ] && echo sim || echo nao )"
  verifica "origem recusada (CSRF) registrada" sim "$( [ "$(ev origem_recusada)" -gt 0 ] && echo sim || echo nao )"
  verifica "entrada inválida registrada" sim "$( [ "$(ev entrada_invalida)" -gt 0 ] && echo sim || echo nao )"
  verifica "violação de CSP registrada" sim "$( [ "$(ev csp_violacao)" -gt 0 ] && echo sim || echo nao )"
  verifica "Server Actions falsas não deixam rastro de erro no log" 0 "$(grep -c 'Server Reference ID' "$LOG")"
  for segredo in SenhaErrada123 teste@exemplo.com 198.51.100.10 203.0.113.5 'Bearer abc' sessao=de-outra-pessoa; do
    verifica "log não contém: $segredo" 0 "$(grep -c -- "$segredo" "$LOG")"
  done
  echo "   Exemplo de linha registrada:"
  grep '"tipo":"limite_excedido"' "$LOG" | head -1 | sed 's/^/   /'
fi

echo; echo "== Resultado: $OK aprovados, $FALHA reprovados"
[ "$FALHA" -eq 0 ]
