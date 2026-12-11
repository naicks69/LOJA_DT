#!/usr/bin/env python3
"""Coleção Fotossensível: gera as versões do site a partir dos filmes Full HD originais.

Originais (intocados): assets-originais/videos-fotossensivel-fullhd/ (enviados em 2026-12-11).
Para cada cor gera, em public/media/fotossensivel/:
  - filme do computador (1920 px) e do celular (1280 px), H.264 sem áudio, GOP curto, faststart;
  - pôster (primeiro quadro, WebP);
  - amostra de cor 96×96: recorte real da haste, tirado do próprio filme.
Os nomes levam o hash do conteúdo (a pasta /media é servida com cache imutável de 1 ano) e
o mapa vai para src/data/photo-films.ts. Requer ffmpeg/ffprobe com libx264 e libwebp.

Uso: python3 scripts/preparar-fotossensivel.py
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-originais" / "videos-fotossensivel-fullhd"
OUT = ROOT / "public" / "media" / "fotossensivel"
TS = ROOT / "src" / "data" / "photo-films.ts"

# cor -> (original, quadros descartados no início, segundo e recorte "w:h:x:y" da amostra no quadro 1920×1080)
# O FOTOCR_2 abre com 1 quadro quase branco (clarão que piscaria a cada volta do filme): sai só ele.
FILMS = {
    "creme": ("fotocroma_3_FULL.mp4", 0, 3.2, "120:120:1760:430"),
    "dourada": ("fotocro_1_FULL.mp4", 0, 3.2, "200:200:1650:400"),
    "marrom": ("FOTOCR_2_FULL.mp4", 1, 3.2, "100:100:1740:470"),
}


def run(*args: str) -> None:
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def encode(src: Path, out: Path, width: int, crf: int, skip: int) -> None:
    trim = f"trim=start_frame={skip},setpts=PTS-STARTPTS," if skip else ""
    run(
        "-i", str(src), "-an",
        "-vf", f"{trim}scale={width}:-2:flags=lanczos,format=yuv420p",
        "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-profile:v", "high",
        "-g", "12", "-keyint_min", "12", "-sc_threshold", "0",
        "-movflags", "+faststart", str(out),
    )


def hashed(tmp: Path, base: str) -> str:
    """Renomeia o arquivo com os 8 primeiros caracteres do SHA-1 do conteúdo."""
    digest = hashlib.sha1(tmp.read_bytes()).hexdigest()[:8]
    final = OUT / f"{base}-{digest}{tmp.suffix}"
    tmp.replace(final)
    return f"/media/fotossensivel/{final.name}"


def duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)]
    )
    return round(float(json.loads(out)["format"]["duration"]), 2)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.iterdir():
        old.unlink()
    films = {}
    for color, (original, skip, t, crop) in FILMS.items():
        src = SRC / original
        desk, mob = OUT / "_d.mp4", OUT / "_m.mp4"
        poster, swatch = OUT / "_p.webp", OUT / "_s.webp"
        encode(src, desk, 1920, 21, skip)
        encode(src, mob, 1280, 23, skip)
        # Pôster = primeiro quadro do filme do site (já sem os quadros descartados)
        run("-i", str(desk), "-frames:v", "1", "-c:v", "libwebp", "-quality", "82", str(poster))
        run("-ss", str(t), "-i", str(src), "-frames:v", "1", "-vf", f"crop={crop},scale=96:96:flags=lanczos",
            "-c:v", "libwebp", "-quality", "86", str(swatch))
        films[color] = {
            "duration": duration(desk),
            "src": hashed(desk, color),
            "srcMobile": hashed(mob, f"{color}-mobile"),
            "poster": hashed(poster, f"{color}-poster"),
            "swatch": hashed(swatch, f"cor-{color}"),
            "original": original,
        }
        print(f"{color}: {films[color]['src']} ({films[color]['duration']} s)")

    lines = [
        "// Gerado por scripts/preparar-fotossensivel.py — não edite à mão.",
        "// Filmes Full HD da Coleção Fotossensível (originais em assets-originais/videos-fotossensivel-fullhd/).",
        "export const photoFilms = {",
    ]
    for color, f in films.items():
        lines.append(f"  {color}: {{")
        for key in ("src", "srcMobile", "poster", "swatch", "duration", "original"):
            value = f[key]
            lines.append(f"    {key}: {json.dumps(value) if isinstance(value, str) else value},")
        lines.append("  },")
    lines.append("} as const;")
    TS.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"mapa: {TS.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
