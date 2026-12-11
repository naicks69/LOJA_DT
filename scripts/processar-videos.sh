#!/usr/bin/env bash
# Gera as versões otimizadas dos vídeos a partir de assets-originais/.
# Os originais nunca são alterados. Saída em public/media/.
# Requer ffmpeg com libx264 e libwebp.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC_A="$ROOT/assets-originais/videos-apresentacao"
OUT_A="$ROOT/public/media/apresentacao"
mkdir -p "$OUT_A"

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

# Coleção Fotossensível (antes "Monocromática"): desde 2026-12-11 os filmes Full HD das três cores
# saem de scripts/preparar-fotossensivel.py (public/media/fotossensivel/).
python3 "$ROOT/scripts/preparar-fotossensivel.py"

# Primeira dobra: filme contínuo com os 6 vídeos de apresentação fundidos.
node "$ROOT/scripts/montar-hero.mjs"
