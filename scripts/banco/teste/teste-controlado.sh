#!/usr/bin/env bash
# Teste controlado de backup e restauração do kit scripts/banco.
#
# Sobe DOIS servidores PostgreSQL descartáveis nesta máquina (só 127.0.0.1), um fazendo o
# papel de "produção" e outro de "ambiente de restauração", com dados SINTÉTICOS. Nenhum
# banco real é acessado. No fim, tudo é desligado e apagado (TESTE_MANTER=1 para manter).
#
#   npm run banco:teste-controlado                 (precisa do PostgreSQL servidor + age)
#   npm run banco:teste-controlado | tee evidencia.txt
#
# Saída 0 = todas as conferências passaram.
set -uo pipefail

RAIZ=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)
TESTE="$RAIZ/scripts/banco/teste"
PGBIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}
[ -x "$PGBIN/initdb" ] || { echo "PostgreSQL (servidor) não encontrado. Defina PG_BIN."; exit 2; }
command -v age >/dev/null && command -v age-keygen >/dev/null || { echo "age não encontrado."; exit 2; }

P_ORIGEM=${TESTE_PORTA_ORIGEM:-55432}
P_DESTINO=${TESTE_PORTA_DESTINO:-55433}
P_ALERTA=${TESTE_PORTA_ALERTAS:-55499}
# Fica em /tmp (e não numa pasta privada) porque o usuário postgres precisa entrar nela.
T=$(mktemp -d "${TESTE_DIR:-/tmp}/dt-teste-banco-XXXXXX")
chmod 755 "$T"
NODE="node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON"

# Senhas descartáveis, só deste teste; nunca aparecem na tela.
senha() { openssl rand -hex 16; }
S_SUPER=$(senha); S_DONO=$(senha); S_APP=$(senha); S_BACKUP=$(senha); S_REST=$(senha)

comoPg() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }

OK=0; FALHA=0
confere() {
  local desc="$1"; shift
  if "$@" >/dev/null 2>&1; then echo "  OK     $desc"; OK=$((OK + 1)); else echo "  FALHA  $desc"; FALHA=$((FALHA + 1)); fi
}
titulo() { echo; echo "== $* =="; }
falha_ao() { ! "$@"; }
iguais() { [ -n "$1" ] && [ "$1" = "$2" ]; }
diferentes() { [ -n "$1" ] && [ -n "$2" ] && [ "$1" != "$2" ]; }
tem_operacoes() { local arq="$1" o; shift; for o in "$@"; do grep -q "\"operacao\":\"$o\"" "$arq" || return 1; done; }

RECEPTOR_PID=""
limpar() {
  for d in origem destino; do [ -f "$T/$d/postmaster.pid" ] && comoPg "$PGBIN/pg_ctl" -D "$T/$d" -m fast stop >/dev/null 2>&1; done
  [ -n "$RECEPTOR_PID" ] && kill "$RECEPTOR_PID" 2>/dev/null
  if [ "${TESTE_MANTER:-0}" = 1 ]; then echo "Arquivos mantidos em $T"; else rm -rf "$T"; fi
}
trap limpar EXIT

url() { echo "postgresql://$1:$2@127.0.0.1:$3/$4"; }
SUPER_O=$(url postgres "$S_SUPER" "$P_ORIGEM" postgres)
SUPER_D=$(url postgres "$S_SUPER" "$P_DESTINO" postgres)
DONO=$(url dt_dono "$S_DONO" "$P_ORIGEM" loja_teste)
APP=$(url dt_app "$S_APP" "$P_ORIGEM" loja_teste)
BACKUP=$(url dt_backup "$S_BACKUP" "$P_ORIGEM" loja_teste)
rest() { url dt_restaurador "$S_REST" "$P_DESTINO" "$1"; }

q() { "$PGBIN/psql" -X -q -At -v ON_ERROR_STOP=1 "$@"; }

# Impressão digital independente do kit: linhas + md5 do conteúdo de cada tabela + sequências.
digital() {
  local u="$1" t
  for t in $(q "$u" -c "SELECT format('%I.%I', schemaname, tablename) FROM pg_tables WHERE schemaname = 'public' ORDER BY 1"); do
    q "$u" -c "SELECT '$t=' || count(*) || ':' || md5(coalesce(string_agg(md5(x::text), '' ORDER BY md5(x::text)), '')) FROM $t x"
  done
  q "$u" -c "SELECT sequencename || '=' || coalesce(last_value::text, '-') FROM pg_sequences WHERE schemaname = 'public' ORDER BY 1"
}
# Estrutura em texto (sem dono, sem permissões, sem as linhas \restrict com chave aleatória).
estrutura() { "$PGBIN/pg_dump" --schema-only --no-owner --no-privileges "$1" | grep -v -e '^\\restrict' -e '^\\unrestrict' -e '^-- Dumped'; }
# Dados em texto, linhas ordenadas (o conteúdo tem que ser o mesmo, linha por linha).
dados_ordenados() { "$PGBIN/pg_dump" --data-only --no-owner "$1" | grep -v -e '^\\restrict' -e '^\\unrestrict' -e '^--' | LC_ALL=C sort | sha256sum | cut -d' ' -f1; }

sobe() { # nome porta
  printf '%s\n' "$S_SUPER" > "$T/pw-super"; chmod 600 "$T/pw-super"
  [ "$(id -u)" = 0 ] && chown postgres "$T/pw-super"
  comoPg "$PGBIN/initdb" -D "$T/$1" -U postgres --pwfile="$T/pw-super" --auth=scram-sha-256 -E UTF8 --locale=C.UTF-8 >/dev/null || return 1
  comoPg "$PGBIN/pg_ctl" -D "$T/$1" -l "$T/$1.log" -w \
    -o "-p $2 -c listen_addresses=127.0.0.1 -k $T -c fsync=off" start >/dev/null
}

echo "Teste controlado do kit de backup — $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "PostgreSQL: $("$PGBIN/postgres" --version)  ·  $(age --version | head -1 | sed 's/^/age /')  ·  Node $(node --version)"
echo "Servidores descartáveis em 127.0.0.1:$P_ORIGEM (origem) e 127.0.0.1:$P_DESTINO (restauração). Dados sintéticos."

titulo "1. Preparação"
[ "$(id -u)" = 0 ] && chown postgres "$T"
confere "servidor de origem iniciado" sobe origem "$P_ORIGEM"
confere "servidor de restauração iniciado (separado)" sobe destino "$P_DESTINO"
q "$SUPER_O" -c "CREATE ROLE dt_dono LOGIN CREATEROLE PASSWORD '$S_DONO'" -c "CREATE DATABASE loja_teste OWNER dt_dono"
q "$SUPER_D" -c "CREATE ROLE dt_restaurador LOGIN CREATEDB PASSWORD '$S_REST'"
confere "dados sintéticos carregados (dono sem superusuário, como num banco gerenciado)" q "$DONO" -f "$TESTE/dados-sinteticos.sql"
confere "papéis de menor privilégio criados (scripts/banco/papeis.sql)" \
  q "$DONO" -v senha_app="$S_APP" -v senha_backup="$S_BACKUP" -f "$RAIZ/scripts/banco/papeis.sql"
echo "  Linhas por tabela: $(digital "$DONO" | grep '^public' | sed 's/^public\.//; s/:.*//' | paste -sd' ')"

titulo "2. Permissões"
confere "dt_backup lê" q "$BACKUP" -c "SELECT count(*) FROM clientes"
confere "dt_backup NÃO grava (somente leitura)" falha_ao q "$BACKUP" -c "INSERT INTO fila_vazia (carga) VALUES ('{}')"
confere "dt_backup NÃO apaga tabela" falha_ao q "$BACKUP" -c "DROP TABLE fila_vazia"
confere "dt_app grava linhas (testado com ROLLBACK)" q "$APP" -c "BEGIN; INSERT INTO fila_vazia (carga) VALUES ('{}'); ROLLBACK"
confere "dt_app NÃO apaga tabela" falha_ao q "$APP" -c "DROP TABLE fila_vazia"
confere "dt_app NÃO cria tabela" falha_ao q "$APP" -c "CREATE TABLE intrusa (id int)"

# Chaves de criptografia do teste e receptor de alertas.
age-keygen -o "$T/chave-privada.txt" 2>/dev/null; chmod 600 "$T/chave-privada.txt"
$NODE "$TESTE/receptor-alertas.ts" "$P_ALERTA" "$T/alertas.jsonl" >/dev/null &
RECEPTOR_PID=$!
sleep 1

export DATABASE_URL="$DONO" BACKUP_DATABASE_URL="$BACKUP" BACKUP_DESTINO="$T/backups" BACKUP_NOME=teste \
  BACKUP_AGE_RECIPIENTS="$(age-keygen -y "$T/chave-privada.txt")" BACKUP_AGE_IDENTITY="$T/chave-privada.txt" \
  ALERTA_WEBHOOK_URL="http://127.0.0.1:$P_ALERTA/" BACKUP_TMP="$T/tmp" PG_BIN="$PGBIN" \
  BACKUP_OPERADOR=teste-controlado BACKUP_MIN_LIVRE_MB=64
mkdir -p "$T/tmp"
kit() { (cd "$RAIZ" && $NODE "scripts/banco/$1.ts" "${@:2}") >>"$T/saida-kit.log" 2>&1; }
alertas() { local n; n=$(grep -c "\"tipo\":\"$1\"" "$T/alertas.jsonl" 2>/dev/null) || true; echo "${n:-0}"; }

titulo "3. Backup diário"
D0=$(digital "$DONO")
confere "backup gravado (usuário só leitura dt_backup)" kit backup
ID1=$(ls "$T"/backups/*/*.manifesto.json | head -1 | xargs basename | sed 's/.manifesto.json//')
ARQ1=$(ls "$T"/backups/*/"$ID1".dump.age)
echo "  Backup: $ID1 ($(du -h "$ARQ1" | cut -f1) criptografado)"
confere "arquivo gravado criptografado (cabeçalho age)" bash -c "head -c 21 '$ARQ1' | grep -q 'age-encryption.org/v1'"
confere "nenhum e-mail de cliente legível no arquivo" bash -c "! grep -a -q 'exemplo.invalid' '$ARQ1'"
confere "manifesto sem dado de cliente (só nomes, contagens e checksums)" bash -c "! grep -q 'exemplo.invalid' '$T/backups/'*/'$ID1.manifesto.json'"
confere "permissão do arquivo: só o dono lê (600)" bash -c "[ \"\$(stat -c %a '$ARQ1')\" = 600 ]"
confere "pasta temporária limpa (nenhum arquivo sem criptografia sobrou)" bash -c "[ -z \"\$(ls -A '$T/tmp')\" ]"

titulo "4. Verificação de integridade"
confere "backup íntegro (sha256, descriptografia, catálogo do pg_restore)" kit verificar --id "$ID1"

titulo "5. Restauração em ambiente separado e validação"
q "$SUPER_D" -c "CREATE DATABASE restaurado_1 OWNER dt_restaurador"
confere "restaurado em 127.0.0.1:$P_DESTINO/restaurado_1 e validado pelo kit" kit restaurar --id "$ID1" --para "$(rest restaurado_1)"
confere "validação independente: linhas e conteúdo de todas as tabelas e sequências iguais" \
  iguais "$D0" "$(digital "$(rest restaurado_1)")"
confere "estrutura idêntica (tabelas, índices, restrições, funções, gatilhos, visões)" \
  iguais "$(estrutura "$DONO")" "$(estrutura "$(rest restaurado_1)")"
confere "dados idênticos linha a linha (dump textual ordenado)" \
  iguais "$(dados_ordenados "$DONO")" "$(dados_ordenados "$(rest restaurado_1)")"
confere "banco de origem não foi alterado" iguais "$D0" "$(digital "$DONO")"

titulo "6. Travas de segurança"
kit restaurar --id "$ID1" --para "$DONO"; R=$?
confere "recusa restaurar por cima do banco de origem (código 3)" test "$R" = 3
kit restaurar --id "$ID1" --para "postgresql://outro:x@localhost:$P_ORIGEM/loja_teste"; R=$?
confere "recusa a origem escrita de outro jeito (localhost, outro usuário)" test "$R" = 3
kit restaurar --id "$ID1" --para "$(rest restaurado_1)"; R=$?
confere "recusa banco que não está vazio" test "$R" = 3
confere "origem continua intacta depois das tentativas" iguais "$D0" "$(digital "$DONO")"

titulo "7. Arquivo corrompido e chave errada"
cp -a "$T/backups" "$T/copia-corrompida"
ARQC=$(ls "$T"/copia-corrompida/*/"$ID1".dump.age)
printf '\xff' | dd of="$ARQC" bs=1 seek=4000 count=1 conv=notrunc 2>/dev/null
ANTES=$(alertas falha-verificacao)
BACKUP_DESTINO="$T/copia-corrompida" kit verificar --id "$ID1"; R=$?
confere "arquivo com 1 byte alterado é rejeitado" test "$R" = 1
confere "alerta 'falha-verificacao' enviado" test "$(alertas falha-verificacao)" -gt "$ANTES"
age-keygen -o "$T/outra-chave.txt" 2>/dev/null
BACKUP_AGE_IDENTITY="$T/outra-chave.txt" kit verificar --id "$ID1"; R=$?
confere "chave privada errada não abre o backup" test "$R" = 1

titulo "8. Alertas de falha"
ANTES=$(alertas erro-conexao)
BACKUP_DATABASE_URL="$(url dt_backup "$S_BACKUP" 55439 loja_teste)" kit backup; R=$?
confere "banco fora do ar: backup falha com código 1" test "$R" = 1
confere "alerta 'erro-conexao' enviado" test "$(alertas erro-conexao)" -gt "$ANTES"
N=$(ls "$T"/backups/*/*.dump.age | wc -l)
BACKUP_MIN_LIVRE_MB=999999999 kit backup; R=$?
confere "pouco espaço: backup não é feito" bash -c "[ $R = 1 ] && [ \$(ls '$T'/backups/*/*.dump.age | wc -l) = $N ]"
confere "alerta 'espaco-insuficiente' enviado" test "$(alertas espaco-insuficiente)" -ge 1

titulo "9. Migração protegida"
D1=$(digital "$DONO")
q "$SUPER_D" -c "CREATE DATABASE ensaio_1 OWNER dt_restaurador"
MIG='psql -X -q -v ON_ERROR_STOP=1 "$DATABASE_URL" -f "$1"'
PATH="$PGBIN:$PATH" kit proteger --motivo pre-migracao --analisar "$TESTE/migracao-com-falha.sql" --ensaio "$(rest ensaio_1)" \
  -- bash -c "$MIG" _ "$TESTE/migracao-com-falha.sql"; R=$?
confere "migração com erro é barrada no ensaio (código diferente de 0)" test "$R" != 0
confere "produção NÃO foi tocada" iguais "$D1" "$(digital "$DONO")"
confere "alerta 'falha-migracao' enviado" test "$(alertas falha-migracao)" -ge 1

PATH="$PGBIN:$PATH" kit proteger --motivo pre-migracao -- bash -c "$MIG" _ "$TESTE/migracao-sem-transacao.sql"; R=$?
ID_MIG=$(grep -o 'Backup de segurança [^ ]*' "$T/saida-kit.log" | tail -1 | cut -d' ' -f4)
confere "migração sem transação falha no meio (código diferente de 0)" test "$R" != 0
confere "e deixa a produção pela metade (preços alterados)" diferentes "$D1" "$(digital "$DONO")"
q "$SUPER_D" -c "CREATE DATABASE restaurado_2 OWNER dt_restaurador"
confere "plano de volta: backup de antes ($ID_MIG) restaurado num banco novo" kit restaurar --id "$ID_MIG" --para "$(rest restaurado_2)"
confere "banco novo igual ao estado de ANTES da migração" iguais "$D1" "$(digital "$(rest restaurado_2)")"
# Desfaz o efeito da migração no teste, para seguir.
q "$DONO" -c "UPDATE produtos SET preco = preco_antigo WHERE preco_antigo IS NOT NULL" -c "ALTER TABLE produtos DROP COLUMN preco_antigo"

q "$SUPER_D" -c "CREATE DATABASE ensaio_2 OWNER dt_restaurador"
PATH="$PGBIN:$PATH" kit proteger --motivo pre-migracao --analisar "$TESTE/migracao-ok.sql" --ensaio "$(rest ensaio_2)" \
  -- bash -c "$MIG" _ "$TESTE/migracao-ok.sql"; R=$?
confere "migração correta: backup, ensaio e produção sem erro" test "$R" = 0
confere "coluna nova existe na produção" q "$DONO" -c "SELECT canal FROM pedidos LIMIT 1"

titulo "10. Operação destrutiva"
kit proteger --motivo pre-migracao --analisar "$TESTE/migracao-destrutiva.sql" -- bash -c "$MIG" _ "$TESTE/migracao-destrutiva.sql"; R=$?
confere "DROP TABLE recusado com motivo comum (código 3)" test "$R" = 3
kit proteger --motivo pre-operacao-destrutiva --analisar "$TESTE/migracao-destrutiva.sql" -- bash -c "$MIG" _ "$TESTE/migracao-destrutiva.sql"; R=$?
confere "recusado sem CONFIRMAR_BANCO" test "$R" = 3
confere "tabela continua lá" q "$DONO" -c "SELECT count(*) FROM avaliacoes"
N_AVAL=$(q "$DONO" -c "SELECT count(*) FROM avaliacoes")
PATH="$PGBIN:$PATH" CONFIRMAR_BANCO=loja_teste kit proteger --motivo pre-operacao-destrutiva --analisar "$TESTE/migracao-destrutiva.sql" \
  -- bash -c "$MIG" _ "$TESTE/migracao-destrutiva.sql"; R=$?
ID_DEST=$(grep -o 'Backup de segurança [^ ]*' "$T/saida-kit.log" | tail -1 | cut -d' ' -f4)
confere "com CONFIRMAR_BANCO: backup feito antes e o comando rodou" test "$R" = 0
confere "tabela apagada na produção" falha_ao q "$DONO" -c "SELECT 1 FROM avaliacoes"
q "$SUPER_D" -c "CREATE DATABASE restaurado_3 OWNER dt_restaurador"
kit restaurar --id "$ID_DEST" --para "$(rest restaurado_3)"
confere "tabela apagada recuperada do backup ($N_AVAL linhas)" test "$(q "$(rest restaurado_3)" -c 'SELECT count(*) FROM avaliacoes')" = "$N_AVAL"

titulo "11. Operação suspeita"
q "$DONO" -c "DELETE FROM pedidos WHERE id % 5 IN (0, 1)"
ANTES=$(alertas operacao-suspeita)
confere "backup com 40% a menos de pedidos é gravado mesmo assim" kit backup
confere "alerta 'operacao-suspeita' enviado" test "$(alertas operacao-suspeita)" -gt "$ANTES"
confere "backup anterior, com os pedidos, continua guardado" test -f "$ARQ1"

ANTES=$(ls "$T"/backups/*/*.dump.age | wc -l)
kit backup & P_PARALELO=$!; kit backup; wait "$P_PARALELO"
confere "dois backups ao mesmo tempo: os dois gravados, nenhum sobrescreve o outro" \
  test "$(ls "$T"/backups/*/*.dump.age | wc -l)" = "$((ANTES + 2))"

titulo "12. Retenção"
mkdir -p "$T/backups/diario" "$T/backups/pre-operacao" "$T/backups/mensal"
for f in diario/teste-20261101T060000Z-diario pre-operacao/teste-20260801T120000Z-pre-migracao mensal/teste-20260301T060000Z-diario; do
  : > "$T/backups/$f.dump.age"; echo '{}' > "$T/backups/$f.manifesto.json"
done
confere "backup com retenção rodou" kit backup
confere "diário de 43 dias atrás apagado (prazo 8 dias)" test ! -e "$T/backups/diario/teste-20261101T060000Z-diario.dump.age"
confere "pré-operação de 4 meses atrás apagado (prazo 90 dias)" test ! -e "$T/backups/pre-operacao/teste-20260801T120000Z-pre-migracao.dump.age"
confere "mensal de 9 meses atrás mantido (prazo 400 dias)" test -e "$T/backups/mensal/teste-20260301T060000Z-diario.dump.age"
confere "backups de hoje mantidos" test -f "$ARQ1"

titulo "13. Armazenamento externo (S3 simulado)"
if [ -n "${TESTE_PYTHON:-}" ] && "$TESTE_PYTHON" -I -c "import moto, boto3" 2>/dev/null; then
  P_S3=${TESTE_PORTA_S3:-55500}; S3="http://127.0.0.1:$P_S3"
  # O simulador passa a exigir assinatura válida depois das 7 chamadas de preparação.
  INITIAL_NO_AUTH_ACTION_COUNT=7 "$TESTE_PYTHON" -I -m moto.server -H 127.0.0.1 -p "$P_S3" >"$T/moto.log" 2>&1 &
  MOTO_PID=$!
  # Espera a porta abrir sem fazer requisição (cada requisição conta como uma das 7 livres).
  for _ in $(seq 40); do (exec 3<>"/dev/tcp/127.0.0.1/$P_S3") 2>/dev/null && break; sleep 0.5; done
  CHAVES=$("$TESTE_PYTHON" -I "$TESTE/s3-simulado.py" preparar "$S3" dt-backups-teste)
  campo() { python3 -I -c "import json,sys; print(json.load(sys.stdin)['$1']['$2'])" <<<"$CHAVES"; }
  s3env() { env BACKUP_DESTINO= BACKUP_S3_BUCKET=dt-backups-teste BACKUP_S3_ENDPOINT="$S3" BACKUP_S3_REGIAO=us-east-1 \
    BACKUP_S3_ACCESS_KEY_ID="$(campo gravador id)" BACKUP_S3_SECRET_ACCESS_KEY="${SEGREDO_S3:-$(campo gravador segredo)}" "$@"; }
  s3kit() { (cd "$RAIZ" && s3env $NODE "scripts/banco/$1.ts" "${@:2}") >>"$T/saida-kit.log" 2>&1; }
  confere "backup enviado ao S3 com a credencial que só grava e lê" s3kit backup
  ID_S3=$(grep -o 'Backup [a-z0-9-]* gravado em bucket' "$T/saida-kit.log" | tail -1 | cut -d' ' -f2)
  confere "verificação baixando do S3" s3kit verificar --id "$ID_S3"
  q "$SUPER_D" -c "CREATE DATABASE restaurado_s3 OWNER dt_restaurador"
  confere "restauração a partir do S3, validada" s3kit restaurar --id "$ID_S3" --para "$(rest restaurado_s3)"
  confere "conteúdo igual ao da origem" iguais "$(digital "$DONO")" "$(digital "$(rest restaurado_s3)")"
  ANTES=$(alertas falha-backup)
  SEGREDO_S3=segredo-errado s3kit backup; R=$?
  confere "assinatura com chave errada é rejeitada pelo armazenamento" test "$R" = 1
  confere "alerta 'falha-backup' enviado" test "$(alertas falha-backup)" -gt "$ANTES"
  OBJ=$(ADMIN_ID=$(campo admin id) ADMIN_SECRET=$(campo admin segredo) "$TESTE_PYTHON" -I "$TESTE/s3-simulado.py" listar "$S3" dt-backups-teste)
  echo "  Objetos no bucket: $(echo "$OBJ" | cut -f1 | sed 's#/[^/]*$#/…#' | sort | uniq -c | awk '{printf "%s %s; ", $1, $2}')"
  CODIGO_DEL=$(printf 'user = "%s:%s"\n' "$(campo gravador id)" "$(campo gravador segredo)" | curl -s -o /dev/null -w '%{http_code}' --config - \
    --aws-sigv4 aws:amz:us-east-1:s3 -H "x-amz-content-sha256: $(printf '' | sha256sum | cut -d' ' -f1)" \
    -X DELETE "$S3/dt-backups-teste/$(echo "$OBJ" | grep '\.dump\.age' | head -1 | cut -f1)")
  confere "credencial do backup NÃO consegue apagar backup (HTTP $CODIGO_DEL)" test "$CODIGO_DEL" = 403
  kill "$MOTO_PID" 2>/dev/null
else
  echo "  NÃO TESTADO  defina TESTE_PYTHON com um Python que tenha moto[server] e boto3"
fi

titulo "14. Registro de operações e sigilo"
REG="$T/backups/registro/operacoes.jsonl"
echo "  Operações registradas: $(wc -l < "$REG") ($(grep -o '"operacao":"[a-z-]*"' "$REG" | sort | uniq -c | awk '{printf "%s %s; ", $1, $2}' | sed 's/"operacao"://g; s/"//g'))"
confere "registro tem backups, restaurações, recusas e comandos protegidos" \
  tem_operacoes "$REG" backup restauracao recusa comando-protegido verificacao
confere "nenhuma senha em registros, alertas, manifestos ou saída do kit" \
  bash -c "! grep -r -q -e '$S_SUPER' -e '$S_DONO' -e '$S_APP' -e '$S_BACKUP' -e '$S_REST' '$T/backups' '$T/alertas.jsonl' '$T/saida-kit.log'"
echo "  Alertas recebidos: $(grep -o '"tipo":"[a-z-]*"' "$T/alertas.jsonl" | sort | uniq -c | awk '{printf "%s %s; ", $1, $2}' | sed 's/"tipo"://g; s/"//g')"

echo
echo "Resultado: $OK conferências OK, $FALHA com falha."
[ "$FALHA" = 0 ]
