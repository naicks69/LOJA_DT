#!/usr/bin/env python3
"""Coleção Fotossensível: gera as versões do site a partir dos filmes Full HD originais.

Originais (intocados): assets-originais/videos-fotossensivel-fullhd/ (enviados em 2026-12-11).
Para cada cor gera, em public/media/fotossensivel/:
  - filme do computador (1920 px) e do celular (1280 px), H.264 sem áudio, GOP curto, faststart;
  - pôster (primeiro quadro, WebP);
  - amostra de cor 96×96: recorte real da haste, tirado do próprio filme;
  - quadros do teste virtual da lente: o trecho do filme em que a lente escurece, 12 quadros
    por segundo, em WebP (computador 1440 px, celular 860 px), numa pasta com hash no nome.
Os nomes levam o hash do conteúdo (a pasta /media é servida com cache imutável de 1 ano) e
o mapa vai para src/data/photo-films.ts. No fim roda scripts/gerar-variantes-imagens.py (a
pasta é recriada do zero). Requer ffmpeg/ffprobe com libx264 e libwebp.

Uso: python3 scripts/preparar-fotossensivel.py
"""
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-originais" / "videos-fotossensivel-fullhd"
OUT = ROOT / "public" / "media" / "fotossensivel"
TS = ROOT / "src" / "data" / "photo-films.ts"

# cor -> (original, quadros descartados no início, segundo e recorte "w:h:x:y" da amostra no quadro 1920×1080,
#        trecho do teste virtual (de, até) em segundos do filme do site)
# O FOTOCR_2 abre com 1 quadro quase branco (clarão que piscaria a cada volta do filme): sai só ele.
# Trechos do teste escolhidos quadro a quadro em 2026-12-11, sempre de lente clara a lente escura:
#   creme   — uma só tomada (3,5–11,5 s): a câmera se afasta e a lente escurece aos poucos;
#   dourada — de frente, lente clara até 6,45 s; ali ela escurece de uma vez e o ângulo muda um pouco;
#   marrom  — uma só tomada de frente (3,42–6,45 s): a lente escurece aos poucos sob a faixa de sol.
FILMS = {
    "creme": ("fotocroma_3_FULL.mp4", 0, 3.2, "120:120:1760:430", (6.2, 9.6)),
    "dourada": ("fotocro_1_FULL.mp4", 0, 3.2, "200:200:1650:400", (4.6, 7.6)),
    "marrom": ("FOTOCR_2_FULL.mp4", 1, 3.2, "100:100:1740:470", (3.45, 6.4)),
}
TEST_FPS = 12
TEST_SIZES = {"frames": (1440, 80), "framesMobile": (860, 78)}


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


def test_frames(film: Path, color: str, span: tuple[float, float], width: int, quality: int, kind: str) -> dict:
    """Extrai os quadros do trecho do teste para uma pasta com o hash do conjunto no nome."""
    tmp = OUT / f"_q-{color}-{kind}"
    tmp.mkdir()
    start, end = span
    run("-ss", f"{start:.3f}", "-i", str(film), "-t", f"{end - start:.3f}",
        "-vf", f"fps={TEST_FPS},scale={width}:-2:flags=lanczos",
        "-c:v", "libwebp", "-quality", str(quality), "-compression_level", "6",
        "-start_number", "0", str(tmp / "%02d.webp"))
    files = sorted(tmp.iterdir())
    digest = hashlib.sha1(b"".join(f.read_bytes() for f in files)).hexdigest()[:8]
    final = OUT / "teste" / f"{color}-{width}-{digest}"
    final.parent.mkdir(exist_ok=True)
    tmp.replace(final)
    return {"base": f"/media/fotossensivel/teste/{final.name}", "count": len(files)}


def duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)]
    )
    return round(float(json.loads(out)["format"]["duration"]), 2)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.iterdir():
        shutil.rmtree(old) if old.is_dir() else old.unlink()
    films = {}
    for color, (original, skip, t, crop, span) in FILMS.items():
        src = SRC / original
        desk, mob = OUT / "_d.mp4", OUT / "_m.mp4"
        poster, swatch = OUT / "_p.webp", OUT / "_s.webp"
        encode(src, desk, 1920, 21, skip)
        encode(src, mob, 1280, 23, skip)
        # Pôster = primeiro quadro do filme do site (já sem os quadros descartados)
        run("-i", str(desk), "-frames:v", "1", "-c:v", "libwebp", "-quality", "82", str(poster))
        run("-ss", str(t), "-i", str(src), "-frames:v", "1", "-vf", f"crop={crop},scale=96:96:flags=lanczos",
            "-c:v", "libwebp", "-quality", "86", str(swatch))
        test = {"from": span[0], "to": span[1]}
        for kind, (width, quality) in TEST_SIZES.items():
            test[kind] = test_frames(desk, color, span, width, quality, kind)
        films[color] = {
            "duration": duration(desk),
            "src": hashed(desk, color),
            "srcMobile": hashed(mob, f"{color}-mobile"),
            "poster": hashed(poster, f"{color}-poster"),
            "swatch": hashed(swatch, f"cor-{color}"),
            "original": original,
            "lensTest": test,
        }
        print(f"{color}: {films[color]['src']} ({films[color]['duration']} s), "
              f"teste {span[0]}–{span[1]} s em {test['frames']['count']} quadros")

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
        lt = f["lensTest"]
        lines.append(f'    lensTest: {{ from: {lt["from"]}, to: {lt["to"]}, '
                     f'frames: {{ base: "{lt["frames"]["base"]}", count: {lt["frames"]["count"]} }}, '
                     f'framesMobile: {{ base: "{lt["framesMobile"]["base"]}", count: {lt["framesMobile"]["count"]} }} }},')
        lines.append("  },")
    lines.append("} as const;")
    TS.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"mapa: {TS.relative_to(ROOT)}")
    # A pasta foi recriada: refaz as versões prontas das imagens (pôsteres etc.)
    subprocess.run([sys.executable, str(ROOT / "scripts" / "gerar-variantes-imagens.py")], check=True,
                   stdout=subprocess.DEVNULL)
    return 0


if __name__ == "__main__":
    sys.exit(main())
