"""Desenha o ícone do aplicativo (ADR-0056): um balão de fala com carinha.

Grava build/icon.{png,ico,icns} e resources/icon.png.
Precisa do Pillow: pip install pillow
Uso: python ferramentas/arte/icone.py
"""
from math import cos, pi, sin
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parents[2]
ROSA, ROSA_CLARO, SOMBRA = "#f79ebd", "#fcc3d6", "#ea7ea4"
LACO, NO, BOCHECHA, TINTA = "#e4577f", "#c93f68", "#ffb3c9", "#6b3348"


def desenhar(lado: int) -> Image.Image:
    """Desenha grande e reduz. Até 32 px, só o balão e um rosto maior."""
    pequeno = lado <= 32
    n = max(lado * 8, 1024)
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def p(*v: float) -> list[float]:
        return [x * n / 100 for x in v]

    def bola(x: float, y: float, rx: float, ry: float, cor: str) -> None:
        d.ellipse(p(x - rx, y - ry, x + rx, y + ry), fill=cor)

    def linha(pontos: list[tuple[float, float]], largura: float, cor: str) -> None:
        for x, y in pontos:
            bola(x, y, largura / 2, largura / 2, cor)

    def coracao(cx: float, cy: float, r: float, cor: str) -> None:
        pontos = []
        for i in range(120):
            t = 2 * pi * i / 120
            x = 16 * sin(t) ** 3
            y = -(13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t))
            pontos.append(tuple(p(cx + x * r / 16, cy + y * r / 16)))
        d.polygon(pontos, fill=cor)

    d.rounded_rectangle(p(2, 2, 98, 98), n * 0.25, fill=ROSA)
    if not pequeno:
        coracao(16, 24, 5, ROSA_CLARO)
        coracao(84, 83, 6, ROSA_CLARO)
        coracao(68, 90, 3, ROSA_CLARO)

    def balao(dy: float, cor: str) -> None:
        d.rounded_rectangle(p(13, 23 + dy, 87, 75 + dy), n * 0.25, fill=cor)
        # A pontinha, arredondada.
        for i in range(101):
            t = i / 100
            bola(37 - 7 * t, 69 + dy + 17 * t, 9 - 7 * t, 9 - 7 * t, cor)

    if not pequeno:
        balao(4, SOMBRA)
    balao(0, "#ffffff")

    # O rosto.
    if pequeno:
        for x in (35, 65):
            bola(x, 48, 6, 7.5, TINTA)
        sorriso, grossura = 7, 5
        for x in (23, 77):
            bola(x, 59, 6, 4.5, BOCHECHA)
    else:
        for x in (35, 65):
            bola(x, 48, 5.2, 7, TINTA)
            bola(x + 1.7, 45, 1.9, 2.2, "#ffffff")
            bola(x - 1.6, 51.4, 1, 1.1, "#ffffff")
        sorriso, grossura = 5, 2.4
        for x in (25, 75):
            bola(x, 58, 6, 3.8, BOCHECHA)
    linha(
        [(50 + sorriso * cos(a), 54 + sorriso * 0.8 * sin(a)) for a in (pi * i / 100 for i in range(101))],
        grossura,
        TINTA,
    )

    # O laço, no canto do balão.
    laco = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(laco)
    cx, cy = 71, 24
    k = 1.25 if pequeno else 1
    for s in (-1, 1):
        d.polygon(p(cx, cy, cx + s * 11 * k, cy - 8 * k, cx + s * 11 * k, cy + 8 * k), fill=LACO)
        bola(cx + s * 11 * k, cy - 3.6 * k, 4.6 * k, 4.6 * k, LACO)
        bola(cx + s * 11 * k, cy + 3.6 * k, 4.6 * k, 4.6 * k, LACO)
    bola(cx, cy, 4.6 * k, 5.2 * k, NO)
    img.alpha_composite(laco.rotate(-14, center=tuple(p(cx, cy)), resample=Image.BICUBIC))

    return img.resize((lado, lado), Image.LANCZOS)


if __name__ == "__main__":
    for caminho in ("build/icon.png", "resources/icon.png"):
        desenhar(512).save(RAIZ / caminho, optimize=True)
    lados = [16, 24, 32, 48, 64, 128, 256]
    imagens = [desenhar(lado) for lado in lados]
    imagens[-1].save(
        RAIZ / "build/icon.ico", sizes=[(x, x) for x in lados], append_images=imagens[:-1]
    )
    desenhar(1024).save(RAIZ / "build/icon.icns")
