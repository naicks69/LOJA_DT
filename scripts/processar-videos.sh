#!/usr/bin/env bash
# Gera as versões otimizadas dos vídeos a partir de assets-originais/.
# Os originais nunca são alterados. Saída em public/media/.
# Requer ffmpeg com libx264 e libwebp.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC_A="$ROOT/assets-originais/videos-apresentacao"
SRC_M="$ROOT/assets-originais/videos-monocromatica"
OUT_A="$ROOT/public/media/apresentacao"
OUT_M="$ROOT/public/media/monocromatica"
mkdir -p "$OUT_A" "$OUT_M"

# H.264 sem áudio, GOP curto (seek/scrub responsivo), faststart para streaming.
enc() { # in out width crf
  ffmpeg -v error -y -i "$1" -an -vf "scale=$3:-2:flags=lanczos,format=yuv420p" \
    -c:v libx264 -preset slow -crf "$4" -profile:v high -g 12 -keyint_min 12 -sc_threshold 0 \
    -movflags +faststart "$2"
}
poster() { # in out width time
  ffmpeg -v error -y -ss "$4" -i "$1" -frames:v 1 -vf "scale=$3:-2:flags=lanczos" -c:v libwebp -quality 82 "$2"
}

# Interlúdio "Em movimento" (vídeos individuais).
declare -A INTERLUDIO=(
  ["15.00.53"]="gatinho-rosa-lilas"
  ["16.08.07"]="bordo-pingente-coracao"
)
for k in "${!INTERLUDIO[@]}"; do
  in="$SRC_A/WhatsApp Video 2026-12-08 at $k.mp4"; s="${INTERLUDIO[$k]}"
  enc "$in" "$OUT_A/$s.mp4" 1280 21
  enc "$in" "$OUT_A/$s-mobile.mp4" 854 23
  poster "$in" "$OUT_A/$s-poster.webp" 1280 0
  poster "$in" "$OUT_A/$s-poster-mobile.webp" 854 0
  echo "apresentacao: $s"
done

declare -A MONO=(
  ["16.24.54"]="construcao-dourado-geometrico"
  ["16.56.20"]="construcao-marrom-emblema"
  ["17.00.44"]="lentes-filme"
)
for k in "${!MONO[@]}"; do
  in="$SRC_M/WhatsApp Video 2026-12-08 at $k.mp4"; s="${MONO[$k]}"
  enc "$in" "$OUT_M/$s.mp4" 1280 21
  enc "$in" "$OUT_M/$s-mobile.mp4" 854 23
  poster "$in" "$OUT_M/$s-poster.webp" 1280 0
  echo "monocromatica: $s"
done

# Amostras de cor da vitrine Monocromática: recortes reais da haste de cada filme (96×96).
cor() { ffmpeg -v error -y -ss "$2" -i "$OUT_M/$1.mp4" -frames:v 1 -vf "crop=$3,scale=96:96:flags=lanczos" -c:v libwebp -quality 86 "$OUT_M/cor-$4.webp"; }
cor lentes-filme 1.6 24:24:1080:308 creme
cor construcao-dourado-geometrico 8.5 180:180:430:290 dourada
cor construcao-marrom-emblema 5.0 76:76:640:248 marrom

# Primeira dobra: filme contínuo com os 6 vídeos de apresentação fundidos.
node "$ROOT/scripts/montar-hero.mjs"
