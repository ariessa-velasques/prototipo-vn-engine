"""Gera as músicas e os efeitos sonoros embutidos na engine (ADR-0046).

Uso, na raiz do repositório:  python ferramentas/som/gerar.py
Precisa de numpy e do ffmpeg no PATH. Tudo é sintetizado aqui, a partir das
partituras abaixo: não há gravação de terceiros, internet nem IA ao rodar.

Cada música fecha em laço exato: o que ainda soa no fim (notas e eco) é
somado ao começo, então ela recomeça sem corte.
"""
from __future__ import annotations

import subprocess
from pathlib import Path

import numpy as np

SR = 48000
SAIDA = Path(__file__).resolve().parents[2] / "src/renderer/src/assets/sounds"
SORTE = np.random.default_rng(7)

NOTAS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def hz(nota: str) -> float:
    """'A4' -> 440; aceita '#' e 'b' ('Bb3')."""
    semitom = NOTAS[nota[0]] + nota.count("#") - nota[1:].count("b")
    return 440 * 2 ** ((semitom + 12 * (int(nota[-1]) + 1) - 69) / 12)


# ---------------------------------------------------------------- instrumentos


def _t(dur: float) -> np.ndarray:
    return np.arange(int(dur * SR)) / SR


def _bordas(som: np.ndarray, entrada: float, saida: float) -> np.ndarray:
    e, s = max(1, int(entrada * SR)), max(1, int(saida * SR))
    som[:e] *= np.sin(np.linspace(0, np.pi / 2, e)) ** 2
    som[-s:] *= np.cos(np.linspace(0, np.pi / 2, s)) ** 2
    return som


def piano(f: float, dur: float) -> np.ndarray:
    """Piano elétrico macio: parciais que somem mais rápido quanto mais agudos."""
    t = _t(dur + 1.6)
    som = np.zeros_like(t)
    for n, peso in enumerate((1, 0.42, 0.2, 0.09, 0.045, 0.02), 1):
        if f * n > 9000:
            break
        inarmonico = f * n * (1 + 0.0002 * n * n)
        som += peso * np.sin(2 * np.pi * inarmonico * t) * np.exp(-t * (0.9 + 0.75 * n) * (f / 330) ** 0.35)
    abafa = np.where(t > dur, np.exp(-(t - dur) * 5), 1)
    return _bordas(som * abafa, 0.004, 0.05)


def caixinha(f: float, dur: float) -> np.ndarray:
    """Caixinha de música: sino curto por modulação de frequência."""
    t = _t(2.2)
    mod = np.sin(2 * np.pi * f * 3.01 * t) * 0.9 * np.exp(-t * 7)
    return _bordas(np.sin(2 * np.pi * f * t + mod) * np.exp(-t * 2.6), 0.002, 0.1)


def cordas(f: float, dur: float) -> np.ndarray:
    """Colchão de cordas: vozes levemente desafinadas, sem brilho."""
    t = _t(dur + 0.9)
    som = np.zeros_like(t)
    for desvio in (-0.0035, 0.0, 0.004):
        fase = SORTE.uniform(0, 2 * np.pi)
        vibrato = 0.0018 * np.sin(2 * np.pi * 4.6 * t + fase)
        ang = 2 * np.pi * np.cumsum(f * (1 + desvio + vibrato)) / SR + fase
        for n in range(1, 9):
            if f * n > 5000:
                break
            som += np.sin(n * ang) / n**1.75
    return _bordas(som / 3, 0.55, 0.9)


def baixo(f: float, dur: float) -> np.ndarray:
    t = _t(dur + 0.15)
    som = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)
    return _bordas(som * np.exp(-t * 0.9), 0.012, 0.15)


def flauta(f: float, dur: float) -> np.ndarray:
    t = _t(dur + 0.12)
    vib = np.clip(t - 0.25, 0, 0.4) * 0.012 * np.sin(2 * np.pi * 5.1 * t)
    ang = 2 * np.pi * np.cumsum(f * (1 + vib)) / SR
    som = np.sin(ang) + 0.22 * np.sin(2 * ang) + 0.07 * np.sin(3 * ang)
    return _bordas(som, 0.07, 0.12)


def pizzicato(f: float, dur: float) -> np.ndarray:
    t = _t(0.5)
    som = sum(np.sin(2 * np.pi * f * n * t) / n**1.4 * np.exp(-t * (7 + 5 * n)) for n in range(1, 7))
    return _bordas(som, 0.002, 0.08)


def chocalho(_f: float, dur: float) -> np.ndarray:
    t = _t(0.09)
    ruido = np.diff(SORTE.standard_normal(len(t) + 2), 2)
    return _bordas(ruido * np.exp(-t * 55) * 0.25, 0.003, 0.02)


def bumbo(_f: float, dur: float) -> np.ndarray:
    t = _t(0.32)
    return _bordas(np.sin(2 * np.pi * np.cumsum(48 + 70 * np.exp(-t * 38)) / SR) * np.exp(-t * 11), 0.002, 0.05)


# ------------------------------------------------------------------ partituras


class Musica:
    """Compassos de `tempos` batidas; as notas entram em batidas."""

    def __init__(self, nome: str, bpm: float, tempos: int, compassos: int, eco: float = 0.28):
        self.nome, self.batida, self.tempos, self.eco = nome, 60 / bpm, tempos, eco
        self.mix = np.zeros((int(round(compassos * tempos * self.batida * SR)), 2))

    def nota(self, inst, nota: str, quando: float, dur: float, vol: float, lado: float = 0.0) -> None:
        som = inst(hz(nota), dur * self.batida) * vol
        onde = (int(quando * self.batida * SR) + np.arange(len(som))) % len(self.mix)
        ang = (lado + 1) * np.pi / 4
        np.add.at(self.mix[:, 0], onde, som * np.cos(ang))
        np.add.at(self.mix[:, 1], onde, som * np.sin(ang))

    def melodia(self, inst, texto: str, vol: float, lado: float = 0.0, comeco: float = 0.0) -> None:
        """'E5:1 G5:.5 -:2' = nota:duração, com '-' de pausa."""
        t = comeco
        for item in texto.split():
            nota, dur = item.split(":")
            if nota != "-":
                # Toque humano: força e tempo variam um pouco.
                v = vol * SORTE.uniform(0.88, 1.06)
                self.nota(inst, nota, max(0, t + SORTE.uniform(-0.012, 0.012)), float(dur), v, lado)
            t += float(dur)

    def pronta(self) -> np.ndarray:
        n = len(self.mix)
        t = np.arange(int(2.4 * SR)) / SR
        saida = self.mix.copy()
        for canal in range(2):
            ir = SORTE.standard_normal(len(t)) * np.exp(-t * 3.1)
            ir[: int(0.012 * SR)] = 0
            esp = np.fft.rfft(ir, n)
            freq = np.fft.rfftfreq(n, 1 / SR)
            esp *= 1 / (1 + (freq / 2600) ** 2) * (freq / (freq + 160))
            ir_n = np.sqrt(np.sum(np.fft.irfft(esp, n) ** 2))
            saida[:, canal] += self.eco * np.fft.irfft(np.fft.rfft(self.mix[:, canal]) * esp, n) / ir_n
        return saida


ACORDES = {
    "C": "C3 E3 G3 B3", "Am": "A2 C3 E3 G3", "F": "F2 A2 C3 E3", "G": "G2 B2 D3 E3",
    "Dm": "D3 F3 A3 C4", "Em": "E3 G3 B3 D4", "Bb": "Bb2 D3 F3 A3", "Gm": "G2 Bb2 D3 F3",
    "A7": "A2 C#3 E3 G3", "E7": "E3 G#3 B3 D4", "Fm": "F2 Ab2 C3 E3", "D": "D3 F#3 A3 C#4",
    "Bm": "B2 D3 F#3 A3", "Eb": "Eb3 G3 Bb3 D4", "Cm": "C3 Eb3 G3 Bb3", "Ab": "Ab2 C3 Eb3 G3",
}


def oitava(nota: str, n: int) -> str:
    return nota[:-1] + str(int(nota[-1]) + n)


def dia_tranquilo() -> Musica:
    m = Musica("dia-tranquilo", 84, 4, 16)
    for i, ac in enumerate("C Em F G C Am Dm G F G Em Am Dm G C C".split()):
        notas, c = ACORDES[ac].split(), i * 4
        m.nota(baixo, oitava(notas[0], -1) if int(notas[0][-1]) > 2 else notas[0], c, 3.6, 0.32)
        for k, p in enumerate((0, 2, 1, 3, 2, 1, 3, 2)):
            m.nota(piano, oitava(notas[p], 1), c + k / 2, 0.9, 0.13 + 0.03 * (k % 4 == 0), -0.3 + 0.08 * p)
        for nota in notas[1:]:
            m.nota(cordas, nota, c, 4, 0.035, 0.35)
    m.melodia(piano, "E5:1.5 D5:.5 C5:1 G4:1 B4:2 -:1 G4:1 A4:1 C5:1 E5:1 D5:1 D5:3 -:1 "
                     "E5:1.5 G5:.5 E5:1 D5:1 C5:2 E5:1 C5:1 D5:1.5 F5:.5 E5:1 D5:1 B4:3 -:1 "
                     "A4:1 C5:1 F5:1.5 E5:.5 D5:2 B4:1 G4:1 G5:1.5 E5:.5 B4:1 E5:1 C5:3 E5:1 "
                     "F5:1 E5:1 D5:1 A4:1 B4:2 D5:2 C5:4 -:4", 0.27, 0.12)
    return m


def passeio() -> Musica:
    m = Musica("passeio", 112, 4, 16, 0.2)
    for i, ac in enumerate("F C Dm Bb F C Bb C Dm Am Bb F Gm C F F".split()):
        notas, c = ACORDES[ac].split(), i * 4
        raiz = notas[0] if notas[0][-1] == "2" else oitava(notas[0], -1)
        m.nota(baixo, raiz, c, 1.2, 0.34)
        m.nota(baixo, raiz, c + 2.5, 0.9, 0.26)
        for b in (0.5, 1.5, 2.5, 3.5):
            for k, nota in enumerate(notas[1:]):
                m.nota(pizzicato, oitava(nota, 1), c + b, 0.4, 0.14, -0.4 + 0.3 * k)
        for b in range(8):
            m.nota(chocalho, "C4", c + b / 2, 0.1, 0.22 if b % 2 else 0.12, 0.45)
        m.nota(bumbo, "C2", c, 0.2, 0.22)
        m.nota(bumbo, "C2", c + 2, 0.2, 0.16)
    m.melodia(flauta, "C5:.5 F5:.5 A5:1 G5:.5 F5:.5 A5:1 G5:1.5 E5:.5 C5:2 D5:.5 F5:.5 A5:1 G5:.5 F5:.5 D5:1 F5:3 -:1 "
                      "C5:.5 F5:.5 A5:1 C6:1 A5:1 G5:1.5 A5:.5 G5:1 E5:1 D5:1 F5:1 Bb5:1 A5:1 G5:3 -:1 "
                      "A5:1.5 G5:.5 F5:1 D5:1 E5:1 C5:1 E5:2 D5:1 F5:1 Bb5:1 F5:1 A5:2 C5:2 "
                      "Bb5:1 A5:1 G5:1 D5:1 E5:1 G5:1 C5:2 F5:3 -:5", 0.135, 0.05)
    m.melodia(caixinha, "-:32 F5:2 A5:2 C5:2 E5:2 D5:2 F5:2 A5:2 F5:2 G5:2 Bb5:2 G5:2 E5:2 F5:2 A5:2 F5:4", 0.09, -0.35)
    return m


def saudade() -> Musica:
    m = Musica("saudade", 66, 3, 16, 0.4)
    for i, ac in enumerate("Am F C G Am F Dm E7 F G C Am Dm E7 Am Am".split()):
        notas, c = ACORDES[ac].split(), i * 3
        for k, p in enumerate((0, 1, 2, 3, 2, 1)):
            m.nota(piano, notas[p] if k == 0 else oitava(notas[p], 1), c + k / 2, 1.4, 0.15 if k else 0.24, -0.25 + 0.1 * p)
        for nota in notas[:3]:
            m.nota(cordas, nota, c, 3, 0.05, 0.3)
    m.melodia(piano, "E5:2 D5:.5 C5:.5 C5:2 A4:1 G4:1.5 C5:.5 E5:1 D5:3 E5:2 A5:1 G5:1 F5:1 C5:1 D5:1.5 E5:.5 F5:1 E5:3 "
                     "A4:1 C5:1 F5:1 D5:1 G5:1 B4:1 E5:2 G5:1 E5:2 C5:1 D5:1 F5:1 A5:1 G#5:1.5 E5:1.5 A5:3 -:3", 0.27, 0.1)
    return m


def misterio() -> Musica:
    m = Musica("misterio", 76, 4, 12, 0.5)
    for i, ac in enumerate("Dm Dm Bb Bb Gm Gm A7 A7 Dm Bb Gm A7".split()):
        notas, c = ACORDES[ac].split(), i * 4
        raiz = notas[0] if notas[0][-1] == "2" else oitava(notas[0], -1)
        for b in (0, 1.5, 3):
            m.nota(pizzicato, oitava(raiz, 1), c + b, 0.4, 0.3, -0.25)
        m.nota(baixo, raiz, c, 3.5, 0.22)
        for nota in notas[:3]:
            m.nota(cordas, nota, c, 4, 0.05, 0.25)
    m.melodia(caixinha, "A5:1 D6:.5 C#6:.5 A5:2 F5:1 E5:1 D5:2 -:1 F5:1 Bb5:1 A5:1 F5:3 -:1 "
                        "G5:1 Bb5:.5 A5:.5 G5:2 D5:1 E5:1 F5:2 E5:1.5 G5:.5 C#6:2 A5:3 -:1 "
                        "D6:1 A5:1 F5:1 D5:1 F5:1 Bb5:1 D6:2 C6:1 Bb5:1 G5:2 A5:1 C#5:1 E5:2", 0.17, 0.2)
    return m


def noite() -> Musica:
    m = Musica("noite", 60, 4, 12, 0.5)
    for i, ac in enumerate("Eb Cm Ab Fm Eb Gm Ab Bb Cm Ab Fm Bb".split()):
        notas, c = ACORDES[ac].split(), i * 4
        for nota in notas:
            m.nota(cordas, nota, c, 4.2, 0.06, 0.2)
        m.nota(baixo, oitava(notas[0], -1) if notas[0][-1] == "3" else notas[0], c, 3.8, 0.26)
        for k, p in enumerate((1, 3, 2)):
            m.nota(piano, oitava(notas[p], 1), c + 1 + k, 1.8, 0.11, -0.35)
    m.melodia(piano, "G5:3 F5:1 Eb5:2 -:1 G4:1 C5:2 Eb5:2 Ab4:3 -:1 Bb4:2 Eb5:1 G5:1 F5:2 D5:2 Eb5:1 C5:1 Ab4:2 Bb4:3 -:1 "
                     "Eb5:2 G5:2 C5:3 Eb5:1 F5:2 Ab4:1 C5:1 Bb4:3 -:1", 0.23, 0.15)
    return m


def tensao() -> Musica:
    m = Musica("tensao", 126, 4, 16, 0.22)
    for i, ac in enumerate("Am Am F F Dm Dm E7 E7 Am F Dm E7 Am F E7 E7".split()):
        notas, c = ACORDES[ac].split(), i * 4
        raiz = notas[0] if notas[0][-1] == "2" else oitava(notas[0], -1)
        for b in range(8):
            m.nota(baixo, raiz, c + b / 2, 0.4, 0.19 if b in (0, 3, 6) else 0.11)
            m.nota(pizzicato, oitava(notas[(0, 2, 1, 2, 3, 2, 1, 2)[b]], 1), c + b / 2, 0.3, 0.16, 0.3)
            m.nota(chocalho, "C4", c + b / 2, 0.1, 0.13, -0.4)
        for b in (0, 1.5, 2.5):
            m.nota(bumbo, "C2", c + b, 0.2, 0.2)
        for nota in notas[:3]:
            m.nota(cordas, nota, c, 4, 0.045, -0.2)
    m.melodia(cordas, "-:32 A4:4 C5:4 D5:3 F5:1 E5:4 A5:4 F5:3 D5:1 E5:4 G#4:4", 0.1, 0.1)
    return m


# --------------------------------------------------------------------- efeitos


def _soma(dur: float, *partes: tuple[float, np.ndarray]) -> np.ndarray:
    som = np.zeros(int(dur * SR))
    for quando, parte in partes:
        i = int(quando * SR)
        parte = parte[: len(som) - i]
        som[i : i + len(parte)] += parte
    return _bordas(som, 0.001, min(0.05, dur / 4))


def _filtrado(dur: float, corte: float, grave: float = 20) -> np.ndarray:
    n = int(dur * SR)
    esp = np.fft.rfft(SORTE.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    esp *= 1 / (1 + (f / corte) ** 4) * (f**2 / (f**2 + grave**2))
    som = np.fft.irfft(esp, n)
    return som / np.abs(som).max()


def _sino(f: float, dur: float, queda: float) -> np.ndarray:
    t = _t(dur)
    parciais = ((0.5, 0.5, 0.6), (1, 1, 1), (1.19, 0.5, 1.4), (1.56, 0.35, 1.9), (2, 0.5, 2.2), (2.74, 0.25, 3.4))
    return sum(p * np.sin(2 * np.pi * f * m * t) * np.exp(-t * queda * q) for m, p, q in parciais)


def _batida(f: float, forca: float) -> np.ndarray:
    t = _t(0.16)
    return forca * (np.sin(2 * np.pi * f * t) * np.exp(-t * 34) + 0.5 * _filtrado(0.16, 1500) * np.exp(-t * 70))


def efeitos() -> dict[str, np.ndarray]:
    t = _t(0.75)
    toque = sum(np.sin(2 * np.pi * f * t) for f in (1320, 1660)) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 21 * t)))
    toque = _bordas(toque, 0.01, 0.05)
    trovao_t = _t(3.4)
    ronco = _filtrado(3.4, 170) * (np.exp(-trovao_t * 1.1) + 0.55 * np.exp(-((trovao_t - 0.9) ** 2) / 0.12))
    estalo = _filtrado(0.5, 2600) * np.exp(-_t(0.5) * 11) * 0.7
    tum = lambda f, v: v * _bordas(np.sin(2 * np.pi * f * _t(0.2)) * np.exp(-_t(0.2) * 20), 0.006, 0.05)
    susto = sum(cordas(hz(n), 0.5) for n in ("C#5", "D5", "G5", "Ab5")) * np.exp(-_t(1.4)[: int(0.5 * SR) + int(0.9 * SR)] * 2.2)
    ar = _filtrado(0.5, 3500, 500)
    # Passos: calcanhar grave e ponta curta.
    passo = _batida(95, 0.9)
    return {
        # Sons da própria interface do jogo
        "ui-avancar": _soma(0.09, (0, pizzicato(hz("E5"), 0.1) * np.exp(-_t(0.5) * 40) * 0.5)),
        "ui-escolher": _soma(0.7, (0, caixinha(hz("G5"), 0.2) * 0.5), (0.085, caixinha(hz("C6"), 0.4) * 0.5)),
        # Efeitos que o escritor põe numa fala
        "sino": _soma(3, (0, _sino(660, 3, 1.3))),
        "telefone": _soma(2.6, (0, toque), (1.15, toque)),
        "batida-na-porta": _soma(0.95, (0, _batida(170, 1)), (0.2, _batida(165, 0.85)), (0.41, _batida(172, 1))),
        "passos": _soma(2.3, *((k * 0.52, passo * (1 if k % 2 else 0.8)) for k in range(4))),
        "trovao": _soma(3.4, (0, estalo), (0.04, ronco)),
        "coracao": _soma(2.7, *((k * 0.9 + d, tum(f, v)) for k in range(3) for d, f, v in ((0, 58, 1), (0.24, 50, 0.7)))),
        "susto": _soma(1.4, (0, susto), (0, tum(46, 1.4))),
        "vento": _soma(0.6, (0, ar * np.sin(np.linspace(0, np.pi, len(ar))) ** 2)),
        "brilho": _soma(1.6, *((k * 0.07, caixinha(hz(n), 1) * (0.7 - 0.07 * k)) for k, n in enumerate("C6 E6 G6 B6 C7".split()))),
    }


# ----------------------------------------------------------------------- saída


def gravar(nome: str, som: np.ndarray, alvo_db: float, taxa: str) -> str:
    """Iguala o volume (RMS dos trechos com som) sem deixar o pico estourar."""
    ativo = som[np.abs(som) > np.abs(som).max() * 0.02]
    ganho = 10 ** (alvo_db / 20) / np.sqrt(np.mean(ativo**2))
    ganho = min(ganho, 0.84 / np.abs(som).max())
    som = (som * ganho).astype(np.float32)
    canais = som.shape[1] if som.ndim == 2 else 1
    destino = SAIDA / f"{nome}.ogg"
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", str(canais), "-i", "-",
         "-c:a", "libopus", "-b:a", taxa, "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", str(destino)],
        input=som.tobytes(), check=True,
    )
    pico = 20 * np.log10(np.abs(som).max())
    return f"{nome:18} {len(som) / SR:5.1f} s  pico {pico:5.1f} dB  {destino.stat().st_size // 1024:4} KB"


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    for musica in (dia_tranquilo, passeio, saudade, misterio, noite, tensao):
        m = musica()
        print(gravar(m.nome, m.pronta(), -21, "72k"))
    for nome, som in efeitos().items():
        print(gravar(nome, som, -30 if nome == "ui-avancar" else -20, "56k"))


if __name__ == "__main__":
    main()
