"""Peças da janela "Criar personagem": os mesmos desenhos da galeria, separados.

As cores que a pessoa escolhe saem como marcas (@pb, @cb...), trocadas pela
engine em `vestir.ts`. As cores da roupa ficam como estão, com a lista das
que acompanham a cor principal.
"""
from __future__ import annotations

import personagens as p

PELE = p.Pele("@pb", "@ps", "@pt", "@pr", "@pm")
CABELO = p.Cabelo("@cb", "@ce", "@cl", "@ct")

PELES = [("Clara", p.CLARA), ("Rosada", p.ROSADA), ("Morena", p.MORENA), ("Parda", p.PARDA), ("Negra", p.NEGRA), ("Retinta", p.RETINTA)]
CORES_CABELO = {"mio": "Azul", "kaori": "Preto azulado", "davi": "Preto", "nara": "Castanho escuro", "marco": "Castanho", "amora": "Ruivo", "teo": "Loiro", "yuna": "Rosa", "tomas": "Grisalho", "rosa": "Branco"}
CORES_OLHOS = {"mio": "Mel", "iara": "Castanho", "marco": "Verde", "amora": "Azul", "yuna": "Violeta", "kaori": "Vinho", "rosa": "Cinza"}

PENTEADOS = [("longo", "Longo", p.longo), ("chanel", "Chanel", p.chanel), ("curto", "Curto", p.curto), ("espetado", "Espetado", p.espetado), ("marias", "Marias-chiquinhas", p.marias), ("hime", "Franja reta", p.hime), ("coque", "Coque", p.coque), ("crespo", "Crespo com faixa", p.crespo), ("cacheado", "Cacheado", p.cacheado), ("tranca", "Trança", p.tranca), ("penteado", "De lado", p.penteado)]
COM_ORELHAS = {"curto", "cacheado", "espetado", "penteado", "coque"}

# A primeira cor é a principal; as outras mudam junto com ela.
ROUPAS = [
    ("cardiga", "Uniforme", p.cardiga, ["#fff4df", "#e6cfa9", "#8d6b52"]),
    ("sueter", "Suéter", p.sueter, ["#ffd35c", "#d99c25", "#8a5a14"]),
    ("jaqueta", "Jaqueta", p.jaqueta, ["#2c9c8f", "#3fb9a9", "#1c6f68", "#12534f"]),
    ("moletom", "Moletom", p.moletom("#e8a13a", "#c77f22", "#6b3f0c", "#fff4df"), ["#e8a13a", "#c77f22", "#6b3f0c"]),
    ("terno", "Terno", p.terno, ["#3c4670", "#4d598a", "#1d2340"]),
    ("quimono", "Quimono", p.quimono, ["#a8324f", "#7d1f38", "#4d1022"]),
    ("jardineira", "Jardineira", p.jardineira, ["#3f6cab", "#5382c4", "#24426f"]),
    ("jaleco", "Jaleco", p.jaleco, ["#7cc4c0", "#22585a"]),
    ("xale", "Xale", p.xale, ["#8a68b8", "#b99ae0", "#c9b3e6", "#432a66"]),
    ("colete", "Colete", p.colete, ["#7a5a3c", "#9c7a56", "#3b2716"]),
    ("bata", "Bata", p.bata, ["#2f8f6b", "#1c6348", "#0f4632"]),
]
ACESSORIOS = [("nenhum", "Nenhum", ""), ("tiara", "Tiara", p.TIARA), ("flor", "Flor", p.FLOR), ("brincos", "Brincos", p.BRINCOS)]


def _rosto(humor: str) -> dict[str, str]:
    modelo = p.Pessoa("", PELE, CABELO, ("@o1", "@o2"), p.longo, p.cardiga)
    # Barba e marcas de idade entram no meio do desenho: ficam os lugares.
    barba, rugas = p._barba, p._rugas
    p._barba, p._rugas = (lambda s, c: "@barba"), (lambda s: "@rugas")
    try:
        modelo.barba = modelo.rugas = True
        cabeca, por_cima = p._cabeca(modelo, humor)
    finally:
        p._barba, p._rugas = barba, rugas
    # O contorno dos olhos e a sobrancelha têm cor própria nos cabelos claros.
    return {"cabeca": cabeca.replace("@ct", "@co"), "porCima": por_cima.replace("@ct", "@cs")}


def montar() -> dict:
    elenco = {q.nome: q for q in p.ELENCO}
    cabelos = []
    for nome, rotulo in CORES_CABELO.items():
        c = elenco[nome].cabelo
        claro = nome in ("rosa", "tomas")
        cabelos.append({"nome": rotulo, "base": c.base, "escuro": c.escuro, "luz": c.luz, "traco": c.traco,
                        "olhos": "#2c2a38" if claro else c.traco,
                        "sobrancelha": "#77728c" if nome == "rosa" else "#2c2a38" if claro else c.traco})
    penteados = []
    for id_, rotulo, f in PENTEADOS:
        tras, frente = f(CABELO)
        penteados.append({"id": id_, "nome": rotulo, "orelhas": id_ in COM_ORELHAS, "tras": tras, "frente": frente})
    return {
        "peles": [{"nome": n, "base": q.base, "sombra": q.sombra, "borda": q.borda, "rubor": q.rubor, "boca": q.boca} for n, q in PELES],
        "cabelos": cabelos,
        "olhos": [{"nome": r, "escuro": elenco[n].iris[0], "claro": elenco[n].iris[1]} for n, r in CORES_OLHOS.items()],
        "penteados": penteados,
        "roupas": [{"id": i, "nome": r, "cores": cores, "desenho": p._corpo(f())} for i, r, f, cores in ROUPAS],
        "acessorios": [{"id": i, "nome": r, "desenho": d} for i, r, d in ACESSORIOS],
        "rostos": {h: _rosto(h) for h in p.HUMORES},
        "pescoco": p._pescoco(PELE), "orelhas": p._orelhas(PELE), "oculos": p._oculos("#33405f"),
        "barba": p._barba(PELE, CABELO), "rugas": p._rugas(PELE),
    }
