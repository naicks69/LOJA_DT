#!/usr/bin/env python3
"""
Gera, para cada foto em public/media, versões WebP prontas em algumas larguras.

Por quê: o next/image otimizava a foto no servidor na hora do pedido (AVIF). No
Render isso levava de 6 a 13 segundos por foto ainda não pedida — e chegava a
derrubar o servidor —, então a foto aparecia muito depois da página. Com as
versões prontas, o navegador baixa um arquivo estático (cache de um ano) e a foto
aparece na hora. O loader em src/lib/image-loader.ts escolhe a versão certa.

- Os arquivos de public/media não são alterados; as versões ficam em _v/ dentro
  da mesma pasta, com hash do conteúdo no nome (o cache de /media é imutável).
- Larguras: 96, 256, 384, 640, 1080 e 1600 px, só as menores que o original.
  Fotos JPG/PNG ganham também uma versão WebP no tamanho original.
- PNG (logos, com transparência) vira WebP sem perda; o resto, WebP qualidade 82.
- AVIF (docs/PERFORMANCE.md): as fotos com perda ganham também versões AVIF nas mesmas
  larguras (e no tamanho original). A qualidade do AVIF é escolhida foto a foto: a menor
  que fica tão fiel ao original quanto a WebP (SSIM, comparação quadro a quadro dos
  pixels) e ainda menor que ela. Se nenhuma serve, aquela largura fica só em WebP. Mesmas
  dimensões e enquadramento: nada é recortado, esticado ou retocado.
- Rodar de novo apaga as versões antigas e recria tudo (resultado idêntico).

Uso: python3 scripts/gerar-variantes-imagens.py
"""
from __future__ import annotations

import hashlib
import io
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / "public" / "media"
OUT_TS = ROOT / "src" / "data" / "image-variants.ts"

WIDTHS = (96, 256, 384, 640, 1080, 1600)
EXTS = {".jpg", ".jpeg", ".png", ".webp"}
# Pastas de imagens que não passam pelo next/image (ex.: quadros do teste virtual da lente,
# desenhados direto num canvas): ficam de fora.
# Pastas ignoradas (início do caminho dentro de public/media): os quadros do teste virtual da lente e as
# imagens de compartilhamento (og/), que vão como JPG original para as redes sociais e não aparecem no site.
SKIP = ("fotossensivel/teste/", "og/")
QUALITY = 82
# Qualidades de AVIF tentadas, da mais leve para a mais pesada; tolerância de semelhança em relação à WebP.
AVIF_QUALIDADES = (52, 60, 68, 76, 84)
AVIF_TOLERANCIA = 0.002
AVIF_VELOCIDADE = 4  # 0 = mais lento e menor; 10 = mais rápido


def luminancia(im: Image.Image) -> np.ndarray:
    """Pixels em tons de cinza (transparência sobre cinza médio), para comparar versões."""
    if im.mode == "RGBA":
        fundo = Image.new("RGBA", im.size, (128, 128, 128, 255))
        im = Image.alpha_composite(fundo, im)
    return np.asarray(im.convert("L"), dtype=np.float64)


def _media_movel(a: np.ndarray, k: int = 7) -> np.ndarray:
    c = np.pad(a, ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)


def ssim(a: np.ndarray, b: np.ndarray) -> float:
    """SSIM (janela 7x7): 1 = idênticas."""
    c1, c2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    ma, mb = _media_movel(a), _media_movel(b)
    va = _media_movel(a * a) - ma * ma
    vb = _media_movel(b * b) - mb * mb
    cov = _media_movel(a * b) - ma * mb
    s = ((2 * ma * mb + c1) * (2 * cov + c2)) / ((ma * ma + mb * mb + c1) * (va + vb + c2))
    return float(s.mean())


def decodificar(data: bytes) -> Image.Image:
    with Image.open(io.BytesIO(data)) as d:
        d.load()
        return d.convert("RGBA" if d.mode in ("RGBA", "LA") else "RGB")


def avif_equivalente(frame: Image.Image, webp: bytes) -> bytes | None:
    """A menor AVIF tão fiel ao `frame` quanto a WebP dada, e menor que ela; None se não houver."""
    ref = luminancia(frame)
    alvo = ssim(ref, luminancia(decodificar(webp))) - AVIF_TOLERANCIA
    for q in AVIF_QUALIDADES:
        buf = io.BytesIO()
        frame.save(buf, "AVIF", quality=q, speed=AVIF_VELOCIDADE)
        data = buf.getvalue()
        if len(data) >= len(webp):
            return None  # já não compensa: qualidades maiores só aumentam o arquivo
        if ssim(ref, luminancia(decodificar(data))) >= alvo:
            return data
    return None


def encode(im: Image.Image, lossless: bool) -> bytes:
    buf = io.BytesIO()
    if lossless:
        im.save(buf, "WEBP", lossless=True, quality=100, method=6)
    else:
        im.save(buf, "WEBP", quality=QUALITY, method=6)
    return buf.getvalue()


def main() -> int:
    for old in sorted(MEDIA.rglob("_v")):
        if old.is_dir():
            shutil.rmtree(old)

    sources = sorted(
        p
        for p in MEDIA.rglob("*")
        if p.is_file()
        and p.suffix.lower() in EXTS
        and "_v" not in p.parts
        and not p.relative_to(MEDIA).as_posix().startswith(SKIP)
    )
    manifest: dict[str, list[tuple[int, str]]] = {}
    manifest_avif: dict[str, list[tuple[int, str]]] = {}
    total_in = total_out = total_avif = total_webp_par = 0

    for src in sources:
        with Image.open(src) as opened:
            im = ImageOps.exif_transpose(opened)
            im.load()
        has_alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
        im = im.convert("RGBA" if has_alpha else "RGB")
        w0, h0 = im.size
        lossless = src.suffix.lower() == ".png"
        widths = [w for w in WIDTHS if w < w0]
        if src.suffix.lower() != ".webp":
            widths.append(w0)  # versão WebP no tamanho original

        out_dir = src.parent / "_v"
        entries: list[tuple[int, str]] = []
        avif_entries: list[tuple[int, str]] = []
        larguras_avif = widths + ([w0] if src.suffix.lower() == ".webp" else [])
        for w in sorted(set(larguras_avif)):
            h = max(1, round(h0 * w / w0))
            frame = im if w == w0 else im.resize((w, h), Image.Resampling.LANCZOS)
            webp = None
            if w in widths:
                data = encode(frame, lossless)
                if not (w == w0 and len(data) >= src.stat().st_size):  # senão o original já é menor
                    digest = hashlib.sha1(data).hexdigest()[:8]
                    out_dir.mkdir(exist_ok=True)
                    (out_dir / f"{src.stem}-{w}-{digest}.webp").write_bytes(data)
                    entries.append((w, digest))
                    total_out += len(data)
                    webp = data
            if webp is None and w == w0:
                webp = src.read_bytes()  # o que o site serve nessa largura é o próprio original
            if lossless or webp is None:
                continue  # logos sem perda ficam só em WebP
            avif = avif_equivalente(frame, webp)
            if avif:
                digest = hashlib.sha1(avif).hexdigest()[:8]
                out_dir.mkdir(exist_ok=True)
                (out_dir / f"{src.stem}-{w}-{digest}.avif").write_bytes(avif)
                avif_entries.append((w, digest))
                total_avif += len(avif)
                total_webp_par += len(webp)
        if avif_entries:
            manifest_avif["/" + src.relative_to(ROOT / "public").as_posix()] = avif_entries

        if entries:
            url = "/" + src.relative_to(ROOT / "public").as_posix()
            manifest[url] = entries
            total_in += src.stat().st_size
            avif_txt = ", ".join(str(w) for w, _ in avif_entries) or "nenhuma"
            print(f"{url}: {w0}px -> {', '.join(str(w) for w, _ in entries)} | AVIF: {avif_txt}")

    lines = [
        "// Gerado por scripts/gerar-variantes-imagens.py — não editar à mão.",
        "/**",
        " * Para cada foto de /media: as versões WebP prontas, [largura, hash], da menor",
        " * para a maior. O arquivo fica em <pasta>/_v/<nome>-<largura>-<hash>.webp.",
        " */",
        "export const imageVariants: Record<string, ReadonlyArray<readonly [number, string]>> = {",
    ]
    for url, entries in manifest.items():
        items = ", ".join(f'[{w}, "{d}"]' for w, d in entries)
        lines.append(f'  "{url}": [{items}],')
    lines.append("};")
    lines += [
        "",
        "/**",
        " * Versões AVIF prontas, [largura, hash], da menor para a maior: <pasta>/_v/<nome>-<largura>-<hash>.avif.",
        " * Só larguras em que a AVIF é tão fiel quanto a WebP e menor que ela (docs/PERFORMANCE.md).",
        " */",
        "export const imageVariantsAvif: Record<string, ReadonlyArray<readonly [number, string]>> = {",
    ]
    for url, entries in manifest_avif.items():
        items = ", ".join(f'[{w}, "{d}"]' for w, d in entries)
        lines.append(f'  "{url}": [{items}],')
    lines.append("};")
    OUT_TS.write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(f"\n{len(manifest)} fotos, {sum(len(e) for e in manifest.values())} versões, {total_out / 1024:.0f} KB gerados")
    if total_webp_par:
        print(f"AVIF: {sum(len(e) for e in manifest_avif.values())} versões, {total_avif / 1024:.0f} KB "
              f"(as WebP equivalentes somam {total_webp_par / 1024:.0f} KB: {1 - total_avif / total_webp_par:.0%} menos)")
    print(f"Manifesto: {OUT_TS.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
