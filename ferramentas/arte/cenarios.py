"""Cenários da galeria. Quadro de 1600 x 900; a caixa de diálogo cobre a faixa de baixo."""
from __future__ import annotations

import math
import random


def _grad(i: str, *cores: tuple[float, str]) -> str:
    return f'<linearGradient id="{i}" x1="0" y1="0" x2="0" y2="1">' + "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in cores) + "</linearGradient>"


def _nuvem(r, x, y, w, luz="#fff", sombra="#b9dcf3") -> str:
    p = []
    for i in range(11):
        t = i / 10
        q = w * (.09 + .13 * math.sin(math.pi * t) * r.uniform(.8, 1.2))
        p.append((x + (t - .5) * w, y - q * .75 - w * .10 * math.sin(math.pi * t) * r.random(), q))
    c = lambda ps, f: "".join(f'<circle cx="{a:.0f}" cy="{b:.0f}" r="{q:.0f}" fill="{f}"/>' for a, b, q in ps)
    cid = f"c{int(x)}{int(y)}"
    return f'<clipPath id="{cid}"><rect x="{x-w}" y="{y-w}" width="{2*w}" height="{w}"/></clipPath><g clip-path="url(#{cid})">{c(p, sombra)}{c([(a - q*.12, b - q*.2, q*.86) for a, b, q in p], luz)}</g>'


def _estrelas(r, n, y1, x0=0, x1=1600) -> str:
    return "".join(f'<circle cx="{r.uniform(x0, x1):.0f}" cy="{r.uniform(0, y1):.0f}" r="{r.uniform(1, 2.8):.1f}" fill="#fff" opacity="{r.uniform(.35, .95):.2f}"/>' for _ in range(n))


def _livros(r, x0, x1, linhas, altura=90) -> str:
    out = []
    for base in linhas:
        x = x0
        while x < x1 - 34:
            w, h = r.randint(16, 34), r.randint(int(altura * .72), altura)
            cor = r.choice(["#d8554a", "#3d5a9e", "#2c9c8f", "#f2c14b", "#fff4df", "#86aee6", "#b4532c", "#7a5a9e"])
            out.append(f'<rect x="{x}" y="{base-h}" width="{w}" height="{h}" rx="2" fill="{cor}"/><rect x="{x}" y="{base-h+12}" width="{w}" height="6" fill="#fff" opacity=".45"/>')
            x += w + 3
            if r.random() < .1:
                x += 30
    return "".join(out)


def _tabuas(y0, cor, linha, ys) -> str:
    return f'<rect y="{y0}" width="1600" height="{900-y0}" fill="{cor}"/>' + "".join(f'<path d="M0 {y}H1600" stroke="{linha}" stroke-width="3"/>' for y in ys)


def _planta(r, x, y, k=1.0, vaso="#d97b4f") -> str:
    folhas = "".join(f'<path d="M0 -70Q{40*math.cos(a)-10:.0f} {-70+60*math.sin(a):.0f} {118*math.cos(a):.0f} {-76+118*math.sin(a):.0f}Q{60*math.cos(a)+18:.0f} {-70+50*math.sin(a):.0f} 0 -70Z" fill="{r.choice(["#3f8d62","#55a673","#2f7550"])}"/>' for a in [-2.9, -2.5, -2.1, -1.75, -1.4, -1.0, -.6, -.2])
    return f'<g transform="translate({x} {y}) scale({k})">{folhas}<path d="M-46 -78H46L34 0H-34Z" fill="{vaso}"/><path d="M-50 -84H50V-64H-50Z" fill="#fff" opacity=".28"/></g>'


# ------------------------------------------------------------------- interiores

def _quarto(noite: bool) -> str:
    r = random.Random(21)
    par, par2, chao, tab = ("#4b4a78", "#414069", "#5a4a63", "#4c3d55") if noite else ("#fbe3e0", "#f6d3d1", "#d7a56f", "#c08d58")
    ceu = _grad("ceu", (0, "#111a47"), (1, "#4a4f96")) if noite else _grad("ceu", (0, "#59b4ee"), (1, "#dff5fd"))
    fora = (_estrelas(r, 40, 330, 560, 1040) + '<circle cx="940" cy="190" r="42" fill="#fff6d8"/><path d="M560 430q90-70 190-30t150-20t140 10v120H560Z" fill="#23264f"/>' if noite else
            _nuvem(r, 720, 330, 300) + _nuvem(r, 960, 250, 200) + '<path d="M560 430q90-70 190-30t150-20t140 10v120H560Z" fill="#62b28a"/>')
    luz = ('<radialGradient id="ab" cx="1290" cy="470" r="520" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffdf9a" stop-opacity=".75"/><stop offset="1" stop-color="#ffdf9a" stop-opacity="0"/></radialGradient>', '<rect width="1600" height="900" fill="url(#ab)"/>') if noite else ("", '<path d="M560 500L330 900H900L1040 500Z" fill="#fff6cf" opacity=".32"/>')
    faixas = "".join(f'<rect x="{x}" width="50" height="640" fill="{par2}"/>' for x in range(0, 1600, 100))
    cortina = "#8a6fc0" if noite else "#ffb9b4"
    return f'''<defs>{ceu}{luz[0]}<clipPath id="j"><rect x="560" y="110" width="480" height="390"/></clipPath></defs><rect width="1600" height="900" fill="{par}"/>{faixas}
<g clip-path="url(#j)"><rect x="560" y="110" width="480" height="390" fill="url(#ceu)"/>{fora}</g><path d="M560 110H1040V500H560ZM800 110V500M560 300H1040" fill="none" stroke="#fffaf0" stroke-width="16"/><rect x="536" y="500" width="528" height="24" fill="#e6c39a"/>
<path d="M500 80Q590 110 570 320T520 540H470V80ZM1100 80Q1010 110 1030 320T1080 540H1130V80Z" fill="{cortina}" stroke="#7a5b7e" stroke-opacity=".5" stroke-width="4"/><rect x="450" y="66" width="700" height="18" rx="9" fill="#a8703f"/>
<rect y="626" width="1600" height="18" fill="#fffaf0" opacity="{.35 if noite else 1}"/>{_tabuas(644, chao, tab, (700, 770, 846))}
<g><rect x="30" y="350" width="26" height="370" rx="8" fill="#a8703f"/><path d="M40 420Q240 380 440 420V520H40Z" fill="#c48a54"/><rect x="40" y="520" width="440" height="190" rx="18" fill="#fff"/><path d="M40 568Q260 540 480 568V700Q480 716 462 716H40Z" fill="{'#6f7fd0' if noite else '#8fc7f0'}"/><path d="M40 568Q260 540 480 568V602Q260 574 40 602Z" fill="#fff" opacity=".85"/><rect x="70" y="482" width="180" height="74" rx="30" fill="#fff4df" stroke="#d8c3a0" stroke-width="4"/>
<g fill="#fff" opacity=".6">{"".join(f'<circle cx="{x}" cy="{y}" r="8"/>' for x, y in [(100,640),(170,672),(240,636),(310,674),(380,640),(440,676)])}</g></g>
<g><rect x="1140" y="540" width="400" height="22" rx="5" fill="#a8703f"/><path d="M1160 562V740M1520 562V740" stroke="#8a5430" stroke-width="18"/><rect x="1400" y="562" width="120" height="110" fill="#c48a54" stroke="#8a5430" stroke-width="5"/><circle cx="1460" cy="616" r="7" fill="#fff4df"/>
<path d="M1290 540V456" stroke="#5a5570" stroke-width="8"/><path d="M1246 460L1268 400H1312L1334 460Z" fill="{'#ffe9a8' if noite else '#f2665a'}"/><ellipse cx="1290" cy="540" rx="34" ry="7" fill="#5a5570"/><rect x="1370" y="470" width="110" height="70" rx="6" fill="#48466a"/><rect x="1378" y="478" width="94" height="54" fill="{'#9ec4ff' if noite else '#cfe4ff'}"/></g>
<rect x="1170" y="200" width="330" height="14" fill="#a8703f"/><rect x="1170" y="330" width="330" height="14" fill="#a8703f"/>{_livros(random.Random(2), 1186, 1380, (200, 330), 84)}{_planta(r, 1440, 330, .62)}<g transform="translate(1440 200)"><circle cx="-22" cy="-62" r="13" fill="#c48a54"/><circle cx="22" cy="-62" r="13" fill="#c48a54"/><circle cy="-44" r="30" fill="#d9a066"/><circle cx="-10" cy="-48" r="4" fill="#3a2016"/><circle cx="10" cy="-48" r="4" fill="#3a2016"/><ellipse cy="-36" rx="9" ry="7" fill="#fff4df"/><rect x="-24" y="-20" width="48" height="20" rx="10" fill="#d9a066"/></g>
<ellipse cx="820" cy="790" rx="330" ry="56" fill="{'#8a6fc0' if noite else '#fff4df'}"/><ellipse cx="820" cy="790" rx="270" ry="42" fill="none" stroke="{'#b49ae0' if noite else '#ffb9b4'}" stroke-width="8"/>{luz[1]}'''


def sala_aula() -> str:
    r = random.Random(5)
    janela = lambda x: f'<path d="M{x} 130H{x+190}V470H{x}ZM{x+95} 130V470M{x} 260H{x+190}" fill="none" stroke="#fffaf0" stroke-width="13"/>'
    mesa = lambda x, y, k: f'<g transform="translate({x} {y}) scale({k})"><path d="M-70 40V150M70 40V150" stroke="#8d97ab" stroke-width="10"/><path d="M-96 0H96L84 40H-84Z" fill="#dda566" stroke="#a8703f" stroke-width="4"/><path d="M-96 0H96L93 10H-93Z" fill="#f2c890"/><rect x="-52" y="60" width="104" height="54" rx="8" fill="#c48a54"/></g>'
    mesas = "".join(mesa(x, 590, .8) for x in (500, 760, 1020, 1280)) + "".join(mesa(x, 690, 1.15) for x in (330, 680, 1030, 1380))
    return f'''<defs>{_grad("ceu", (0, "#48a9ec"), (1, "#d8f3fd"))}<clipPath id="j"><path d="M40 130H470V470H40Z"/></clipPath></defs><rect width="1600" height="900" fill="#f8efd9"/><rect y="500" width="1600" height="110" fill="#e6cfa3"/>
<g clip-path="url(#j)"><rect x="40" y="130" width="430" height="340" fill="url(#ceu)"/>{_nuvem(r, 180, 380, 260)}{_nuvem(r, 390, 300, 190)}<path d="M40 420q110-60 220-20t210-26v100H40Z" fill="#4fa277"/><g fill="#f6b3c8">{"".join(f'<circle cx="{r.uniform(40,190):.0f}" cy="{r.uniform(140,250):.0f}" r="{r.uniform(14,26):.0f}"/>' for _ in range(16))}</g></g>{janela(50)}{janela(270)}
<rect x="560" y="120" width="760" height="320" rx="6" fill="#a8703f"/><rect x="576" y="136" width="728" height="288" fill="#2f6b57"/><path d="M620 190h210M620 232h300M620 274h250" stroke="#e8f4ec" stroke-width="7" stroke-linecap="round" stroke-dasharray="58 12 90 14" opacity=".8"/><circle cx="1140" cy="250" r="62" fill="none" stroke="#ffe9a8" stroke-width="6"/><path d="M1078 250H1202M1140 188V312" stroke="#ffe9a8" stroke-width="4"/><path d="M640 360q60-44 120 0t120 0t120 0" stroke="#ffc9d6" stroke-width="6" fill="none"/><rect x="560" y="436" width="760" height="18" fill="#c48a54"/><rect x="640" y="426" width="34" height="10" fill="#fff"/><rect x="690" y="426" width="34" height="10" fill="#ffc9d6"/>
<circle cx="940" cy="66" r="40" fill="#fff" stroke="#5a5570" stroke-width="7"/><path d="M940 66V42M940 66l18 10" stroke="#5a5570" stroke-width="6" stroke-linecap="round"/>
<path d="M1390 160H1560V610H1390Z" fill="#c48a54" stroke="#8a5430" stroke-width="9"/><rect x="1420" y="190" width="110" height="140" fill="#dff1fa" stroke="#8a5430" stroke-width="6"/><circle cx="1412" cy="400" r="9" fill="#f2c14b"/>
{_tabuas(604, "#d6a468", "#bf8a50", (660, 730, 815))}{mesas}<path d="M50 470L300 900H760L470 470Z" fill="#fff6cf" opacity=".28"/>'''


def biblioteca() -> str:
    r = random.Random(8)
    est = lambda x, w: (f'<rect x="{x}" y="60" width="{w}" height="590" fill="#7a4a2c"/><rect x="{x+16}" y="78" width="{w-32}" height="560" fill="#4a2a1a"/>' + _livros(r, x + 20, x + w - 18, (184, 296, 408, 520, 632), 88)
                       + "".join(f'<rect x="{x+16}" y="{y}" width="{w-32}" height="14" fill="#a8703f"/>' for y in (184, 296, 408, 520, 632)))
    return f'''<defs>{_grad("ceu", (0, "#ffd9a0"), (1, "#fff3d6"))}<radialGradient id="lum" cx="800" cy="300" r="820" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff0b8" stop-opacity=".6"/><stop offset="1" stop-color="#3a1a10" stop-opacity=".38"/></radialGradient></defs><rect width="1600" height="900" fill="#ecd3a6"/>
<path d="M650 650V250Q650 90 800 90T950 250V650Z" fill="url(#ceu)" stroke="#7a4a2c" stroke-width="18"/><path d="M800 90V650M650 280H950M650 460H950" stroke="#7a4a2c" stroke-width="9"/><path d="M660 640q60-80 140-46t140-20v70H660Z" fill="#a9b872" opacity=".8"/>
{est(-40, 320)}{est(300, 310)}{est(990, 310)}{est(1320, 320)}<rect y="0" width="1600" height="50" fill="#5c3520"/><rect y="50" width="1600" height="10" fill="#c48a54"/>
{_tabuas(650, "#a86a3e", "#8f5530", (700, 768, 840))}<path d="M660 650L520 900H1080L940 650Z" fill="#fff0b8" opacity=".3"/>
<g stroke="#8a5430" stroke-width="13"><path d="M250 660L330 90M340 660L380 90"/><path d="M262 580H346M276 480H354M290 380H361M304 280H368M318 180H375" stroke-width="9"/></g>
<path d="M480 730H1120L1180 790H420Z" fill="#8a5430"/><rect x="420" y="790" width="760" height="26" fill="#63381f"/><path d="M480 816V900M1120 816V900" stroke="#63381f" stroke-width="26"/><path d="M560 748Q630 726 700 752Q770 726 840 748L852 772Q770 752 700 776Q630 752 548 772Z" fill="#fffaf0" stroke="#b08a5a" stroke-width="4"/><path d="M1010 760V690" stroke="#3a4a3c" stroke-width="9"/><path d="M948 696Q950 652 1010 652T1072 696Z" fill="#2f8f6b" stroke="#1c5a42" stroke-width="5"/><ellipse cx="1010" cy="764" rx="38" ry="8" fill="#3a4a3c"/><path d="M948 698H1072L1110 764H910Z" fill="#fff0b8" opacity=".5"/>
<rect width="1600" height="900" fill="url(#lum)"/>'''


def cafe() -> str:
    r = random.Random(14)
    lamp = lambda x, y: f'<path d="M{x} 0V{y}" stroke="#4a3328" stroke-width="5"/><path d="M{x-52} {y+44}Q{x-48} {y} {x} {y}T{x+52} {y+44}Z" fill="#e2715a" stroke="#8a3a2c" stroke-width="4"/><circle cx="{x}" cy="{y+50}" r="17" fill="#fff3c4"/><circle cx="{x}" cy="{y+60}" r="100" fill="#ffe7a0" opacity=".22"/>'
    xic = lambda x, y, c: f'<path d="M{x-20} {y-30}H{x+20}Q{x+18} {y} {x} {y}T{x-20} {y-30}Z" fill="{c}"/><path d="M{x+20} {y-26}q16 2 0 18" stroke="{c}" stroke-width="5" fill="none"/>'
    potes = "".join(f'<rect x="{x}" y="{232-h}" width="44" height="{h}" rx="7" fill="{c}"/><rect x="{x+4}" y="{224-h}" width="36" height="12" rx="4" fill="#a8703f"/>' for x, h, c in [(980, 74, "#f7d9a8"), (1036, 60, "#c98d62"), (1092, 80, "#8fbf9f"), (1148, 64, "#f2b9b0"), (1204, 76, "#f7d9a8")])
    banco = lambda x: f'<ellipse cx="{x}" cy="668" rx="52" ry="15" fill="#e2715a" stroke="#8a3a2c" stroke-width="4"/><path d="M{x-28} 680L{x-44} 850M{x+28} 680L{x+44} 850M{x-36} 780H{x+36}" stroke="#5c3520" stroke-width="10"/>'
    return f'''<defs>{_grad("ceu", (0, "#7cc6ef"), (1, "#e9f8fd"))}<clipPath id="j"><rect x="70" y="120" width="700" height="430"/></clipPath></defs><rect width="1600" height="900" fill="#f6e2c6"/><rect y="0" width="1600" height="46" fill="#7a4a2c"/>
<g clip-path="url(#j)"><rect x="70" y="120" width="700" height="430" fill="url(#ceu)"/>{_nuvem(r, 260, 250, 240)}<rect x="60" y="270" width="190" height="290" fill="#f0c7a0"/><rect x="270" y="210" width="210" height="350" fill="#c9d9e8"/><rect x="500" y="300" width="290" height="260" fill="#eab6a8"/>{"".join(f'<rect x="{x}" y="{y}" width="34" height="44" fill="#6f93b3" opacity=".8"/>' for x, y in [(86,310),(146,310),(206,310),(86,400),(146,400),(206,400),(292,250),(352,250),(412,250),(292,340),(352,340),(412,340),(292,430),(352,430),(412,430),(530,340),(600,340),(670,340),(530,430),(600,430)])}<path d="M60 520H790V560H60Z" fill="#b8bfcc"/><g fill="#5fa877">{"".join(f'<circle cx="{r.uniform(640,790):.0f}" cy="{r.uniform(380,480):.0f}" r="{r.uniform(24,40):.0f}"/>' for _ in range(14))}</g></g>
<path d="M70 120H770V550H70ZM420 120V550" fill="none" stroke="#7a4a2c" stroke-width="18"/><path d="M50 96H790L770 190Q740 210 710 190Q680 210 650 190Q620 210 590 190Q560 210 530 190Q500 210 470 190Q440 210 410 190Q380 210 350 190Q320 210 290 190Q260 210 230 190Q200 210 170 190Q140 210 110 190Q90 204 70 190Z" fill="#e2715a"/><path d="M110 96h60l0 94q-30 20-60 0ZM230 96h60v94q-30 20-60 0ZM350 96h60v94q-30 20-60 0ZM470 96h60v94q-30 20-60 0ZM590 96h60v94q-30 20-60 0ZM710 96h70l-10 94q-30 20-60 0Z" fill="#fff4df"/>
<rect x="940" y="232" width="560" height="16" fill="#a8703f"/><rect x="940" y="380" width="560" height="16" fill="#a8703f"/>{potes}<g transform="translate(1330 232)">{_planta(r, 0, 0, .6, "#86aee6")}</g>{"".join(xic(x, 380, c) for x, c in [(990, "#fff"), (1060, "#e2715a"), (1130, "#fff"), (1200, "#86aee6"), (1270, "#fff")])}<rect x="1340" y="276" width="130" height="104" rx="6" fill="#33403c"/><path d="M1360 306h88M1360 330h64M1360 354h78" stroke="#fff4df" stroke-width="6" stroke-linecap="round"/>
{_tabuas(690, "#b98354", "#a06d42", (744, 806, 866))}<rect x="850" y="540" width="750" height="26" rx="6" fill="#8a5430"/><rect x="876" y="566" width="724" height="230" fill="#4f8f83"/>{"".join(f'<rect x="{x}" y="592" width="124" height="180" rx="6" fill="none" stroke="#7fbcae" stroke-width="6"/>' for x in range(900, 1600, 148))}
<g transform="translate(1290 540)"><rect x="0" y="-120" width="190" height="120" rx="12" fill="#c9ced8" stroke="#6a7082" stroke-width="5"/><rect x="18" y="-60" width="154" height="46" fill="#5a6072"/><circle cx="40" cy="-90" r="10" fill="#e2483d"/><circle cx="72" cy="-90" r="10" fill="#f2c14b"/><path d="M60 -60v20M130 -60v20" stroke="#c9ced8" stroke-width="10"/></g><g transform="translate(1010 540)"><path d="M-80 0Q-80 -96 0 -96T80 0Z" fill="#dff1fa" opacity=".75" stroke="#8fb3c4" stroke-width="4"/><path d="M-50 -6h100l-14-34h-72Z" fill="#a8623a"/><path d="M-44 -34q44-34 88 0Z" fill="#fff4df"/><circle cy="-56" r="10" fill="#e2483d"/><rect x="-88" y="-6" width="176" height="8" fill="#fff"/></g>
{banco(960)}{banco(1160)}{banco(1360)}<g><ellipse cx="300" cy="690" rx="190" ry="34" fill="#c48a54"/><ellipse cx="300" cy="682" rx="190" ry="34" fill="#dda566"/><path d="M300 716V880M220 890H380" stroke="#5c3520" stroke-width="18" stroke-linecap="round"/>{xic(240, 682, "#fff")}{xic(370, 688, "#e2715a")}</g>{lamp(300, 40)}{lamp(620, 40)}{lamp(1010, 40)}{lamp(1420, 40)}'''


# -------------------------------------------------------------------- exteriores

def _praia(p: dict) -> str:
    r = random.Random(31)
    ondas = "".join(f'<path d="M{r.uniform(-40,1600):.0f} {y:.0f}q{w/4:.0f}-6 {w/2:.0f} 0t{w/2:.0f} 0" fill="none" stroke="{p["onda"]}" stroke-width="{2+(y-470)/70:.1f}" opacity="{r.uniform(.35,.9):.2f}" stroke-linecap="round"/>' for y, w in [(478 + 160 * (i / 60) ** 1.3, 40 + i * 2.6) for i in range(60)])
    def palma(x, y, k, s):
        fol = "".join(f'<path d="M0 0Q{math.cos(a)*120:.0f} {math.sin(a)*120-60:.0f} {math.cos(a)*230:.0f} {math.sin(a)*150+30:.0f}Q{math.cos(a)*110:.0f} {math.sin(a)*90-10:.0f} 0 0Z" fill="{r.choice(p["folha"])}"/>' for a in (-3.3, -2.8, -2.2, -1.5, -.9, -.35, .1))
        return f'<g transform="translate({x} {y}) scale({s*k} {k})"><path d="M-22 0Q30 -220 104 -430L126 -424Q70 -210 26 0Z" fill="{p["tronco"]}"/><g transform="translate(114 -430)">{fol}<circle cx="-8" cy="16" r="16" fill="{p["tronco"]}"/><circle cx="18" cy="20" r="16" fill="{p["tronco"]}"/></g></g>'
    return f'''<defs>{_grad("ceu", *p["ceu"])}{_grad("mar", (0, p["m1"]), (1, p["m2"]))}{_grad("areia", (0, p["a1"]), (1, p["a2"]))}</defs><rect width="1600" height="900" fill="url(#ceu)"/>{_estrelas(r, p["est"], 200)}{p["sol"]}{_nuvem(r, 380, 420, 460, p["nl"], p["ns"])}{_nuvem(r, 1130, 440, 560, p["nl"], p["ns"])}{_nuvem(r, 840, 200, 240, p["nl"], p["ns"])}
<rect y="460" width="1600" height="240" fill="url(#mar)"/><path d="M1180 462q60-70 150-56t120 56Z" fill="{p["ilha"]}"/>{p["reflexo"]}{ondas}<g transform="translate(620 470)"><path d="M-46 0H46L32 20H-32Z" fill="{p["barco"]}"/><path d="M0 -4V-86L44 -12ZM-6 -10V-66L-32 -12Z" fill="#fff"/></g>
<path d="M0 640Q240 596 520 650T1040 640T1600 610V700H0Z" fill="#fff" opacity=".85"/><path d="M0 656Q240 612 520 666T1040 656T1600 626V900H0Z" fill="url(#areia)"/>{"".join(f'<circle cx="{r.uniform(0,1600):.0f}" cy="{r.uniform(700,890):.0f}" r="{r.uniform(2,5):.1f}" fill="{p["grao"]}" opacity=".6"/>' for _ in range(110))}
{palma(60, 760, 1.12, 1)}{palma(1560, 740, .95, -1)}<g transform="translate(1180 770)"><path d="M0 0L-46 -240" stroke="#fff" stroke-width="10"/><path d="M-190 -190Q-150 -320 -52 -270Q60 -300 96 -240Q40 -262 -8 -236Q-60 -262 -104 -210Q-150 -226 -190 -190Z" fill="#e2483d"/><path d="M-104 -210Q-104 -290 -52 -270Q0 -286 -8 -236Q-60 -262 -104 -210Z" fill="#fff"/><path d="M-170 10L60 -14L92 24L-130 52Z" fill="#86aee6"/><path d="M-120 5L-84 46M-50 -3L-12 37M16 -10L56 28" stroke="#fff" stroke-width="10"/></g>
<g transform="translate(420 800)" fill="#ff9a84"><path d="M0-26L8-8L27-6L13 7L17 26L0 16L-17 26L-13 7L-27-6L-8-8Z"/></g>'''


PRAIA_DIA = dict(ceu=[(0, "#1f86da"), (.4, "#7fcdf5"), (.55, "#e2f8ff")], est=0, sol='<circle cx="1330" cy="130" r="64" fill="#fff6cf"/><circle cx="1330" cy="130" r="108" fill="#fff6cf" opacity=".3"/>', nl="#fff", ns="#b4d8f2", m1="#2f9fd0", m2="#8fe3e0", a1="#f7dfae", a2="#ecc384", ilha="#5aa88a", reflexo="", onda="#fff", barco="#e2483d", grao="#d1a563", folha=["#3f9a52", "#2f8548", "#56b25a"], tronco="#9a6a42")
PRAIA_TARDE = dict(ceu=[(0, "#39357c"), (.28, "#9a5a9a"), (.44, "#f08468"), (.54, "#ffd08a")], est=60, sol='<circle cx="800" cy="440" r="150" fill="#fff0c2" opacity=".35"/><circle cx="800" cy="440" r="92" fill="#fff3cf"/>', nl="#ffc9a4", ns="#c26a80", m1="#f0926e", m2="#5a4488", a1="#c98a78", a2="#7d557a", ilha="#5a3f70", reflexo='<path d="M740 462H860L930 640H670Z" fill="#fff0c2" opacity=".5"/>', onda="#ffe0b0", barco="#4a2c55", grao="#5a3f62", folha=["#3a2f55", "#2f2648", "#463a64"], tronco="#3a2a44")


def _floresta(p: dict) -> str:
    r = random.Random(17)
    def arvore(x, y, k, tr, cop):
        copas = "".join(f'<circle cx="{r.uniform(-120,120):.0f}" cy="{-430+r.uniform(-120,90):.0f}" r="{r.uniform(60,104):.0f}" fill="{r.choice(cop)}"/>' for _ in range(13))
        return f'<g transform="translate({x} {y}) scale({k})"><path d="M-34 10Q-18 -160 -26 -420H26Q18 -160 40 10Q10 -6 0 6Q-12 -8 -34 10Z" fill="{tr}"/><path d="M-6 -250Q-70 -300 -90 -360M8 -290Q60 -320 80 -380" stroke="{tr}" stroke-width="18" fill="none"/>{copas}</g>'
    longe = "".join(arvore(x, 560, .62, p["t2"], p["c2"]) for x in range(30, 1640, 150))
    perto = "".join(arvore(x, y, k, p["t1"], p["c1"]) for x, y, k in [(80, 730, 1.2), (330, 660, .92), (1290, 660, .95), (1530, 740, 1.25)])
    capim = "".join(f'<path d="M{x:.0f} {y+22:.0f}Q{x+4:.0f} {y-h*.4:.0f} {x+b:.0f} {y-h:.0f}Q{x+b*.5+6:.0f} {y-h*.3:.0f} {x+10:.0f} {y+22:.0f}Z" fill="{r.choice(p["g"])}"/>' for x, y, h, b in [(r.uniform(-10, 1610), r.choice((770, 890)), r.uniform(24, 70), r.uniform(-16, 16)) for _ in range(300)] if not 560 < x < 1010 or y > 800)
    flores = "".join(f'<g transform="translate({r.uniform(0,1600):.0f} {r.uniform(780,880):.0f})"><circle r="9" fill="{r.choice(p["fl"])}"/><circle r="4" fill="#ffd35c"/></g>' for _ in range(34))
    vaga = "".join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{q*3.4:.1f}" fill="{p["vaga"]}" opacity=".2"/><circle cx="{x:.0f}" cy="{y:.0f}" r="{q:.1f}" fill="{p["vaga"]}"/>' for x, y, q in [(r.uniform(150, 1450), r.uniform(300, 760), r.uniform(3, 6)) for _ in range(p["nv"])])
    return f'''<defs>{_grad("ceu", *p["ceu"])}</defs><rect width="1600" height="900" fill="url(#ceu)"/>{_estrelas(r, p["est"], 330)}{p["astro"]}{longe}<path d="M0 540Q400 500 800 536T1600 520V900H0Z" fill="{p["chao"]}"/><path d="M740 530Q800 600 700 680T560 900H1040Q960 780 900 690T830 530Z" fill="{p["trilha"]}"/>{p["raios"]}{perto}<path d="M0 720Q240 690 470 780T560 900H0ZM1600 720Q1320 690 1120 790T1040 900H1600Z" fill="{p["g"][0]}"/>{capim}{flores}{vaga}
<g transform="translate(1130 800)"><path d="M-14 0q4-40 0-50h28q-4 20 2 50Z" fill="#fff4df"/><path d="M-50 -44Q-44 -96 0 -96T50 -44Q0 -28 -50 -44Z" fill="#e2483d"/><circle cx="-22" cy="-62" r="8" fill="#fff"/><circle cx="8" cy="-78" r="9" fill="#fff"/><circle cx="28" cy="-56" r="6" fill="#fff"/></g>'''


FLORESTA_DIA = dict(ceu=[(0, "#6cc4e8"), (.5, "#dff6e4")], est=0, astro="", t2="#8aa88a", c2=["#9fd0a4", "#8cc398", "#b2dcb0"], t1="#6e4a32", c1=["#3f9a52", "#2f8548", "#56b25a", "#6cc06a"], chao="#7cc46c", trilha="#e6cd9a", raios='<path d="M560 0L300 900H560L760 0ZM900 0L820 900H1010L1010 0Z" fill="#fffbd8" opacity=".22"/>', g=["#4aa355", "#3a8f4a", "#66bb62"], fl=["#fff", "#ffc9d6", "#ffe9a8"], vaga="#fffbd8", nv=16)
FLORESTA_NOITE = dict(ceu=[(0, "#0c1440"), (.6, "#33508a")], est=110, astro='<circle cx="800" cy="190" r="130" fill="#dfe9ff" opacity=".18"/><circle cx="800" cy="190" r="78" fill="#f7f4dc"/><circle cx="776" cy="170" r="14" fill="#e2dfc0"/><circle cx="824" cy="214" r="10" fill="#e2dfc0"/>', t2="#24386b", c2=["#2b477a", "#264071", "#335388"], t1="#1c1a38", c1=["#17304f", "#132845", "#1e3b5c"], chao="#24476a", trilha="#5a76a0", raios="", g=["#14304a", "#0f273e", "#1c3e5a"], fl=["#a9c4ff", "#d3b9ff", "#8fe0e0"], vaga="#ffe98a", nv=46)


def rua_noite() -> str:
    r = random.Random(44)
    def predio(x, w, h, cor):
        jan = "".join(f'<rect x="{x+16+i*34}" y="{620-h+24+j*44}" width="20" height="26" fill="{r.choice(["#ffd77a","#ffeab0","#2c2f5c","#2c2f5c","#8fc4ff"])}"/>' for i in range((w - 24) // 34) for j in range((h - 40) // 44))
        return f'<rect x="{x}" y="{620-h}" width="{w}" height="{h}" fill="{cor}"/>{jan}'
    fundo = "".join(f'<rect x="{x}" y="{560-h}" width="{w}" height="{h+60}" fill="#2a2d66"/>' for x, w, h in [(560 + i * 62, 54, r.randint(90, 300)) for i in range(9)])
    loja = lambda x, cor, cl, sim: f'<g transform="translate({x} 0)"><rect y="360" width="280" height="300" fill="#3a2f55"/><rect x="18" y="450" width="160" height="150" fill="#ffe2a0"/><rect x="196" y="450" width="66" height="210" fill="#ffd27a"/><path d="M98 450V600M18 525H178" stroke="#3a2f55" stroke-width="7"/><path d="M-10 420H290L272 460H8Z" fill="{cor}"/>{"".join(f"<path d=\"M{i*60+20} 420h30l-2 40h-26Z\" fill=\"#fff4df\"/>" for i in range(5))}<rect x="40" y="366" width="200" height="44" rx="8" fill="{cl}"/>{sim}</g>'
    lanternas = "".join(f'<path d="M{x} {y-34}v12" stroke="#1c1a38" stroke-width="4"/><circle cx="{x}" cy="{y}" r="58" fill="#ff7a4a" opacity=".22"/><ellipse cx="{x}" cy="{y}" rx="24" ry="28" fill="#f2583d"/><path d="M{x-22} {y-10}H{x+22}M{x-24} {y+2}H{x+24}M{x-20} {y+14}H{x+20}" stroke="#ffb56a" stroke-width="3"/>' for x, y in [(330 + i * 118, 208 + 46 * math.sin(math.pi * i / 8)) for i in range(9)])
    fio = '<path d="M250 150Q800 236 1350 150" stroke="#1c1a38" stroke-width="5" fill="none"/>'
    poste = lambda x, s: f'<path d="M{x} 760V250Q{x} 214 {x+s*46} 214" stroke="#1c1a38" stroke-width="13" fill="none"/><path d="M{x+s*24} 210h{s*56}v16h{-s*56}Z" fill="#1c1a38"/><path d="M{x+s*30} 228L{x-s*70} 760H{x+s*190}L{x+s*76} 228Z" fill="#ffe9a8" opacity=".14"/><circle cx="{x+s*52}" cy="232" r="13" fill="#fff3c4"/>'
    reflexos = "".join(f'<ellipse cx="{x}" cy="{y}" rx="{w}" ry="5" fill="{c}" opacity=".35"/>' for x, y, w, c in [(r.uniform(420, 1180), r.uniform(680, 880), r.uniform(20, 80), r.choice(["#ffd77a", "#f2583d", "#8fc4ff", "#ff9ac0"])) for _ in range(34)])
    return f'''<defs>{_grad("ceu", (0, "#0f1240"), (.7, "#5a3f8a"), (1, "#a45a8e"))}</defs><rect width="1600" height="900" fill="url(#ceu)"/>{_estrelas(r, 90, 300)}<circle cx="1010" cy="110" r="46" fill="#fff6d8"/>{fundo}{predio(-10, 300, 500, "#23234f")}{predio(300, 190, 400, "#2e2b60")}{predio(1330, 290, 520, "#23234f")}{predio(1130, 190, 380, "#2e2b60")}
{loja(20, "#e2483d", "#ff9ac0", '<circle cx="140" cy="388" r="13" fill="#fff"/><path d="M80 388h34M166 388h34" stroke="#fff" stroke-width="7" stroke-linecap="round"/>')}{loja(1300, "#2c9c8f", "#8fe0f5", '<path d="M124 378h30q0 24-15 24t-15-24ZM154 382q14 0 0 12" fill="none" stroke="#22585a" stroke-width="6"/>')}
<path d="M0 650H560L300 900H0ZM1600 650H1040L1300 900H1600Z" fill="#4a4674"/><path d="M560 650H1040L1300 900H300Z" fill="#26264e"/><path d="M560 650L300 900M1040 650L1300 900" stroke="#6f6aa0" stroke-width="9"/>{"".join(f'<path d="M{620+i*62} 700h36l8 26h-46Z" fill="#fff" opacity=".45"/>' for i in range(6))}{reflexos}{poste(360, 1)}{poste(1240, -1)}{fio}{lanternas}'''


def estacao() -> str:
    r = random.Random(52)
    janela = lambda x, w=118: f'<rect x="{x}" y="352" width="{w}" height="104" rx="10" fill="#bfe6f7"/><path d="M{x+16} 440L{x+56} 366M{x+44} 444L{x+80} 372" stroke="#fff" stroke-width="9" opacity=".7"/>'
    porta = lambda x: f'<rect x="{x}" y="330" width="150" height="250" fill="#f4f6fb" stroke="#97a1ba" stroke-width="6"/><path d="M{x+75} 330V580" stroke="#97a1ba" stroke-width="6"/><rect x="{x+14}" y="352" width="48" height="110" rx="6" fill="#bfe6f7"/><rect x="{x+88}" y="352" width="48" height="110" rx="6" fill="#bfe6f7"/>'
    coluna = lambda x: f'<rect x="{x}" y="96" width="44" height="620" fill="#5f7f94"/><rect x="{x}" y="96" width="13" height="620" fill="#86a6ba"/><path d="M{x-60} 96L{x} 190M{x+104} 96L{x+44} 190" stroke="#5f7f94" stroke-width="15"/>'
    return f'''<defs>{_grad("ceu", (0, "#3f9fe6"), (.6, "#d5f1fc"))}</defs><rect width="1600" height="900" fill="url(#ceu)"/>{_nuvem(r, 420, 280, 420)}{_nuvem(r, 1240, 260, 380)}<path d="M0 330Q260 250 540 310T1080 290T1600 300V600H0Z" fill="#6fb596"/>
<path d="M0 262H1600" stroke="#4a5a70" stroke-width="5"/><g><rect x="-20" y="290" width="1640" height="300" rx="16" fill="#f4f6fb"/><rect x="-20" y="476" width="1640" height="40" fill="#2c9c8f"/><rect x="-20" y="524" width="1640" height="12" fill="#f2c14b"/><rect x="-20" y="290" width="1640" height="26" rx="12" fill="#c5cde0"/>{janela(20)}{janela(156)}{porta(300)}{janela(476)}{janela(612)}{janela(748)}{porta(890)}{janela(1066)}{janela(1202)}{janela(1338)}{porta(1470)}<path d="M-20 590H1620V616H-20Z" fill="#4a5266"/></g>
<rect y="610" width="1600" height="40" fill="#39404f"/><rect y="646" width="1600" height="254" fill="#c9c6c0"/><rect y="646" width="1600" height="14" fill="#eeece7"/><rect y="676" width="1600" height="34" fill="#f2c14b"/>{"".join(f'<circle cx="{x}" cy="{y}" r="4" fill="#c4922a"/>' for x in range(12, 1600, 24) for y in (685, 701))}{"".join(f'<path d="M{x} 710L{800+(x-800)*1.7:.0f} 900" stroke="#b3afa8" stroke-width="4"/>' for x in range(-100, 1800, 150))}<path d="M0 780H1600M0 850H1600" stroke="#b3afa8" stroke-width="4"/>
<rect width="1600" height="66" fill="#46586c"/><path d="M0 66H1600V98H0Z" fill="#6c8296"/>{coluna(130)}{coluna(760)}{coluna(1420)}
<path d="M500 98V130M700 98V130" stroke="#39404f" stroke-width="8"/><rect x="450" y="130" width="300" height="86" rx="8" fill="#22304a"/><path d="M480 160h120M480 188h80" stroke="#ffd77a" stroke-width="10" stroke-linecap="round"/><path d="M640 174h64m-22-20l24 20l-24 20" stroke="#8fe0a8" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M1080 98V122" stroke="#39404f" stroke-width="8"/><circle cx="1080" cy="162" r="42" fill="#fff" stroke="#39404f" stroke-width="7"/><path d="M1080 162V136M1080 162l20 8" stroke="#39404f" stroke-width="6" stroke-linecap="round"/>
<g><path d="M960 640H1300" stroke="#a8703f" stroke-width="20" stroke-linecap="round"/><path d="M960 690H1300" stroke="#c48a54" stroke-width="26" stroke-linecap="round"/><path d="M1000 640V760M1260 640V760" stroke="#39404f" stroke-width="12"/></g><g><rect x="250" y="540" width="130" height="230" rx="10" fill="#e2483d" stroke="#8e1f22" stroke-width="5"/><rect x="266" y="560" width="98" height="110" fill="#fff4df"/>{"".join(f'<rect x="{274+i*22}" y="{570+j*50}" width="15" height="36" rx="5" fill="{["#3d5a9e","#2c9c8f","#f2c14b","#e2715a"][(i+j)%4]}"/>' for i in range(4) for j in range(2))}<rect x="284" y="700" width="62" height="36" fill="#6d1a14"/></g>'''


def castelo() -> str:
    r = random.Random(61)
    torre = lambda x, y, w, h, c, t: (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/><rect x="{x}" y="{y}" width="{w*.28:.0f}" height="{h}" fill="#fff" opacity=".28"/><rect x="{x-8}" y="{y-6}" width="{w+16}" height="20" fill="#cfc3dc"/><path d="M{x-20} {y}L{x+w/2} {y-w*1.7:.0f}L{x+w+20} {y}Z" fill="{t}"/><path d="M{x-20} {y}L{x+w/2} {y-w*1.7:.0f}L{x+w*.4:.0f} {y}Z" fill="#fff" opacity=".2"/>'
                                      f'<path d="M{x+w/2} {y-w*1.7:.0f}v-44l44 13l-44 15" fill="#f2c14b" stroke="#7a5b7e" stroke-width="4"/><path d="M{x+w/2-13} {y+92}V{y+58}q13-24 26 0V{y+92}Z" fill="#6a5a94"/><path d="M{x+w/2-13} {y+182}V{y+148}q13-24 26 0V{y+182}Z" fill="#6a5a94"/>')
    ameia = lambda x0, x1, y, c: "".join(f'<rect x="{x}" y="{y-20}" width="22" height="24" fill="{c}"/>' for x in range(x0, x1, 38))
    flores = "".join(f'<circle cx="{r.uniform(0,1600):.0f}" cy="{r.uniform(735,890):.0f}" r="{r.uniform(5,10):.0f}" fill="{r.choice(["#fff","#ffc9d6","#ffe9a8","#d3b9ff"])}"/>' for _ in range(120))
    arv = "".join(f'<rect x="{x-7}" y="{y-20}" width="14" height="40" fill="#7a5238"/><path d="M{x} {y-150*k:.0f}L{x+46*k:.0f} {y}H{x-46*k:.0f}Z" fill="{r.choice(["#4a9a6c","#3f8a60","#5cab78"])}"/>' for x, y, k in [(r.choice((r.uniform(0, 420), r.uniform(1180, 1600))), r.uniform(600, 700), r.uniform(.7, 1.2)) for _ in range(26)])
    return f'''<defs>{_grad("ceu", (0, "#5a8fe0"), (.45, "#bfe0fa"), (.7, "#ffe9dc"))}</defs><rect width="1600" height="900" fill="url(#ceu)"/>{_nuvem(r, 300, 380, 440, "#fff", "#cfd8f5")}{_nuvem(r, 1330, 420, 520, "#fff", "#cfd8f5")}{_nuvem(r, 1130, 170, 230, "#fff", "#cfd8f5")}
<path d="M0 520L200 330L330 450L520 280L700 470L980 300L1160 440L1350 310L1600 500V700H0Z" fill="#a9b9e0"/><path d="M200 330l-52 50l40-6l26 24l24-26l30 8ZM520 280l-60 62l44-8l26 26l30-30l36 14ZM980 300l-68 44l48-2l24 24l30-26l36 10ZM1350 310l-54 38l42-2l22 22l24-24l30 8Z" fill="#fff"/><path d="M0 600Q300 500 620 560T1200 550T1600 570V760H0Z" fill="#86c290"/>
{torre(600, 300, 74, 300, "#ded3ea", "#6f7fd0")}{torre(926, 300, 74, 300, "#ded3ea", "#6f7fd0")}{torre(740, 220, 120, 380, "#efe7f5", "#5a6cc4")}<rect x="560" y="430" width="480" height="210" fill="#ebe2f2"/>{ameia(560, 1040, 432, "#ebe2f2")}{torre(510, 400, 92, 250, "#e4daee", "#8a6fc0")}{torre(998, 400, 92, 250, "#e4daee", "#8a6fc0")}
<path d="M740 640V540Q740 474 800 474T860 540V640Z" fill="#7a5238" stroke="#cfc3dc" stroke-width="13"/><path d="M770 640V492M800 640V474M830 640V492M740 560H860M740 604H860" stroke="#5c3a24" stroke-width="5"/>{"".join(f'<path d="M{x-13} 560V520q13-22 26 0V560Z" fill="#6a5a94"/>' for x in (650, 700, 900, 950))}<path d="M686 440h28v64l-14-12l-14 12ZM886 440h28v64l-14-12l-14 12Z" fill="#e2483d"/>
<path d="M0 640Q400 600 800 636T1600 620V900H0Z" fill="#6fbb78"/>{arv}<path d="M744 636Q820 700 700 770T560 900H1040Q1000 780 920 720T856 636Z" fill="#ecdcb4"/><path d="M0 740Q260 710 500 790T590 900H0ZM1600 740Q1330 710 1130 800T1020 900H1600Z" fill="#56a862"/>{flores}'''


CENARIOS = {
    "quarto-dia": lambda: _quarto(False), "quarto-noite": lambda: _quarto(True), "escola": sala_aula, "biblioteca": biblioteca,
    "cafe": cafe, "rua-noite": rua_noite, "estacao": estacao, "praia-dia": lambda: _praia(PRAIA_DIA), "praia-tarde": lambda: _praia(PRAIA_TARDE),
    "floresta-dia": lambda: _floresta(FLORESTA_DIA), "floresta-noite": lambda: _floresta(FLORESTA_NOITE), "castelo": castelo,
}
