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
mkdir -p "$OUT_A" "$OUT_M/lentes-sequencia"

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

# Transição real das lentes (câmera parada entre 2,40s e 3,92s):
# sequência de quadros para controle interativo reversível (canvas).
LENS="$SRC_M/WhatsApp Video 2026-12-08 at 17.00.44.mp4"
rm -f "$OUT_M"/lentes-sequencia/*.webp
ffmpeg -v error -y -ss 2.40 -to 3.92 -i "$LENS" -vf "scale=1280:-2:flags=lanczos" \
  -c:v libwebp -quality 78 -start_number 0 "$OUT_M/lentes-sequencia/%02d.webp"
poster "$LENS" "$OUT_M/lentes-antes.webp" 1280 2.45
poster "$LENS" "$OUT_M/lentes-depois.webp" 1280 3.88
echo "quadros: $(ls "$OUT_M/lentes-sequencia" | wc -l)"

# Primeira dobra: filme contínuo com os 6 vídeos de apresentação fundidos.
node "$ROOT/scripts/montar-hero.mjs"
