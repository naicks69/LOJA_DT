"""Gera os recortes ("cantinhos") das 17 marcas a partir das fotos reais.

Padrão único, como a vitrine "Shop by color" usada de referência: todas as
marcas aparecem do mesmo jeito — o canto esquerdo da frente da armação, visto
de frente, com a mesma altura no quadro (o canto encostado à esquerda, o topo a
19% do quadro e a base da frente logo abaixo da borda de baixo, a 110%: a lente
sai pela direita e por baixo na mesma altura em todas as marcas).

- Nunca altera os originais (assets-originais/fotos-marcas).
- Não redesenha nem distorce: apenas recorta (proporção 4:5) e redimensiona
  com a mesma escala nos dois eixos.
- Escala (padrão de altura, desde 2026-12-17, a pedido da DT Log): a altura da
  frente, medida na própria foto (caixa da armação sobre o fundo), ocupa sempre
  de TOP a BASE da altura do quadro. Antes a escala seguia a largura da frente
  (35%), e as armações mais altas ou mais baixas terminavam em alturas diferentes.
  Nos clip-ons fotografados de frente, o clip fica erguido acima da armação: o
  topo do clip vai na linha de cima e a base da armação logo abaixo da borda, então
  o clip e a armação aparecem juntos (pedido de 2026-12-10).
- Resolução: o recorte sai com os pixels reais da foto quando eles passam de
  600 px de largura. Abaixo disso (cerca de 520–590 px nas fotos de 2000 px e
  260–310 px nas de 1080 px) o recorte é levado a 600 px com Lanczos e uma
  nitidez leve; as fotos de 1080 px estão listadas no relatório para troca por
  fotos maiores.
- Fundo: normalizado para #F0F0F0 (o mesmo da seção) com um ganho linear
  único por foto (fundo 240 -> sem alteração; fundo branco 255 -> 0,941).

Uso: python3 scripts/recortar-marcas.py [--preview pasta]
"""
import glob, hashlib, io, json, os, re, sys
from PIL import Image, ImageChops, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets-originais", "fotos-marcas")
OUT = os.path.join(ROOT, "public", "media", "marcas")
OUT_TILES = os.path.join(OUT, "cantos")
TARGET = 240
LEFT = 0.03  # folga à esquerda do canto, em fração da largura do quadro
TOP = 0.19  # posição do topo da armação, em fração da altura do quadro
BASE = 1.10  # posição da base da frente da armação (passa da borda de baixo)
MIN_W = 600


def normalize(im: Image.Image) -> Image.Image:
    im = im.convert("RGB")
    bg = im.getpixel((4, 4))[0]
    if bg == TARGET:
        return im
    k = TARGET / bg
    return im.point(lambda v: min(255, round(v * k)))


def frame_box(im: Image.Image):
    """Caixa da armação: tudo o que difere do fundo em mais de 14 níveis."""
    diff = ImageChops.difference(im, Image.new("RGB", im.size, (TARGET,) * 3))
    return diff.convert("L").point(lambda v: 255 if v > 14 else 0).getbbox()


def tile_for(c: dict):
    im = normalize(Image.open(os.path.join(SRC, c["foto"])))
    x0, y0, _, y1 = frame_box(im)
    ch = (y1 - y0) / (BASE - TOP)
    cw = ch / 1.25
    left = x0 - LEFT * cw
    top = y0 - TOP * ch
    box = tuple(round(v) for v in (left, top, left + cw, top + ch))
    crop = im.crop(box)
    w = round(cw)
    if w >= MIN_W:
        w -= w % 2
        tile = crop.resize((w, round(w * 1.25)), Image.LANCZOS)
        tile = tile.filter(ImageFilter.UnsharpMask(radius=0.8, percent=40, threshold=2))
    else:
        tile = crop.resize((MIN_W, round(MIN_W * 1.25)), Image.LANCZOS)
        tile = tile.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
    return tile, round(cw)


def save_hashed(im: Image.Image, folder: str, base: str, quality: int) -> str:
    """Salva com um hash do conteúdo no nome e apaga as versões anteriores.

    /media é servido com cache de 1 ano (imutável): um arquivo novo precisa de
    nome novo, senão quem já visitou o site continua vendo a imagem antiga.
    """
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=quality, method=6)
    data = buf.getvalue()
    name = f"{base}-{hashlib.sha1(data).hexdigest()[:8]}.webp"
    for old in glob.glob(os.path.join(folder, f"{glob.escape(base)}*.webp")):
        rest = os.path.basename(old)[len(base):]
        if re.fullmatch(r"(-[0-9a-f]{8})?\.webp", rest) and os.path.basename(old) != name:
            os.remove(old)
    with open(os.path.join(folder, name), "wb") as f:
        f.write(data)
    return name


def write_index(files: dict) -> None:
    lines = [
        "// Gerado por scripts/recortar-marcas.py — não editar à mão.",
        "// O nome de cada arquivo leva um hash do conteúdo: /media tem cache de 1 ano,",
        "// então uma foto nova ganha um endereço novo e aparece para todos na hora.",
        'import type { BrandSlug } from "@/types/catalog";',
        "",
        "export const brandFiles: Record<BrandSlug, { tile: string; photo: string }> = {",
    ]
    for slug, f in files.items():
        lines.append(f'  "{slug}": {{ tile: "{f["tile"]}", photo: "{f["photo"]}" }},')
    lines.append("};")
    with open(os.path.join(ROOT, "src", "data", "brand-files.ts"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")


def main():
    cfg = json.load(open(os.path.join(ROOT, "scripts", "recortes-marcas.json"), encoding="utf-8"))
    preview = sys.argv[sys.argv.index("--preview") + 1] if "--preview" in sys.argv else None
    os.makedirs(OUT_TILES, exist_ok=True)
    tiles = []
    files = {}
    for slug, c in cfg.items():
        if slug.startswith("_"):
            continue
        tile, native = tile_for(c)
        tiles.append((slug, tile, native))
        print(f"{slug}: {tile.size[0]}x{tile.size[1]} (pixels reais da foto: {native} de largura)")
        if preview:
            continue
        full = normalize(Image.open(os.path.join(SRC, c["completa"])))
        full = full.resize((1400, 1400), Image.LANCZOS) if full.size[0] > 1400 else full
        files[slug] = {
            "tile": "/media/marcas/cantos/" + save_hashed(tile, OUT_TILES, slug, 92),
            "photo": "/media/marcas/" + save_hashed(full, OUT, f"{slug}-completa", 86),
        }
    if not preview:
        write_index(files)
    if preview:
        from PIL import ImageDraw

        os.makedirs(preview, exist_ok=True)
        tw, th, cols = 236, 295, 9
        rows = (len(tiles) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * (tw + 12) + 12, rows * (th + 12) + 12), (TARGET,) * 3)
        d = ImageDraw.Draw(sheet)
        for i, (slug, tile, native) in enumerate(tiles):
            x, y = 12 + (i % cols) * (tw + 12), 12 + (i // cols) * (th + 12)
            sheet.paste(tile.resize((tw, th), Image.LANCZOS), (x, y))
            cy = y + th * 0.89 - 20
            d.rounded_rectangle((x + tw / 2 - 62, cy - 20, x + tw / 2 + 62, cy + 20), radius=20, fill=(255, 255, 255))
            d.text((x + tw / 2, cy), slug, fill=(0, 0, 0), anchor="mm")
            d.text((x + 8, y + 8), f"{native}px", fill=(150, 150, 150))
        sheet.save(os.path.join(preview, "marcas.jpg"), quality=90)


if __name__ == "__main__":
    main()
