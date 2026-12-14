#!/usr/bin/env bash
# Teste controlado da cópia de segurança do repositório (scripts/repositorio).
#
# Copia o repositório (só leitura; por padrão o clone local desta pasta, ou TESTE_ORIGEM),
# guarda a cópia numa pasta temporária, criptografada com uma chave de teste, e restaura em
# outra pasta temporária, conferindo tudo. O repositório de origem não é alterado.
# No fim, tudo é apagado (TESTE_MANTER=1 para manter).
#
#   npm run repositorio:teste-controlado | tee evidencia.txt
#   TESTE_PYTHON=<python com moto e boto3> ...   (inclui o armazenamento S3 simulado)
#
# Saída 0 = todas as conferências passaram.
set -uo pipefail

RAIZ=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
ORIGEM=${TESTE_ORIGEM:-$RAIZ}
command -v age >/dev/null && command -v age-keygen >/dev/null || { echo "age não encontrado."; exit 2; }
T=$(mktemp -d "${TESTE_DIR:-/tmp}/dt-teste-repositorio-XXXXXX")
NODE="node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON"

OK=0; FALHA=0
confere() {
  local desc="$1"; shift
  if "$@" >/dev/null 2>&1; then echo "  OK     $desc"; OK=$((OK + 1)); else echo "  FALHA  $desc"; FALHA=$((FALHA + 1)); fi
}
titulo() { echo; echo "== $* =="; }
iguais() { [ -n "$1" ] && [ "$1" = "$2" ]; }
MOTO_PID=""
limpar() {
  [ -n "$MOTO_PID" ] && kill "$MOTO_PID" 2>/dev/null
  if [ "${TESTE_MANTER:-0}" = 1 ]; then echo "Arquivos mantidos em $T"; else rm -rf "$T"; fi
}
trap limpar EXIT

# Referências (ramos e etiquetas) e árvore de arquivos de um repositório: a "digital" dele.
refs() { git -C "$1" for-each-ref --format='%(objectname) %(refname)' | sort; }
refs_origem() { if [ -d "$ORIGEM" ]; then refs "$ORIGEM"; else git ls-remote "$ORIGEM" | grep -v -e '\^{}$' -e '[[:space:]]HEAD$' | sed 's/\t/ /' | sort -k2; fi; }

age-keygen -o "$T/chave-teste.txt" 2>/dev/null
PUB=$(age-keygen -y "$T/chave-teste.txt")
age-keygen -o "$T/chave-errada.txt" 2>/dev/null
LOG="$T/saida.log"
C="$T/copias/repositorio"   # o destino do repositório é a subpasta "repositorio/" do destino dos backups
kit() { (cd "$RAIZ" && env BACKUP_DESTINO="$T/copias" BACKUP_S3_BUCKET= BACKUP_AGE_RECIPIENTS="$PUB" BACKUP_AGE_IDENTITY="${CHAVE:-$T/chave-teste.txt}" \
  BACKUP_TMP="$T" BACKUP_MIN_LIVRE_MB=50 ALERTA_WEBHOOK_URL= BACKUP_OPERADOR=teste-controlado $NODE "scripts/repositorio/$1.ts" --origem "$ORIGEM" "${@:2}") >>"$LOG" 2>&1; }
rest() { (cd "$RAIZ" && env BACKUP_DESTINO="$T/copias" BACKUP_S3_BUCKET= BACKUP_AGE_IDENTITY="${CHAVE:-$T/chave-teste.txt}" \
  BACKUP_TMP="$T" ALERTA_WEBHOOK_URL= BACKUP_OPERADOR=teste-controlado $NODE scripts/repositorio/restaurar.ts "$@") >>"$LOG" 2>&1; }

echo "Teste controlado da cópia do repositório — $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "$(git --version)  ·  age $(age --version)  ·  Node $(node --version)"
echo "Origem: $( [ -d "$ORIGEM" ] && echo "clone local do projeto (só leitura)" || echo "$ORIGEM" )"

titulo "1. Cópia"
REFS_ANTES=$(refs_origem)
confere "cópia gravada (todas as referências, criptografada)" kit backup --motivo manual
MAN=$(ls "$C"/pre-operacao/*.manifesto.json "$C"/diario/*.manifesto.json 2>/dev/null | head -1)
ARQ=${MAN%.manifesto.json}.bundle.age
ID=$(basename "${MAN%.manifesto.json}")
echo "  Cópia: $ID ($(du -h "$ARQ" | cut -f1) criptografada; $(grep -c '"commit"' "$MAN") referências)"
confere "arquivo criptografado (cabeçalho age)" grep -q "age-encryption.org" <(head -c 64 "$ARQ")
confere "permissão do arquivo: só o dono lê (600)" test "$(stat -c %a "$ARQ")" = 600
confere "manifesto lista as mesmas referências da origem" iguais "$(python3 -I -c 'import json,sys; [print(r["commit"], r["nome"]) for r in json.load(open(sys.argv[1]))["referencias"]]' "$MAN" | sort -k2)" "$(echo "$REFS_ANTES" | sort -k2)"
confere "pasta temporária limpa" test -z "$(ls -d "$T"/dt-repositorio-* 2>/dev/null)"

titulo "2. Cópia diária sem mudança"
ANTES=$(ls "$C"/*/*.manifesto.json | wc -l)
kit backup --motivo diario --se-mudou
kit backup --motivo diario --se-mudou
confere "segunda cópia diária sem mudança não duplica o arquivo" test "$(ls "$C"/*/*.manifesto.json | wc -l)" = "$ANTES"
confere "e avisa que nada mudou" grep -q "Nada mudou desde a cópia" "$LOG"

titulo "3. Restauração em pasta nova e validação"
confere "restaurada e conferida pelo kit (sha256, bundle verify, fsck, referências)" rest --id "$ID" --para "$T/restaurado.git"
confere "referências restauradas iguais às da origem" iguais "$(refs "$T/restaurado.git" | sort -k2)" "$(echo "$REFS_ANTES" | sort -k2)"
git clone --quiet "$T/restaurado.git" "$T/trabalho" 2>/dev/null
# O identificador do commit cobre todos os arquivos e todo o histórico até ele.
HEAD_ORIGEM=$(if [ -d "$ORIGEM" ]; then git -C "$ORIGEM" rev-parse HEAD; else git ls-remote "$ORIGEM" HEAD | cut -f1; fi)
confere "ramo principal no mesmo commit da origem (mesmos arquivos e histórico)" iguais "$(git -C "$T/trabalho" rev-parse HEAD)" "$HEAD_ORIGEM"
confere "integridade completa (git fsck --full)" git -C "$T/trabalho" fsck --full --no-progress
N_ORIG=$(git -C "$T/trabalho" ls-files assets-originais | wc -l)
echo "  Arquivos em assets-originais na cópia restaurada: $N_ORIG"
confere "restauração não deixa remoto apontando para o GitHub" test -z "$(git -C "$T/restaurado.git" remote)"
confere "repositório de origem não foi alterado" iguais "$(refs_origem)" "$REFS_ANTES"

titulo "4. Travas"
rest --id "$ID" --para "$T/restaurado.git"; R=$?
confere "recusa restaurar por cima de pasta que não está vazia (código 3)" test "$R" = 3
rest --id "../../etc/passwd" --para "$T/outra"; R=$?
confere "recusa id inválido (código 3)" test "$R" = 3
CHAVE="$T/chave-errada.txt" rest --id "$ID" --para "$T/chave-errada"; R=$?
confere "chave privada errada não abre a cópia" test "$R" = 1
cp "$ARQ" "$T/original.age"
python3 -I -c "import sys; p=sys.argv[1]; b=bytearray(open(p,'rb').read()); b[len(b)//2]^=1; open(p,'wb').write(b)" "$ARQ"
rest --id "$ID" --para "$T/corrompido"; R=$?
confere "arquivo com 1 byte alterado é rejeitado (sha256)" test "$R" = 1
confere "alerta 'falha-restauracao' emitido" grep -q "ALERTA falha-restauracao" "$LOG"
cp "$T/original.age" "$ARQ"
(cd "$RAIZ" && env BACKUP_DESTINO="$T/copias" BACKUP_S3_BUCKET= BACKUP_AGE_RECIPIENTS="$PUB" BACKUP_TMP="$T" ALERTA_WEBHOOK_URL= \
  $NODE scripts/repositorio/backup.ts --origem "$T/nao-existe") >>"$LOG" 2>&1; R=$?
confere "origem inacessível: falha com código 1" test "$R" = 1
confere "alerta 'falha-backup' emitido" grep -q "ALERTA falha-backup" "$LOG"

titulo "5. Armazenamento externo (S3 simulado)"
if [ -n "${TESTE_PYTHON:-}" ] && "$TESTE_PYTHON" -I -c "import moto, boto3" 2>/dev/null; then
  P_S3=${TESTE_PORTA_S3:-55501}; S3="http://127.0.0.1:$P_S3"
  INITIAL_NO_AUTH_ACTION_COUNT=7 "$TESTE_PYTHON" -I -m moto.server -H 127.0.0.1 -p "$P_S3" >"$T/moto.log" 2>&1 &
  MOTO_PID=$!
  for _ in $(seq 40); do (exec 3<>"/dev/tcp/127.0.0.1/$P_S3") 2>/dev/null && break; sleep 0.5; done
  CHAVES=$("$TESTE_PYTHON" -I "$RAIZ/scripts/banco/teste/s3-simulado.py" preparar "$S3" dt-backups-teste)
  campo() { python3 -I -c "import json,sys; print(json.load(sys.stdin)['$1']['$2'])" <<<"$CHAVES"; }
  s3() { (cd "$RAIZ" && env BACKUP_DESTINO= BACKUP_S3_BUCKET=dt-backups-teste BACKUP_S3_ENDPOINT="$S3" BACKUP_S3_REGIAO=us-east-1 \
    BACKUP_S3_ACCESS_KEY_ID="$(campo gravador id)" BACKUP_S3_SECRET_ACCESS_KEY="$(campo gravador segredo)" BACKUP_AGE_RECIPIENTS="$PUB" \
    BACKUP_AGE_IDENTITY="$T/chave-teste.txt" BACKUP_TMP="$T" BACKUP_MIN_LIVRE_MB=50 ALERTA_WEBHOOK_URL= $NODE "scripts/repositorio/$1.ts" "${@:2}") >>"$LOG" 2>&1; }
  confere "cópia enviada ao S3 com a credencial que só grava e lê" s3 backup --origem "$ORIGEM" --motivo pre-atualizacao
  confere "restauração a partir do S3, conferida" s3 restaurar --para "$T/restaurado-s3.git"
  confere "referências iguais às da origem" iguais "$(refs "$T/restaurado-s3.git" | sort -k2)" "$(echo "$REFS_ANTES" | sort -k2)"
  OBJ=$(ADMIN_ID=$(campo admin id) ADMIN_SECRET=$(campo admin segredo) "$TESTE_PYTHON" -I "$RAIZ/scripts/banco/teste/s3-simulado.py" listar "$S3" dt-backups-teste)
  echo "  Objetos no bucket: $(echo "$OBJ" | cut -f1 | sed 's#/[^/]*$#/…#' | sort | uniq -c | awk '{printf "%s %s; ", $1, $2}')"
  confere "cópias do repositório ficam na subpasta repositorio/" grep -q '^repositorio/pre-operacao/.*\.bundle\.age' <<<"$OBJ"
else
  echo "  NÃO TESTADO  defina TESTE_PYTHON com um Python que tenha moto[server] e boto3"
fi

titulo "6. Registro e sigilo"
echo "  Operações registradas: $(grep -c . "$C/registro/operacoes.jsonl")"
confere "registro tem cópias, restaurações e recusas" bash -c "grep -q '\"operacao\":\"backup\"' '$C/registro/operacoes.jsonl' && grep -q '\"operacao\":\"restauracao\"' '$C/registro/operacoes.jsonl' && grep -q '\"operacao\":\"recusa\"' '$C/registro/operacoes.jsonl'"
confere "chave privada de teste não aparece em registro, manifesto ou saída" bash -c "! grep -rqF '$(grep AGE-SECRET "$T/chave-teste.txt")' '$C' '$LOG'"

echo
echo "Resultado: $OK conferências OK, $FALHA com falha."
[ "$FALHA" = 0 ]
