"""Gera os desenhos embutidos na galeria da engine.

Uso, na raiz do repositório:  python ferramentas/arte/gerar.py
Só usa a biblioteca padrão do Python; não acessa a internet nem usa IA ao rodar.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from cenarios import CENARIOS  # noqa: E402
from personagens import ELENCO, HUMORES, desenhar  # noqa: E402

ASSETS = Path(__file__).resolve().parents[2] / "src/renderer/src/assets"


def salvar(caminho: Path, w: int, h: int, corpo: str, extra: str = "") -> int:
    corpo = re.sub(r"(\d+\.\d\d)\d+", r"\1", corpo)
    texto = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"{extra}>{corpo}</svg>\n'
    caminho.write_text(texto, encoding="utf-8", newline="\n")
    return len(texto)


def main() -> None:
    total = 0
    for p in ELENCO:
        for humor in HUMORES:
            total += salvar(ASSETS / "characters" / f"{p.nome}_{humor}.svg", 600, 900, desenhar(p, humor))
    for nome, corpo in CENARIOS.items():
        total += salvar(ASSETS / "backgrounds" / f"{nome}.svg", 1600, 900, corpo(), ' preserveAspectRatio="xMidYMid slice"')
    print(f"{len(ELENCO)} personagens x {len(HUMORES)} expressões, {len(CENARIOS)} cenários, {total // 1024} KB")


if __name__ == "__main__":
    main()
