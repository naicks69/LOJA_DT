"""Publica os logos dos fornecedores homologados (página /fornecedores).

Lê os originais preservados em assets-originais/fornecedores/ (não os altera) e os
copia byte a byte para public/media/fornecedores/, com o hash do conteúdo no nome
(/media tem cache de 1 ano). Nada é redesenhado, recolorido ou redimensionado.
Gera src/data/supplier-logos.ts com caminho, largura e altura de cada logo.

Origem dos arquivos (baixados em 2026-12-11, dos sites oficiais):
- luxottica-essilorluxottica.svg  www.essilorluxottica.com (luxottica.com redireciona para lá);
                                  arquivo "Logo EssilorLuxottica.svg" do Wikimedia Commons
- robsol.webp                     www.robsol.com.br (logo do cabeçalho)
- marchon.svg                     www.marchon.com (logo do rodapé)
- hb.png                          www.hb.com.br (logo do cabeçalho)
- go-eyewear.png                  goeyewear.com.br (logo do cabeçalho)
- safilo.svg                      www.safilogroup.com/Safilo.svg

Uso: python3 scripts/preparar-fornecedores.py
"""
import glob
import hashlib
import os
import re

from PIL import Image

ORIG = "assets-originais/fornecedores"
OUT = "public/media/fornecedores"
INDEX = "src/data/supplier-logos.ts"


def medidas(caminho: str) -> tuple[float, float]:
    if caminho.endswith(".svg"):
        texto = open(caminho, encoding="utf-8").read()
        vb = re.search(r'viewBox="\s*[\d.]+[\s,]+[\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)', texto)
        return float(vb.group(1)), float(vb.group(2))
    with Image.open(caminho) as im:
        return im.size


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    for antigo in glob.glob(f"{OUT}/*"):
        os.remove(antigo)
    linhas = []
    for caminho in sorted(glob.glob(f"{ORIG}/*")):
        base, ext = os.path.splitext(os.path.basename(caminho))
        dados = open(caminho, "rb").read()
        h = hashlib.sha1(dados).hexdigest()[:8]
        destino = f"{OUT}/{base}-{h}{ext}"
        with open(destino, "wb") as f:
            f.write(dados)
        w, a = medidas(caminho)
        src = "/" + destino.removeprefix("public/")
        linhas.append(f'  "{base}": {{ src: "{src}", width: {round(w)}, height: {round(a)} }},')
    with open(INDEX, "w", encoding="utf-8") as f:
        f.write("// Gerado por scripts/preparar-fornecedores.py — não edite à mão.\n")
        f.write("export const supplierLogos = {\n" + "\n".join(linhas) + "\n} as const;\n")
    print("\n".join(linhas))


if __name__ == "__main__":
    main()
