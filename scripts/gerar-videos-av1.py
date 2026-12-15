#!/usr/bin/env python3
"""
Gera a versão AV1 de cada filme do site (docs/PERFORMANCE.md).

O AV1 guarda a mesma imagem em cerca de metade dos bytes do H.264. O site continua com o H.264 (que
toca em qualquer navegador) e usa o AV1 só nos aparelhos que tocam o formato bem
(src/lib/video/formato.ts). Nada é redesenhado: mesma resolução, mesmos quadros, mesmo
enquadramento, só outra compressão, conferida quadro a quadro (SSIM) contra o H.264 publicado.

Os filmes usados são lidos de src/data/media.ts e src/data/photo-films.ts. Para cada um:
  - codifica em AV1 (SVT-AV1), sem áudio, com o mesmo intervalo entre quadros-chave do H.264
    (a troca de cor e o teste da lente pulam para segundos exatos do filme);
  - mede a semelhança com o H.264 (SSIM, 1 = idêntico) e o tamanho;
  - guarda só se a semelhança for de pelo menos SSIM_MINIMO e o arquivo ficar pelo menos 20% menor;
  - grava public/media/.../<nome>-av1-<hash>.mp4 e o mapa em src/data/videos-av1.ts.
Um filme que não mudou (mesmo conteúdo do H.264) não é codificado de novo.

Uso: python3 scripts/gerar-videos-av1.py [--crf 34] [--preset 5] [--so caminho-parcial]
Requer ffmpeg com libsvtav1.
"""
import argparse
import hashlib
import json
import re
import statistics
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
REGISTRO = ROOT / "scripts" / "videos-av1.json"
MAPA_TS = ROOT / "src" / "data" / "videos-av1.ts"
SSIM_MINIMO = 0.975
REDUCAO_MINIMA = 0.20


def sha(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for bloco in iter(lambda: f.read(1 << 20), b""):
            h.update(bloco)
    return h.hexdigest()


def filmes_usados() -> list[str]:
    texto = (ROOT / "src/data/media.ts").read_text() + (ROOT / "src/data/photo-films.ts").read_text()
    caminhos = set(re.findall(r'[`"](/media/[^`"$?]+\.mp4)', texto))
    for slug in re.findall(r'v\("([^"]+)"\)', texto):  # vídeos do interlúdio: v("slug") monta os caminhos
        caminhos |= {f"/media/apresentacao/{slug}.mp4", f"/media/apresentacao/{slug}-mobile.mp4"}
    return sorted(c for c in caminhos if (PUBLIC / c.lstrip("/")).exists())


def sondar(path: Path) -> dict:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate",
         "-of", "json", str(path)], capture_output=True, text=True, check=True).stdout
    s = json.loads(out)["streams"][0]
    num, den = s["r_frame_rate"].split("/")
    fps = float(num) / float(den)
    chaves = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-skip_frame", "nokey", "-show_entries", "frame=pts_time",
         "-of", "csv=p=0", "-read_intervals", "%+20", str(path)], capture_output=True, text=True, check=True).stdout.split()
    tempos = [float(t.strip(",")) for t in chaves if t.strip(",").strip()]
    saltos = [round((b - a) * fps) for a, b in zip(tempos, tempos[1:]) if b > a]
    gop = int(statistics.median(saltos)) if saltos else round(fps * 2)
    return {"largura": s["width"], "altura": s["height"], "fps": fps, "gop": max(1, gop)}


def ssim(a: Path, b: Path) -> float:
    r = subprocess.run(["ffmpeg", "-v", "info", "-i", str(a), "-i", str(b), "-lavfi", "[0:v][1:v]ssim", "-f", "null", "-"],
                       capture_output=True, text=True)
    m = re.search(r"All:([0-9.]+)", r.stderr)
    if not m:
        raise RuntimeError(f"SSIM não calculado para {a.name}: {r.stderr[-400:]}")
    return float(m.group(1))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--crf", type=int, default=34)
    ap.add_argument("--preset", type=int, default=5)
    ap.add_argument("--so", default=None, help="só os filmes cujo caminho contém este texto")
    args = ap.parse_args()

    registro = json.loads(REGISTRO.read_text()) if REGISTRO.exists() else {}
    mapa: dict[str, str] = {}
    for caminho in filmes_usados():
        fonte = PUBLIC / caminho.lstrip("/")
        sha_fonte = sha(fonte)
        anterior = registro.get(caminho)
        pular = args.so and args.so not in caminho
        if anterior and anterior.get("fonteSha") == sha_fonte and anterior.get("crf") == args.crf and (
            anterior.get("av1") is None or (PUBLIC / anterior["av1"].lstrip("/")).exists()
        ):
            pular = True
        if pular:
            if anterior and anterior.get("av1") and anterior.get("fonteSha") == sha_fonte:
                mapa[caminho] = anterior["av1"]
            print(f"igual   {caminho}")
            continue

        info = sondar(fonte)
        with tempfile.TemporaryDirectory() as tmp:
            saida = Path(tmp) / "saida.mp4"
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-i", str(fonte), "-an", "-c:v", "libsvtav1", "-preset", str(args.preset),
                 "-crf", str(args.crf), "-g", str(info["gop"]), "-pix_fmt", "yuv420p", "-svtav1-params", "tune=0",
                 "-movflags", "+faststart", str(saida)],
                check=True)
            semelhanca = ssim(saida, fonte)
            b_fonte, b_av1 = fonte.stat().st_size, saida.stat().st_size
            reducao = 1 - b_av1 / b_fonte
            linha = f"{caminho}: {info['largura']}x{info['altura']} GOP {info['gop']}  H.264 {b_fonte/1e6:.2f} MB -> AV1 {b_av1/1e6:.2f} MB ({reducao:.0%} menor)  SSIM {semelhanca:.4f}"
            for velho in fonte.parent.glob(f"{fonte.stem}-av1-*.mp4"):
                velho.unlink()
            if semelhanca < SSIM_MINIMO or reducao < REDUCAO_MINIMA:
                print(f"RECUSADO {linha}")
                registro[caminho] = {"fonteSha": sha_fonte, "crf": args.crf, "av1": None, "ssim": round(semelhanca, 4),
                                     "bytesH264": b_fonte, "bytesAv1": b_av1}
                continue
            nome = f"{fonte.stem}-av1-{sha(saida)[:8]}.mp4"
            destino = fonte.parent / nome
            destino.write_bytes(saida.read_bytes())
            av1 = "/" + str(destino.relative_to(PUBLIC))
            mapa[caminho] = av1
            registro[caminho] = {"fonteSha": sha_fonte, "crf": args.crf, "av1": av1, "ssim": round(semelhanca, 4),
                                 "bytesH264": b_fonte, "bytesAv1": b_av1}
            print(f"ok      {linha}")

    REGISTRO.write_text(json.dumps(registro, indent=2, ensure_ascii=False) + "\n")
    linhas = "\n".join(f'  "{k}": "{v}",' for k, v in sorted(mapa.items()))
    MAPA_TS.write_text(
        "// Gerado por scripts/gerar-videos-av1.py — não edite à mão.\n"
        "// Versão AV1 de cada filme (mesma imagem, cerca de metade dos bytes). Chave: o H.264 de origem.\n"
        f"export const videosAv1: Record<string, string> = {{\n{linhas}\n}};\n")
    print(f"\n{len(mapa)} filmes com versão AV1 -> {MAPA_TS.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
