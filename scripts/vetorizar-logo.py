"""
Vetoriza o logo oficial DT LOG enviado pela DT Log em 2026-12-14
(assets-originais/identidade/DT LOG - logo oficial 02.png, de logo_dt_log_2.rar)
e grava src/components/brand/dtlog-paths.ts.

O desenho não é alterado: as curvas seguem o contorno do PNG (potrace), só
separadas em duas partes — letras "DT LOG" e o sorriso em pincel — para o site
poder pintar cada uma. Coordenadas no espaço do arquivo original (px).

Uso:  pip install potracer  &&  python3 scripts/vetorizar-logo.py
"""
from pathlib import Path

import numpy as np
import potrace
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-originais/identidade/DT LOG - logo oficial 02.png"
OUT = ROOT / "src/components/brand/dtlog-paths.ts"
SCALE = 1  # traçar ampliado não deixou mais fiel e multiplicou os pontos (o logo vai em todas as páginas)
TOLERANCE = 0.8  # simplificação das curvas (potrace opttolerance): menor = mais pontos
DECIMALS = 1  # décimo de pixel no espaço do arquivo de 1080 px
SPLIT_Y = 726  # faixa vazia entre as letras (até y=711) e o sorriso (a partir de y=740)


def coverage(img: Image.Image) -> np.ndarray:
    """Tinta = opacidade × escuridão (o arquivo é preto sobre fundo transparente)."""
    rgba = np.asarray(img.convert("RGBA")).astype(np.float32) / 255
    dark = 1 - rgba[..., :3].mean(axis=2)
    return rgba[..., 3] * dark


def trace(mask: np.ndarray, offset_y: int) -> str:
    bm = potrace.Bitmap(mask)
    curves = bm.trace(turdsize=8, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.0, opticurve=True, opttolerance=TOLERANCE)

    def pt(p) -> str:
        return f"{p.x / SCALE:.{DECIMALS}f} {p.y / SCALE + offset_y:.{DECIMALS}f}"

    parts = []
    for curve in curves:
        d = [f"M{pt(curve.start_point)}"]
        for seg in curve.segments:
            if seg.is_corner:
                d.append(f"L{pt(seg.c)}L{pt(seg.end_point)}")
            else:
                d.append(f"C{pt(seg.c1)} {pt(seg.c2)} {pt(seg.end_point)}")
        parts.append("".join(d) + "Z")
    return "".join(parts)


def main() -> None:
    img = Image.open(SRC)
    cov = coverage(img)
    ys, xs = np.where(cov > 0.5)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max(), ys.max()

    def region(top: int, bottom: int) -> tuple[str, tuple[int, int, int, int]]:
        crop = cov[top:bottom]
        big = Image.fromarray((crop * 255).astype(np.uint8)).resize((crop.shape[1] * SCALE, crop.shape[0] * SCALE), Image.BICUBIC)
        # potracer preenche os pixels "falsos": passa a tinta como False
        mask = np.asarray(big) <= 127
        ry, rx = np.where(crop > 0.5)
        return trace(mask, top), (int(rx.min()), int(ry.min()) + top, int(rx.max()), int(ry.max()) + top)

    letters, lb = region(y0 - 2, SPLIT_Y)
    smile, sb = region(SPLIT_Y, y1 + 3)

    pad = 2
    vb = f"{x0 - pad} {y0 - pad} {x1 - x0 + 1 + 2 * pad} {y1 - y0 + 1 + 2 * pad}"
    svb = f"{sb[0] - pad} {sb[1] - pad} {sb[2] - sb[0] + 1 + 2 * pad} {sb[3] - sb[1] + 1 + 2 * pad}"
    OUT.write_text(
        "/**\n"
        " * Logo oficial DT LOG vetorizado a partir do arquivo enviado pela DT Log em 2026-12-14\n"
        " * (assets-originais/identidade/DT LOG - logo oficial 02.png). Gerado por scripts/vetorizar-logo.py —\n"
        " * não editar à mão. Mesmas letras e mesma pincelada do original; coordenadas no espaço do arquivo (px).\n"
        " */\n"
        f'export const DTLOG_LETTERS = "{letters}";\n\n'
        f'export const DTLOG_SMILE = "{smile}";\n\n'
        "/** Caixa do logo inteiro (letras + sorriso). */\n"
        f'export const DTLOG_VIEWBOX = "{vb}";\n'
        "/** Caixa só do sorriso. */\n"
        f'export const DTLOG_SMILE_VIEWBOX = "{svb}";\n',
        encoding="utf-8",
    )
    print(f"{OUT.name}: letras {len(letters)} car., sorriso {len(smile)} car., viewBox {vb}, sorriso {svb}")


if __name__ == "__main__":
    main()
