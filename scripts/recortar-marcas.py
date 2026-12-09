"""Gera os recortes ("cantinhos") das 17 marcas a partir das fotos reais.

- Nunca altera os originais (assets-originais/fotos-marcas).
- Não redesenha nem distorce: apenas recorta (proporção 4:5) e redimensiona.
- Normaliza o fundo para #F0F0F0 aplicando um ganho linear único por foto
  (fundo 240 -> sem alteração; fundo branco 255 -> fator 0,941), para que
  todas as marcas compartilhem o mesmo fundo na vitrine.

Uso: python3 scripts/recortar-marcas.py [--preview pasta]
"""
import json, os, sys
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets-originais", "fotos-marcas")
OUT = os.path.join(ROOT, "public", "media", "marcas")
TARGET = 240
TILE = (600, 750)


def normalize(im: Image.Image) -> Image.Image:
    im = im.convert("RGB")
    bg = im.getpixel((4, 4))[0]
    if bg == TARGET:
        return im
    k = TARGET / bg
    return im.point(lambda v: min(255, round(v * k)))


def main():
    cfg = json.load(open(os.path.join(ROOT, "scripts", "recortes-marcas.json"), encoding="utf-8"))
    preview = sys.argv[sys.argv.index("--preview") + 1] if "--preview" in sys.argv else None
    os.makedirs(OUT, exist_ok=True)
    tiles = []
    for slug, c in cfg.items():
        if slug.startswith("_"):
            continue
        im = normalize(Image.open(os.path.join(SRC, c["foto"])))
        W, H = im.size
        x0, y0 = round(c["x"] * W), round(c["y"] * H)
        cw = round(c["w"] * W)
        ch = round(cw * 1.25)
        crop = im.crop((x0, y0, x0 + cw, y0 + ch))
        tile = crop.resize(TILE, Image.LANCZOS)
        if cw < TILE[0]:  # fonte de menor resolução: nitidez suave após ampliar
            tile = tile.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
        tiles.append((slug, tile, cw))
        if preview:
            continue
        tile.save(os.path.join(OUT, f"{slug}.webp"), "WEBP", quality=88, method=6)
        full = normalize(Image.open(os.path.join(SRC, c["completa"])))
        full = full.resize((1400, 1400), Image.LANCZOS) if full.size[0] > 1400 else full
        full.save(os.path.join(OUT, f"{slug}-completa.webp"), "WEBP", quality=86, method=6)
        print(f"{slug}: recorte {cw}px -> {TILE[0]}px")
    if preview:
        os.makedirs(preview, exist_ok=True)
        tw, th = 240, 300
        sheet = Image.new("RGB", (tw * 6 + 70, (th + 30) * 3 + 20), (255, 255, 255))
        from PIL import ImageDraw
        d = ImageDraw.Draw(sheet)
        for i, (slug, tile, cw) in enumerate(tiles):
            x, y = 10 + (i % 6) * (tw + 10), 10 + (i // 6) * (th + 30)
            sheet.paste(tile.resize((tw, th)), (x, y))
            d.text((x, y + th + 6), f"{slug} ({cw}px)", fill=(0, 0, 0))
        sheet.save(os.path.join(preview, "marcas.jpg"), quality=85)


if __name__ == "__main__":
    main()
