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
- Rodar de novo apaga as versões antigas e recria tudo (resultado idêntico).

Uso: python3 scripts/gerar-variantes-imagens.py
"""
from __future__ import annotations

import hashlib
import io
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / "public" / "media"
OUT_TS = ROOT / "src" / "data" / "image-variants.ts"

WIDTHS = (96, 256, 384, 640, 1080, 1600)
EXTS = {".jpg", ".jpeg", ".png", ".webp"}
# Pastas de imagens que não passam pelo next/image (ex.: quadros do teste virtual da lente,
# desenhados direto num canvas): ficam de fora.
SKIP = ("fotossensivel/teste/",)
QUALITY = 82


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
        and not any(skip in p.relative_to(MEDIA).as_posix() for skip in SKIP)
    )
    manifest: dict[str, list[tuple[int, str]]] = {}
    total_in = total_out = 0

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
        for w in widths:
            h = max(1, round(h0 * w / w0))
            frame = im if w == w0 else im.resize((w, h), Image.Resampling.LANCZOS)
            data = encode(frame, lossless)
            if w == w0 and len(data) >= src.stat().st_size:
                continue  # não vale a pena: o original já é menor
            digest = hashlib.sha1(data).hexdigest()[:8]
            out_dir.mkdir(exist_ok=True)
            (out_dir / f"{src.stem}-{w}-{digest}.webp").write_bytes(data)
            entries.append((w, digest))
            total_out += len(data)

        if entries:
            url = "/" + src.relative_to(ROOT / "public").as_posix()
            manifest[url] = entries
            total_in += src.stat().st_size
            print(f"{url}: {w0}px -> {', '.join(str(w) for w, _ in entries)}")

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
    OUT_TS.write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(f"\n{len(manifest)} fotos, {sum(len(e) for e in manifest.values())} versões, {total_out / 1024:.0f} KB gerados")
    print(f"Manifesto: {OUT_TS.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
