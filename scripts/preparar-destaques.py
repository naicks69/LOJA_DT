"""Prepara as fotos da vitrine de Destaques (home).

Lê os originais preservados em assets-originais/destaques/ (não os altera):
- destaque-N-armacao.webp: foto da armação (2000×2000, fundo #F0F0F0, igual ao
  dos cards). Só é enquadrada no formato do card (4:3,3) em volta da armação,
  sem redimensionar, sem mexer na cor e sem alterar o formato dos óculos.
- destaque-N-tina.jpg: a Tina usando essa armação. Vai para o site byte a byte
  (sem recompressão); o card mostra a parte de cima da foto (rosto e óculos).

Fotos guardadas em assets-originais/destaques/fora-do-site/ não entram no site.

Grava em public/media/destaques/ com o hash do conteúdo no nome (/media tem
cache de 1 ano) e gera src/data/highlight-files.ts.

Uso: python3 scripts/preparar-destaques.py
"""
import glob
import hashlib
import io
import os

from PIL import Image, ImageChops

ORIG = "assets-originais/destaques"
OUT = "public/media/destaques"
INDEX = "src/data/highlight-files.ts"
FUNDO = 240
ASPECTO = 4 / 3.3  # largura/altura da área de imagem do card


def salvar(dados: bytes, base: str, ext: str) -> str:
    h = hashlib.sha1(dados).hexdigest()[:8]
    for antigo in glob.glob(f"{OUT}/{base}-*.{ext}"):
        os.remove(antigo)
    caminho = f"{OUT}/{base}-{h}.{ext}"
    with open(caminho, "wb") as f:
        f.write(dados)
    return "/" + caminho.removeprefix("public/")


def enquadrar(im: Image.Image) -> Image.Image:
    rgb = im.convert("RGB")
    dif = ImageChops.difference(rgb, Image.new("RGB", rgb.size, (FUNDO,) * 3)).convert("L")
    x0, y0, x1, y1 = dif.point(lambda v: 255 if v > 14 else 0).getbbox()
    w, h = rgb.size
    larg = w  # a armação ocupa quase toda a largura: mantém a largura inteira
    alt = round(larg / ASPECTO)
    cy = (y0 + y1) // 2
    topo = min(max(cy - alt // 2, 0), h - alt)
    return rgb.crop((0, topo, larg, topo + alt))


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    # recomeça do zero: destaque que saiu da vitrine não deixa arquivo para trás
    for antigo in glob.glob(f"{OUT}/destaque-*"):
        os.remove(antigo)
    linhas = []
    n = 1
    while os.path.exists(f"{ORIG}/destaque-{n}-armacao.webp"):
        arm = enquadrar(Image.open(f"{ORIG}/destaque-{n}-armacao.webp"))
        buf = io.BytesIO()
        arm.save(buf, "WEBP", quality=92, method=6)
        src_arm = salvar(buf.getvalue(), f"destaque-{n}-armacao", "webp")

        with open(f"{ORIG}/destaque-{n}-tina.jpg", "rb") as f:
            tina_bytes = f.read()
        tina = Image.open(io.BytesIO(tina_bytes))
        src_tina = salvar(tina_bytes, f"destaque-{n}-tina", "jpg")

        linhas.append(
            f'  "destaque-{n:02d}": {{ frame: {{ src: "{src_arm}", width: {arm.width}, height: {arm.height} }}, '
            f'tina: {{ src: "{src_tina}", width: {tina.width}, height: {tina.height} }} }},'
        )
        print(src_arm, arm.size, "|", src_tina, tina.size)
        n += 1

    with open(INDEX, "w", encoding="utf-8") as f:
        f.write("// Gerado por scripts/preparar-destaques.py — não editar à mão.\n")
        f.write("export const highlightFiles: Record<string, { frame: { src: string; width: number; height: number }; tina: { src: string; width: number; height: number } }> = {\n")
        f.write("\n".join(linhas) + "\n};\n")


if __name__ == "__main__":
    main()
