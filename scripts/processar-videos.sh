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
enc() { # in out width crf [início em s]
  ffmpeg -v error -y -ss "${5:-0}" -i "$1" -an -vf "scale=$3:-2:flags=lanczos,format=yuv420p" \
    -c:v libx264 -preset slow -crf "$4" -profile:v high -g 12 -keyint_min 12 -sc_threshold 0 \
    -movflags +faststart "$2"
}
poster() { # in out width time
  ffmpeg -v error -y -ss "$4" -i "$1" -frames:v 1 -vf "scale=$3:-2:flags=lanczos" -c:v libwebp -quality 82 "$2"
}

# Interlúdio "Em movimento" (vídeos individuais). Desde 2026-12-17 o segundo cartão mostra a
# VDT KIDS cinza translúcida com hastes laranja (Full HD recebido nessa data) no lugar da solar
# gatinho rosa com hastes lilás (WhatsApp 15.00.53, que segue guardado em assets-originais/).
# A KIDS começa aos 2,05 s: os 2 s iniciais são um close só da borda da lente, pouco para a
# imagem de capa (que é o que aparece com "reduzir movimento"); dali em diante o vídeo segue
# como foi entregue.
interludio() { # in slug [início em s]
  local ini="${3:-0}"
  enc "$1" "$OUT_A/$2.mp4" 1280 21 "$ini"
  enc "$1" "$OUT_A/$2-mobile.mp4" 854 23 "$ini"
  poster "$1" "$OUT_A/$2-poster.webp" 1280 "$ini"
  poster "$1" "$OUT_A/$2-poster-mobile.webp" 854 "$ini"
  echo "apresentacao: $2"
}
interludio "$SRC_A/WhatsApp Video 2026-12-08 at 16.08.07.mp4" bordo-pingente-coracao
interludio "$ROOT/assets-originais/videos-apresentacao-fullhd/Eyewear_commercial_video_production_10d04396_1080p.mp4" vdt-kids-cinza 2.05

# Coleção Fotossensível (antes "Monocromática"): desde 2026-12-11 os filmes Full HD das três cores
# saem de scripts/preparar-fotossensivel.py (public/media/fotossensivel/).
python3 "$ROOT/scripts/preparar-fotossensivel.py"

# Primeira dobra: filme contínuo com os vídeos de apresentação em Full HD fundidos.
node "$ROOT/scripts/montar-hero.mjs"
