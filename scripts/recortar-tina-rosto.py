"""Gera as imagens da Tina usadas em "Novidades com a Tina".

Lê o original preservado em assets-originais/tina/ (não o altera) e grava, com
fundo transparente:
- public/media/tina/tina-meio-corpo.webp  (Tina da cintura para cima, acenando)
- public/media/tina/tina-rosto.webp       (avatar redondo ao lado das falas)

Se algum recorte mudar, grave com outro nome: /media é servido com cache de 1 ano.

Uso: python3 scripts/recortar-tina-rosto.py
"""
from PIL import Image

ORIGINAL = "assets-originais/tina/tina_acenando_site01.png"  # 1024×1536, RGBA
MEIO_CORPO = "public/media/tina/tina-meio-corpo.webp"
ROSTO = "public/media/tina/tina-rosto.webp"
CAIXA_ROSTO = (240, 0, 820, 580)  # cabeça inteira, em pixels do original
LADO_ROSTO = 320

im = Image.open(ORIGINAL).convert("RGBA")
im.save(MEIO_CORPO, "WEBP", quality=90, method=6)
rosto = im.crop(CAIXA_ROSTO).resize((LADO_ROSTO, LADO_ROSTO), Image.LANCZOS)
rosto.save(ROSTO, "WEBP", quality=90, method=6)
print(MEIO_CORPO, im.size)
print(ROSTO, rosto.size)
