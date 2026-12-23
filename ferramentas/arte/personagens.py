"""Personagens da galeria: rosto comum, mais cabelo, roupa e paleta de cada um.

Tudo é SVG escrito em código, sem gerador de imagem. O quadro é 600 x 900.
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass, field
from typing import Callable

HUMORES = ["normal", "feliz", "triste", "brava", "surpresa", "envergonhada"]


@dataclass
class Pele:
    base: str
    sombra: str
    borda: str
    rubor: str = "#ff8f86"
    boca: str = "#a3483f"


CLARA = Pele("#ffe3d0", "#f3b79f", "#a8614f")
ROSADA = Pele("#ffd9c4", "#eea88f", "#9c5546")
MORENA = Pele("#e2ab7e", "#c4845a", "#7a4529", "#e8705c", "#8a3a2c")
PARDA = Pele("#c98d62", "#a66b45", "#5f3520", "#d9604e", "#742d22")
NEGRA = Pele("#8d5a3f", "#6e412c", "#3d2015", "#c9503f", "#2f0f0a")
RETINTA = Pele("#70432f", "#55301f", "#2c160d", "#c4503f", "#1f0805")


@dataclass
class Cabelo:
    base: str
    escuro: str
    luz: str
    traco: str


@dataclass
class Pessoa:
    nome: str
    pele: Pele
    cabelo: Cabelo
    iris: tuple[str, str]
    penteado: Callable[[Cabelo], tuple[str, str]]
    roupa: Callable[[], str]
    oculos: str = ""
    orelhas: bool = False
    rugas: bool = False
    barba: bool = False
    extra: str = ""
    atras: str = ""


# ---------------------------------------------------------------------- rosto

ROSTO = "M206 226C205 284 218 316 258 345Q300 373 342 345C382 316 395 284 394 226C392 150 350 120 300 120C250 120 208 150 206 226Z"


def _olho(cx: float, lado: int, humor: str, c1: str, c2: str, traco: str, borda: str) -> str:
    y = 270
    x = lambda d: cx + lado * d
    if humor == "feliz":
        return (f'<path d="M{x(-25)} {y+8}Q{x(0)} {y-26} {x(27)} {y+6}" fill="none" stroke="{traco}" stroke-width="8" stroke-linecap="round"/>'
                f'<path d="M{x(22)} {y-2}l{lado*13} -5" stroke="{traco}" stroke-width="5" stroke-linecap="round"/>')
    aberto = humor == "surpresa"
    topo, base = (y - 36, y + 29) if aberto else (y - 28, y + 27)
    if humor in ("triste", "brava"):
        topo = y - 22
    rx, ry = (14, 20) if aberto else (20, 27)
    olhar = 6 if humor == "envergonhada" else 0  # desvia o olhar para o lado e para baixo
    ox, oy = cx + olhar, y + olhar
    branco = f"M{x(-26)} {y-4}Q{x(-16)} {topo} {x(4)} {topo}Q{x(27)} {topo+3} {x(28)} {y+2}Q{x(24)} {base} {x(2)} {base}Q{x(-22)} {base-1} {x(-26)} {y-4}Z"
    cid = f"e{int(cx)}"
    fora = {"triste": y + 8, "brava": y - 8}.get(humor, y - 2)
    return f'''<clipPath id="{cid}"><path d="{branco}"/></clipPath><linearGradient id="i{cid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{c1}"/><stop offset=".5" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient>
<path d="{branco}" fill="#fff"/><g clip-path="url(#{cid})"><ellipse cx="{ox}" cy="{oy+1}" rx="{rx}" ry="{ry}" fill="url(#i{cid})"/><ellipse cx="{ox}" cy="{oy-1}" rx="{rx*.42:.1f}" ry="{ry*.45:.1f}" fill="{traco}"/><ellipse cx="{ox}" cy="{oy+ry*.62:.1f}" rx="{rx*.6:.1f}" ry="{ry*.22:.1f}" fill="#fff" opacity=".45"/><path d="{branco}" fill="none" stroke="#7d86b5" stroke-opacity=".35" stroke-width="13" transform="translate(0,-5)"/></g>
<ellipse cx="{ox-7}" cy="{oy-11}" rx="6.5" ry="8" fill="#fff"/><circle cx="{ox+8}" cy="{oy+11}" r="3.6" fill="#fff"/>
<path d="M{x(-28)} {y-1}Q{x(-16)} {topo-4} {x(4)} {topo-4}Q{x(27)} {topo-1} {x(31)} {fora}L{x(38)} {fora-6}Q{x(34)} {topo-10} {x(6)} {topo-12}Q{x(-20)} {topo-10} {x(-28)} {y-1}Z" fill="{traco}"/>
<path d="M{x(8)} {base+1}Q{x(20)} {base-1} {x(26)} {y+14}" fill="none" stroke="{traco}" stroke-width="3" stroke-linecap="round"/>
<path d="M{x(-14)} {topo-17}Q{x(6)} {topo-23} {x(24)} {topo-13}" fill="none" stroke="{borda}" stroke-opacity=".6" stroke-width="2.5" stroke-linecap="round"/>'''


def _sobrancelhas(humor: str, cor: str) -> str:
    dentro, fora, meio = {"feliz": (212, 214, 202), "surpresa": (203, 208, 194), "triste": (207, 224, 208),
                          "brava": (232, 206, 212), "envergonhada": (209, 220, 206)}.get(humor, (216, 214, 206))
    return "".join(f'<path d="M{300+s*26} {dentro}Q{300+s*48} {meio} {300+s*72} {fora}" fill="none" stroke="{cor}" stroke-width="{8 if humor == "brava" else 6}" stroke-linecap="round"/>' for s in (-1, 1))


def _boca(humor: str, c: str) -> str:
    linha = lambda d: f'<path d="{d}" fill="none" stroke="{c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
    return {
        "feliz": '<path d="M278 320Q300 327 322 320Q320 347 300 347Q280 347 278 320Z" fill="#7d262b"/><path d="M287 339Q300 331 313 339Q308 347 300 347Q292 347 287 339Z" fill="#f08a86"/><path d="M282 322Q300 328 318 322L317 326Q300 331 283 326Z" fill="#fff"/>',
        "surpresa": '<ellipse cx="300" cy="333" rx="9" ry="12" fill="#7d262b"/><path d="M293 339Q300 333 307 339Q304 345 300 345Q296 345 293 339Z" fill="#f08a86"/>',
        "triste": linha("M288 335Q300 326 312 335"),
        "brava": f'<path d="M282 338Q300 318 318 338Q300 332 282 338Z" fill="#7d262b" stroke="{c}" stroke-width="3.5" stroke-linejoin="round"/>',
        "envergonhada": linha("M284 332Q292 325 300 331T316 330"),
    }.get(humor, linha("M284 326Q300 338 316 326"))


def _rugas(s: Pele) -> str:
    return "".join(f'<path d="M{300+k*30} 306Q{300+k*42} 318 {300+k*38} 332M{300+k*84} 284l{k*12} -5M{300+k*84} 291l{k*11} 3" fill="none" stroke="{s.borda}" stroke-width="2.5" stroke-linecap="round" opacity=".55"/>' for k in (-1, 1))


def _barba(s: Pele, c: Cabelo) -> str:
    return (f'<path d="M222 296C228 326 240 340 260 352Q300 380 340 352C360 340 372 326 378 296C368 312 352 318 336 314Q300 302 264 314C248 318 232 312 222 296Z" fill="{c.base}" stroke="{c.traco}" stroke-width="3" stroke-linejoin="round"/>'
            f'<ellipse cx="300" cy="333" rx="27" ry="13" fill="{s.base}"/>')


def _cabeca(p: Pessoa, humor: str) -> str:
    s_, c = p.pele, p.cabelo
    forca = {"feliz": .5, "envergonhada": .8}.get(humor, .3)
    rubor = "".join(
        f'<ellipse cx="{300+s*68}" cy="307" rx="{25 if humor == "envergonhada" else 21}" ry="{12 if humor == "envergonhada" else 10}" fill="{s_.rubor}" opacity="{forca}"/>'
        f'<path d="M{300+s*68-9} 311l5-9M{300+s*68+1} 311l5-9" stroke="{s_.boca}" stroke-width="2.5" stroke-linecap="round" opacity=".5"/>' for s in (-1, 1))
    traco = c.traco if p.nome not in ("rosa", "tomas") else "#2c2a38"
    rugas = _rugas(s_) if p.rugas else ""
    barba = _barba(s_, c) if p.barba else ""
    lagrima = "".join(f'<path d="M{x} 300q-7 13 0 18q7-5 0-18Z" fill="#8fd3f5" stroke="#4a9ac4" stroke-width="2"/>' for x in (226, 374)) if humor == "triste" else ""
    marca = "M352 140q8 8 2 18M372 144q-10 4-8 16M350 166q10-2 14 6"
    irrita = (f'<g fill="none" stroke-linecap="round" transform="translate(361 156) scale(1.45) translate(-361 -156)"><path d="{marca}" stroke="#fff" stroke-width="10"/><path d="{marca}" stroke="#d8342f" stroke-width="5"/></g>'
              if humor == "brava" else "")
    # As sobrancelhas vão por cima da franja, convenção do mangá: sem isso, a expressão some.
    irrita = _sobrancelhas(humor, traco if p.cabelo.base != "#d9d6e2" else "#77728c") + irrita
    return (f'<path d="{ROSTO}" fill="{s_.base}" stroke="{s_.borda}" stroke-width="3.5"/>'
            f'<clipPath id="face"><path d="{ROSTO}"/></clipPath><path clip-path="url(#face)" d="M190 110H410V236Q372 226 352 244Q330 216 300 240Q268 214 246 246Q226 226 190 244Z" fill="{s_.sombra}" opacity=".6"/>'
            f'{barba}{rubor}{_olho(252, -1, humor, *p.iris, traco, s_.borda)}{_olho(348, 1, humor, *p.iris, traco, s_.borda)}'
            f'<path d="M302 298q5 7 -3 9" fill="none" stroke="{s_.borda}" stroke-width="3" stroke-linecap="round"/>{rugas}{_boca(humor, s_.boca)}{lagrima}'), irrita


def _pescoco(s: Pele) -> str:
    return (f'<path d="M266 330V398Q262 424 214 436L300 520L386 436Q338 424 334 398V330Z" fill="{s.base}" stroke="{s.borda}" stroke-width="3.5"/>'
            f'<path d="M267 340Q300 384 333 340V378Q300 408 267 378Z" fill="{s.sombra}"/>'
            f'<path d="M240 446Q268 456 282 450M360 446Q332 456 318 450" stroke="{s.sombra}" stroke-width="3.5" fill="none" stroke-linecap="round"/>')


def _corpo(partes: str) -> str:
    return f'<g transform="translate(300 428) scale(.86 .9) translate(-300 -428)">{partes}</g>'


def _orelhas(s: Pele) -> str:
    return "".join(f'<path d="M{300+k*92} 256Q{300+k*120} 244 {300+k*114} 280Q{300+k*108} 306 {300+k*88} 300Z" fill="{s.base}" stroke="{s.borda}" stroke-width="3.5"/>' for k in (-1, 1))


def _oculos(cor: str) -> str:
    aro = "".join(f'<rect x="{x}" y="238" width="78" height="64" rx="26" fill="#fff" fill-opacity=".14" stroke="{cor}" stroke-width="5.5"/><path d="M{x+16} 252l-6 18" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>' for x in (212, 310))
    return aro + f'<path d="M290 264Q300 256 310 264M212 262L198 256M388 262L402 256" fill="none" stroke="{cor}" stroke-width="5.5" stroke-linecap="round"/>'


# ------------------------------------------------------------------- penteados

def _mechas(d: str, c: Cabelo) -> str:
    return f'<path d="{d}" stroke="{c.traco}" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>'


def _tufos(pontos: list[tuple[float, float, float]], cor: str, traco: str) -> str:
    """Nuvem de cachos: contorno primeiro, miolo por cima, para ler como uma massa só."""
    fora = "".join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r+4:.0f}"/>' for x, y, r in pontos)
    dentro = "".join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.0f}"/>' for x, y, r in pontos)
    return f'<g fill="{traco}">{fora}</g><g fill="{cor}">{dentro}</g>'


def _caracois(pontos: list[tuple[float, float, float]], cor: str) -> str:
    return "".join(f'<path d="M{x-r*.5:.0f} {y:.0f}q{r*.1:.0f}-{r*.7:.0f} {r*.6:.0f}-{r*.5:.0f}t{r*.1:.0f} {r*.7:.0f}" fill="none" stroke="{cor}" stroke-width="4" stroke-linecap="round" opacity=".75"/>' for x, y, r in pontos)


FRANJA_PONTAS = "M300 76C214 74 178 128 176 214C174 270 182 330 190 372C196 344 204 322 210 300C208 272 212 250 222 232C224 250 228 258 236 264C238 232 248 206 262 188C262 216 268 236 280 250C284 222 294 200 310 184C316 212 326 234 344 250C344 226 346 208 350 194C364 212 374 234 378 262C384 252 386 244 387 234C392 254 393 276 390 300C396 322 404 344 410 372C418 330 426 270 424 214C422 128 386 74 300 76Z"
BRILHO = "M198 190Q206 162 224 142L230 160Q240 142 254 132L258 150Q276 134 298 130L302 146Q326 130 348 138L346 154Q366 150 380 166L376 176Q392 182 400 200Q388 188 372 186L370 176Q354 166 342 168L338 158Q318 152 302 160L296 152Q272 154 258 166L250 158Q238 164 230 178L222 170Q208 178 198 190Z"


def _franja(c: Cabelo) -> str:
    return (f'<path d="{FRANJA_PONTAS}" fill="{c.base}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
            + _mechas("M262 188C266 160 278 136 296 118M310 184C308 160 314 138 326 122M350 194C350 172 346 152 340 138M222 232C224 200 234 170 252 146", c)
            + f'<path d="{BRILHO}" fill="{c.luz}" opacity=".75"/>')


def longo(c: Cabelo) -> tuple[str, str]:
    tras = (f'<path d="M300 84C176 84 168 190 170 290C172 420 138 520 120 640C150 628 160 618 168 606C166 650 158 680 146 712C190 694 210 660 220 622L380 622C392 664 412 694 456 712C442 680 434 650 432 606C440 618 452 628 480 640C462 520 428 420 430 290C432 190 424 84 300 84Z" fill="{c.escuro}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
            + _mechas("M186 360C184 460 160 540 146 610M412 360C416 460 440 540 454 610M204 440C204 520 196 590 180 650M396 440C396 520 404 590 420 650", c))
    return tras, _franja(c)


def chanel(c: Cabelo) -> tuple[str, str]:
    tras = f'<path d="M300 86C180 86 162 190 166 290C168 350 160 384 148 412C190 424 220 412 236 396H364C380 412 410 424 452 412C440 384 432 350 434 290C438 190 420 86 300 86Z" fill="{c.escuro}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
    frente = (f'<path d="M300 78C210 76 172 136 172 224C172 296 174 350 160 394C196 388 214 350 212 300C212 276 216 258 226 240C262 236 306 220 336 176C344 208 364 232 388 244C390 264 390 282 388 300C386 350 404 388 440 394C426 350 428 296 428 224C428 136 390 76 300 78Z" fill="{c.base}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
              + _mechas("M336 176C338 156 336 136 328 118M226 240C226 206 244 170 276 148M260 232C274 206 292 184 312 168M190 250C188 300 190 340 184 370M410 250C412 300 410 340 416 370", c)
              + f'<path d="M194 196Q202 160 226 138L232 156Q250 138 276 130L278 146Q306 130 330 134L328 148Q360 138 384 158L380 168Q398 180 406 204Q392 188 374 184L368 174Q346 162 328 168L320 160Q298 158 280 170L270 160Q248 168 234 184L226 174Q208 182 194 196Z" fill="{c.luz}" opacity=".8"/>')
    return tras, frente


def curto(c: Cabelo) -> tuple[str, str]:
    tras = f'<path d="M300 92C206 92 184 160 188 250L204 330L226 300H374L396 330L412 250C416 160 394 92 300 92Z" fill="{c.escuro}" stroke="{c.traco}" stroke-width="4"/>'
    frente = (f'<path d="M184 262C164 180 190 96 262 84C256 74 252 70 244 62C274 62 290 68 302 78C314 62 330 56 352 54C346 64 344 70 344 80C410 96 438 176 416 262C410 246 404 236 396 228C396 246 392 260 386 270C380 236 368 214 350 196C352 220 348 238 340 252C330 224 314 204 292 190C296 214 290 234 276 250C270 232 264 220 256 210C246 230 230 250 214 268C214 254 212 244 208 234C198 242 190 250 184 262Z" fill="{c.base}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
              + _mechas("M256 210C256 180 264 150 282 128M350 196C346 170 338 150 324 132M292 190C292 168 298 148 306 136M386 226C386 196 378 170 366 152M214 226C216 196 226 168 240 150", c)
              + f'<path d="M206 176Q216 148 238 132L244 146Q262 128 288 124L290 138Q318 122 344 132L344 146Q372 148 390 178Q370 164 348 164L340 154Q316 146 296 156L286 146Q264 150 250 164L240 154Q222 160 206 176Z" fill="{c.luz}" opacity=".65"/>')
    return tras, frente


def espetado(c: Cabelo) -> tuple[str, str]:
    tras = f'<path d="M300 96C206 96 176 170 184 262L170 300L206 296L212 330L236 300H364L388 330L394 296L430 300L416 262C424 170 394 96 300 96Z" fill="{c.escuro}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
    frente = (f'<path d="M186 270C172 240 168 214 172 196L142 196C150 172 164 154 184 140L160 118C186 106 210 104 230 108L226 68C252 74 272 84 284 96L306 46C322 62 332 80 336 96L380 66C382 88 378 104 370 116L420 112C412 134 404 144 396 150C416 166 428 184 432 206L412 204C420 226 420 250 414 272C408 256 402 244 394 234L388 262C378 236 366 216 350 202L344 246C330 226 318 210 304 196L282 244C274 230 268 218 264 206C248 224 234 242 222 264L210 236C200 246 192 258 186 270Z" fill="{c.base}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
              + _mechas("M264 206C264 178 272 152 288 132M350 202C350 176 344 154 334 138M304 196C306 172 310 154 316 140M210 236C210 206 220 178 236 158M394 234C392 204 384 178 370 160", c)
              + f'<path d="M204 180Q216 150 240 138L246 154Q268 134 292 130L294 146Q320 132 346 142L344 156Q374 158 392 184Q370 170 348 172L338 162Q314 156 296 166L286 156Q262 160 248 174L238 164Q220 170 204 180Z" fill="{c.luz}" opacity=".8"/>')
    return tras, frente


def marias(c: Cabelo) -> tuple[str, str]:
    cauda = lambda s: (f'<path d="M{300+s*112} 150C{300+s*196} 120 {300+s*232} 200 {300+s*220} 300C{300+s*212} 390 {300+s*236} 460 {300+s*262} 520C{300+s*222} 520 {300+s*198} 506 {300+s*184} 486C{300+s*186} 520 {300+s*180} 546 {300+s*168} 566C{300+s*140} 500 {300+s*136} 400 {300+s*142} 320C{300+s*146} 260 {300+s*138} 210 {300+s*112} 196Z" fill="{c.base}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
                       + _mechas(f"M{300+s*150} 178C{300+s*190} 220 {300+s*182} 330 {300+s*184} 440M{300+s*176} 166C{300+s*214} 230 {300+s*200} 320 {300+s*212} 450", c)
                       + f'<path d="M{300+s*172} 236Q{300+s*192} 228 {300+s*212} 240L{300+s*210} 262Q{300+s*192} 250 {300+s*176} 258Z" fill="{c.luz}" opacity=".8"/>')
    tras = f'<path d="M300 88C190 88 172 180 178 280L196 350H404L422 280C428 180 410 88 300 88Z" fill="{c.escuro}" stroke="{c.traco}" stroke-width="4"/>' + cauda(-1) + cauda(1)
    lacos = "".join(f'<circle cx="{300+s*122}" cy="164" r="19" fill="#ffd35c" stroke="#8a5a14" stroke-width="4"/><circle cx="{300+s*122-5}" cy="158" r="5" fill="#fff" opacity=".8"/>' for s in (-1, 1))
    return tras, _franja(c) + lacos


def hime(c: Cabelo) -> tuple[str, str]:
    tras = f'<path d="M300 82C176 82 166 190 168 300L150 700H232L240 420H360L368 700H450L432 300C434 190 424 82 300 82Z" fill="{c.escuro}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>' + _mechas("M188 380L176 690M208 420L204 690M412 380L424 690M392 420L396 690", c)
    frente = (f'<path d="M300 76C212 74 174 132 172 220L166 392H214L216 236Q300 222 384 236L386 392H434L428 220C426 132 388 74 300 76Z" fill="{c.base}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
              + _mechas("M246 230C246 196 256 160 276 132M282 226C282 190 288 158 298 130M318 226C318 190 314 158 306 130M354 230C354 196 344 160 326 132M192 250L188 384M408 250L412 384", c)
              + f'<path d="M190 196Q214 142 300 136Q386 142 410 196Q382 168 300 164Q218 168 190 196Z" fill="{c.luz}" opacity=".7"/>'
              + '<g stroke="#8e1f22" stroke-width="2.5">' + "".join(f'<path d="M398 150Q{398+30*math.cos(a-.4):.0f} {150+30*math.sin(a-.4):.0f} {398+27*math.cos(a):.0f} {150+27*math.sin(a):.0f}Q{398+30*math.cos(a+.4):.0f} {150+30*math.sin(a+.4):.0f} 398 150Z" fill="#f2665a"/>' for a in [i*math.tau/6 for i in range(6)]) + '</g><circle cx="398" cy="150" r="7" fill="#ffd35c"/>')
    return tras, frente


def coque(c: Cabelo) -> tuple[str, str]:
    tras = (f'<circle cx="300" cy="70" r="54" fill="{c.base}" stroke="{c.traco}" stroke-width="4"/>' + _mechas("M262 76Q300 30 336 66M274 94Q306 56 334 92", c)
            + f'<path d="M300 90C200 90 180 170 186 262L206 320H394L414 262C420 170 400 90 300 90Z" fill="{c.escuro}" stroke="{c.traco}" stroke-width="4"/>')
    frente = (f'<path d="M300 86C212 84 180 146 184 246C188 262 196 276 206 284C206 236 226 200 268 178Q286 168 300 150Q314 168 332 178C374 200 394 236 394 284C404 276 412 262 416 246C420 146 388 84 300 86Z" fill="{c.base}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
              + _mechas("M300 150V100M268 178C238 172 218 188 200 224M332 178C362 172 382 188 400 224M286 160C262 140 232 146 208 180M314 160C338 140 368 146 392 180", c)
              + f'<path d="M216 160Q240 118 286 112Q250 132 232 164ZM384 160Q360 118 314 112Q350 132 368 164Z" fill="{c.luz}" opacity=".7"/>')
    return tras, frente


def crespo(c: Cabelo) -> tuple[str, str]:
    r = random.Random(4)
    volta = [(300 + 142 * math.cos(a), 196 + 136 * math.sin(a), r.uniform(42, 54)) for a in [math.pi * .84 + i * math.pi * 1.32 / 13 for i in range(14)]]
    meio = [(300 + 78 * math.cos(a), 160 + 70 * math.sin(a), 56) for a in [math.pi + i * math.pi / 6 for i in range(7)]]
    tras = _tufos(volta + meio, c.base, c.traco) + _caracois([(x, y, q * .8) for x, y, q in volta + meio], c.luz)
    testa = [(212 + i * 25.2, 172 - 34 * math.sin(math.pi * i / 7), 25) for i in range(8)]
    lados = [(196, 210, 20), (404, 210, 20)]
    frente = _tufos(testa + lados, c.base, c.traco) + _caracois([(x, y, q) for x, y, q in testa], c.luz)
    faixa = '<path d="M186 176C214 104 262 92 300 92C338 92 386 104 414 176" fill="none" stroke="#7a4a10" stroke-width="25"/><path d="M186 176C214 104 262 92 300 92C338 92 386 104 414 176" fill="none" stroke="#f2b632" stroke-width="18"/><path d="M200 152l10-20M232 122l8-18M270 104l4-18M330 104l-4-18M368 122l-8-18M400 152l-10-20" stroke="#d8443a" stroke-width="6"/>'
    return tras, frente + faixa


def cacheado(c: Cabelo) -> tuple[str, str]:
    r = random.Random(9)
    tras = f'<path d="M300 110C214 110 190 170 194 256L206 300H394L406 256C410 170 386 110 300 110Z" fill="{c.escuro}" stroke="{c.traco}" stroke-width="4"/>'
    topo = [(206 + i * 23.5, 176 - 66 * math.sin(math.pi * i / 8) + r.uniform(-5, 5), 29) for i in range(9)] + [(240 + i * 30, 146 - 14 * (i % 2), 30) for i in range(5)] + [(222 + i * 31, 184 - 8 * (i % 2), 19) for i in range(6)]
    return tras, _tufos(topo, c.base, c.traco) + _caracois(topo, c.luz)


def tranca(c: Cabelo) -> tuple[str, str]:
    tras = f'<path d="M300 84C182 84 170 184 174 284L190 420H410L426 284C430 184 418 84 300 84Z" fill="{c.escuro}" stroke="{c.traco}" stroke-width="4"/>'
    frente = (f'<path d="M300 78C212 76 176 136 176 226C176 262 180 292 188 316C202 300 210 276 212 246C254 238 290 212 306 170C322 206 352 232 388 246C390 276 398 300 412 316C420 292 424 262 424 226C424 136 388 76 300 78Z" fill="{c.base}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
              + _mechas("M306 170C308 144 304 120 298 104M212 246C214 210 236 170 272 146M388 246C386 210 364 170 334 146M250 232C262 204 276 184 292 168M352 228C344 204 334 184 320 168", c)
              + f'<path d="M198 196Q208 152 262 128Q232 160 222 192ZM402 196Q392 152 338 128Q368 160 378 192Z" fill="{c.luz}" opacity=".7"/>')
    gomos = "".join(f'<path d="M{x-24} {y}Q{x-30} {y+36} {x} {y+48}Q{x+30} {y+36} {x+24} {y}Q{x} {y+22} {x-24} {y}Z" fill="{c.base}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/><path d="M{x-14} {y+18}Q{x-10} {y+34} {x} {y+38}" stroke="{c.luz}" stroke-width="4" fill="none" stroke-linecap="round"/>'
                    for x, y in [(408 + 9 * math.sin(i * .6), 300 + i * 38) for i in range(8)])
    ponta = f'<rect x="388" y="604" width="40" height="17" rx="7" fill="#f2665a" stroke="#8e1f22" stroke-width="3.5"/><path d="M392 620Q384 664 404 690Q430 664 424 620Z" fill="{c.base}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
    return tras, frente + gomos + ponta


def penteado(c: Cabelo) -> tuple[str, str]:
    tras = f'<path d="M300 100C210 100 190 164 192 250L206 292H394L408 250C410 164 390 100 300 100Z" fill="{c.escuro}" stroke="{c.traco}" stroke-width="4"/>'
    frente = (f'<path d="M190 254C170 170 206 92 300 86C352 82 408 104 416 168C420 200 416 230 410 254C402 236 396 220 392 204C340 208 284 196 246 164C232 186 212 212 206 236Z" fill="{c.base}" stroke="{c.traco}" stroke-width="4" stroke-linejoin="round"/>'
              + _mechas("M246 164C262 140 290 122 324 116M262 174C290 150 330 138 368 142M296 188C326 172 360 166 396 176", c)
              + f'<path d="M222 160Q246 116 306 108Q350 106 380 128Q330 122 296 132Q256 144 240 168Z" fill="{c.luz}" opacity=".65"/>')
    return tras, frente


# ---------------------------------------------------------------------- roupas

TRONCO = "M214 428C146 442 114 466 102 536C90 630 88 770 80 960H520C512 770 510 630 498 536C486 466 454 442 386 428"
BRACOS = "M132 590C130 690 136 790 130 960M468 590C470 690 464 790 470 960"


def cardiga() -> str:
    return f'''<path d="M214 428C150 440 118 462 106 530C94 620 92 760 84 960H516C508 760 506 620 494 530C482 462 450 440 386 428L300 540Z" fill="#fff4df" stroke="#8d6b52" stroke-width="4" stroke-linejoin="round"/>
<path d="M226 426L300 560L374 426L392 440C372 520 352 640 350 960H250C248 640 228 520 208 440Z" fill="#fff" stroke="#8d6b52" stroke-width="3"/>
<path d="M300 548V960" stroke="#c9d3e6" stroke-width="3"/><g fill="#c9d3e6"><circle cx="300" cy="660" r="5"/><circle cx="300" cy="730" r="5"/><circle cx="300" cy="800" r="5"/></g>
<path d="M214 424L300 520L258 560Q216 506 200 440Z M386 424L300 520L342 560Q384 506 400 440Z" fill="#fff" stroke="#8d6b52" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M300 530Q250 494 232 524Q226 560 300 544Q374 560 368 524Q350 494 300 530Z" fill="#e2483d" stroke="#8e1f22" stroke-width="3.5" stroke-linejoin="round"/><path d="M290 540L266 640L294 620L300 560L306 620L334 640L310 540Z" fill="#e2483d" stroke="#8e1f22" stroke-width="3.5" stroke-linejoin="round"/><rect x="284" y="520" width="32" height="32" rx="9" fill="#f2665a" stroke="#8e1f22" stroke-width="3.5"/>
<path d="{BRACOS}" stroke="#e6cfa9" stroke-width="7" fill="none"/>'''


def sueter() -> str:
    return f'''<path d="{TRONCO}Q300 520 214 428Z" fill="#ffd35c" stroke="#8a5a14" stroke-width="4"/>
<path d="M214 428Q300 530 386 428L398 438Q300 566 202 438Z" fill="#fff" stroke="#8a5a14" stroke-width="3.5" stroke-linejoin="round"/>
<clipPath id="blusa"><path d="{TRONCO}Q300 520 214 428Z"/></clipPath><g clip-path="url(#blusa)"><path d="M80 640Q300 672 520 640M80 676Q300 708 520 676" stroke="#fff" stroke-width="16" fill="none"/><path d="M146 560C150 700 150 820 140 960H60V540ZM454 560C450 700 450 820 460 960H540V540Z" fill="#d99c25" opacity=".28"/></g><path d="{TRONCO}" fill="none" stroke="#8a5a14" stroke-width="4"/><path d="{BRACOS}" stroke="#d99c25" stroke-width="5" fill="none"/>'''


def jaqueta() -> str:
    return '''<path d="M210 428C130 442 92 470 80 550C68 650 66 780 58 960H542C534 780 532 650 520 550C508 470 470 442 390 428L300 500Z" fill="#f6f4ee" stroke="#7a5a46" stroke-width="4"/>
<path d="M222 430Q300 510 378 430" fill="none" stroke="#c9c2b4" stroke-width="10"/>
<path d="M210 426C130 440 92 470 80 550C68 650 66 780 58 960H236C240 760 238 560 210 426ZM390 426C470 440 508 470 520 550C532 650 534 780 542 960H364C360 760 362 560 390 426Z" fill="#2c9c8f" stroke="#12534f" stroke-width="4" stroke-linejoin="round"/>
<path d="M214 424C188 440 180 470 188 506L232 560C236 500 228 460 214 424ZM386 424C412 440 420 470 412 506L368 560C364 500 372 460 386 424Z" fill="#3fb9a9" stroke="#12534f" stroke-width="4" stroke-linejoin="round"/>
<path d="M112 590C108 690 112 790 108 960M488 590C492 690 488 790 492 960" stroke="#1c6f68" stroke-width="4" fill="none"/><path d="M236 700V900M364 700V960" stroke="#f2c14b" stroke-width="5" stroke-dasharray="9 7"/>'''


def moletom(cor: str, escura: str, traco: str, detalhe: str) -> Callable[[], str]:
    return lambda: f'''<path d="{TRONCO}Q300 520 214 428Z" fill="{cor}" stroke="{traco}" stroke-width="4"/>
<path d="M214 420C176 430 168 470 196 500Q250 552 300 560Q350 552 404 500C432 470 424 430 386 420Q376 486 300 512Q224 486 214 420Z" fill="{escura}" stroke="{traco}" stroke-width="4" stroke-linejoin="round"/>
<path d="M266 540V640M334 540V624" stroke="{detalhe}" stroke-width="7" stroke-linecap="round"/><circle cx="266" cy="644" r="7" fill="{detalhe}"/><circle cx="334" cy="628" r="7" fill="{detalhe}"/>
<path d="M196 960L214 812Q300 790 386 812L404 960Z" fill="{escura}" stroke="{traco}" stroke-width="4" stroke-linejoin="round"/>
<path d="M220 716H380" stroke="{detalhe}" stroke-width="22" stroke-linecap="round" opacity=".9"/><path d="{BRACOS}" stroke="{traco}" stroke-opacity=".55" stroke-width="5" fill="none"/>'''


def terno() -> str:
    return f'''<path d="{TRONCO}L300 520Z" fill="#fff" stroke="#23283f" stroke-width="4"/>
<path d="M286 520H314L322 552L312 760L300 790L288 760L278 552Z" fill="#b3324a" stroke="#5c1424" stroke-width="3.5" stroke-linejoin="round"/><path d="M282 590l34 26M283 650l33 26M285 710l28 24" stroke="#f0a3ae" stroke-width="5"/>
<path d="M214 424L300 520L262 566Q222 510 204 440ZM386 424L300 520L338 566Q378 510 396 440Z" fill="#fff" stroke="#8b93b0" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M206 430C146 442 114 466 102 536C90 630 88 770 80 960H300V880C262 760 226 600 206 430ZM394 430C454 442 486 466 498 536C510 630 512 770 520 960H300V880C338 760 374 600 394 430Z" fill="#3c4670" stroke="#1d2340" stroke-width="4" stroke-linejoin="round"/>
<path d="M206 430C178 470 170 510 176 548L214 552L196 584L292 850C258 720 226 580 206 430ZM394 430C422 470 430 510 424 548L386 552L404 584L308 850C342 720 374 580 394 430Z" fill="#4d598a" stroke="#1d2340" stroke-width="4" stroke-linejoin="round"/>
<path d="M392 664l44-10l4 26l-46 8Z" fill="#fff" stroke="#1d2340" stroke-width="3"/><circle cx="300" cy="908" r="9" fill="#f2c14b" stroke="#1d2340" stroke-width="3"/><path d="{BRACOS}" stroke="#1d2340" stroke-opacity=".6" stroke-width="5" fill="none"/>'''


def quimono() -> str:
    flores = "".join(f'<g transform="translate({x} {y}) scale({k})">' + "".join(f'<circle cx="{15*math.cos(a):.1f}" cy="{15*math.sin(a):.1f}" r="11" fill="#ffd9e2"/>' for a in [i*math.tau/5 for i in range(5)]) + '<circle r="7" fill="#f2c14b"/></g>'
                     for x, y, k in [(150, 620, 1), (182, 900, 1.2), (440, 560, 1.1), (418, 880, .9), (118, 780, .8), (476, 720, .9), (226, 600, .7)])
    return f'''<path d="M214 428C146 442 104 480 84 560C64 660 52 800 40 960H560C548 800 536 660 516 560C496 480 454 442 386 428L300 540Z" fill="#a8324f" stroke="#4d1022" stroke-width="4"/>{flores}
<path d="M208 424L312 610L286 650Q220 560 184 440Z" fill="#fff" stroke="#4d1022" stroke-width="4" stroke-linejoin="round"/><path d="M392 424L250 690L292 720Q384 580 418 440Z" fill="#fff" stroke="#4d1022" stroke-width="4" stroke-linejoin="round"/><path d="M414 440L276 712L306 734Q398 590 434 450Z" fill="#7d1f38" stroke="#4d1022" stroke-width="3.5"/>
<rect x="150" y="700" width="300" height="140" rx="8" fill="#f2c14b" stroke="#6d4a0c" stroke-width="4"/><path d="M150 736H450M150 804H450" stroke="#d8953a" stroke-width="7"/><rect x="150" y="756" width="300" height="26" fill="#3f8f7d" stroke="#1c4a40" stroke-width="3"/><circle cx="300" cy="769" r="17" fill="#e2483d" stroke="#6d1a14" stroke-width="3.5"/>
<path d="M124 600C116 720 112 840 104 960M476 600C484 720 488 840 496 960" stroke="#4d1022" stroke-width="5" fill="none"/>'''


def jardineira() -> str:
    listras = "".join(f'<path d="M70 {y}Q300 {y+30} 530 {y}" stroke="#ef8a4c" stroke-width="15" fill="none"/>' for y in range(470, 980, 44))
    return f'''<clipPath id="cam"><path d="{TRONCO}Q300 520 214 428Z"/></clipPath><path d="{TRONCO}Q300 520 214 428Z" fill="#fff6e6"/><g clip-path="url(#cam)">{listras}</g><path d="{TRONCO}Q300 520 214 428Z" fill="none" stroke="#6b3a1c" stroke-width="4"/>
<path d="M196 436L228 640M404 436L372 640" stroke="#24426f" stroke-width="40"/><path d="M196 436L228 640M404 436L372 640" stroke="#3f6cab" stroke-width="32"/>
<path d="M196 640H404L416 790L470 960H130L184 790Z" fill="#3f6cab" stroke="#24426f" stroke-width="4" stroke-linejoin="round"/><path d="M240 690H360V770Q300 796 240 770Z" fill="#5382c4" stroke="#24426f" stroke-width="4" stroke-linejoin="round"/>
<path d="M248 698H352" stroke="#f2c14b" stroke-width="3" stroke-dasharray="8 6"/><circle cx="222" cy="654" r="12" fill="#f2c14b" stroke="#7a5410" stroke-width="3"/><circle cx="378" cy="654" r="12" fill="#f2c14b" stroke="#7a5410" stroke-width="3"/><path d="{BRACOS}" stroke="#6b3a1c" stroke-opacity=".5" stroke-width="4" fill="none"/>'''


def jaleco() -> str:
    return f'''<path d="{TRONCO}L300 520Z" fill="#7cc4c0" stroke="#22585a" stroke-width="4"/><path d="M220 430L300 548L380 430" fill="none" stroke="#22585a" stroke-width="5"/>
<path d="M208 428C146 442 114 466 102 536C90 630 88 770 80 960H262C262 780 240 600 208 428ZM392 428C454 442 486 466 498 536C510 630 512 770 520 960H338C338 780 360 600 392 428Z" fill="#fbfcff" stroke="#6a7594" stroke-width="4" stroke-linejoin="round"/>
<path d="M208 428C184 456 176 490 180 522L212 528L198 554L252 690C246 590 232 500 208 428ZM392 428C416 456 424 490 420 522L388 528L402 554L348 690C354 590 368 500 392 428Z" fill="#e8ecf7" stroke="#6a7594" stroke-width="4" stroke-linejoin="round"/>
<path d="M392 690h70v58q-35 14-70 0Z" fill="#fff" stroke="#6a7594" stroke-width="3.5"/><path d="M412 700V668M430 700V660" stroke="#e2483d" stroke-width="8" stroke-linecap="round"/><path d="M430 700V672" stroke="#3f6cab" stroke-width="8" stroke-linecap="round"/><path d="{BRACOS}" stroke="#c4cbe0" stroke-width="6" fill="none"/>'''


def xale() -> str:
    franjas = "".join(f'<path d="M{x} {y}v34" stroke="#c9b3e6" stroke-width="5" stroke-linecap="round"/>' for x, y in [(110 + i * 20, 690 + 62 * math.sin(math.pi * i / 19)) for i in range(20)])
    return f'''<path d="{TRONCO}Q300 520 214 428Z" fill="#fdf3e4" stroke="#6b5a48" stroke-width="4"/><path d="M220 430Q300 524 380 430" fill="none" stroke="#e2cfb4" stroke-width="12"/><path d="M300 520V960" stroke="#e2cfb4" stroke-width="4"/>
{franjas}<path d="M206 424C132 440 96 480 84 560L92 690Q196 762 300 756Q404 762 508 690L516 560C504 480 468 440 394 424Q388 560 300 640Q212 560 206 424Z" fill="#8a68b8" stroke="#432a66" stroke-width="4" stroke-linejoin="round"/>
<path d="M120 560Q180 660 300 700Q420 660 480 560M104 630Q190 712 300 730Q410 712 496 630" stroke="#b99ae0" stroke-width="8" fill="none"/><circle cx="300" cy="648" r="19" fill="#f2c14b" stroke="#7a5410" stroke-width="4"/><circle cx="294" cy="642" r="5" fill="#fff"/>'''


def colete() -> str:
    return f'''<path d="{TRONCO}L300 520Z" fill="#f1f4fb" stroke="#56607c" stroke-width="4"/>
<path d="M208 430C184 470 176 560 184 640L176 960H424L416 640C424 560 416 470 392 430L300 640Z" fill="#7a5a3c" stroke="#3b2716" stroke-width="4" stroke-linejoin="round"/>
<path d="M208 580L300 690L392 580M196 700L300 820L404 700M190 830L300 940L410 830" stroke="#9c7a56" stroke-width="7" fill="none"/>
<path d="M214 424L300 520L260 568Q220 510 202 440ZM386 424L300 520L340 568Q380 510 398 440Z" fill="#fff" stroke="#56607c" stroke-width="3.5" stroke-linejoin="round"/><path d="M300 528L254 506V558ZM300 528L346 506V558Z" fill="#2f6b5c" stroke="#123a30" stroke-width="3.5" stroke-linejoin="round"/><circle cx="300" cy="530" r="10" fill="#3f8f7d" stroke="#123a30" stroke-width="3.5"/><path d="{BRACOS}" stroke="#b9c2d8" stroke-width="6" fill="none"/>'''


def bata() -> str:
    borda = "".join(f'<path d="M{x} {y}l12 14l12-14l-12-14Z" fill="{cor}"/>' for x, y, cor in [(206 + i * 24, 716, ["#f2c14b", "#e2483d"][i % 2]) for i in range(8)])
    return f'''<path d="{TRONCO}Q300 540 214 428Z" fill="#2f8f6b" stroke="#0f4632" stroke-width="4"/><path d="M212 430Q300 548 388 430" fill="none" stroke="#f2c14b" stroke-width="13"/>
<rect x="190" y="690" width="220" height="52" fill="#1c6348"/>{borda}<path d="M190 690H410M190 742H410" stroke="#f2c14b" stroke-width="4"/>
<g stroke="#5b2e1c" stroke-width="2">{"".join(f'<circle cx="{300+72*math.cos(a):.0f}" cy="{452+80*math.sin(a):.0f}" r="8" fill="{["#e2483d","#fff6e6"][i%2]}"/>' for i, a in enumerate([.12 + k * (math.pi - .24) / 12 for k in range(13)]))}</g><path d="{BRACOS}" stroke="#0f4632" stroke-opacity=".6" stroke-width="5" fill="none"/>'''


# ---------------------------------------------------------------------- elenco

VERMELHA = "#8e1f22"
TIARA = f'<path d="M190 168C198 110 244 72 300 72C356 72 402 110 410 168" fill="none" stroke="{VERMELHA}" stroke-width="17"/><path d="M190 168C198 110 244 72 300 72C356 72 402 110 410 168" fill="none" stroke="#e2483d" stroke-width="10"/><path d="M394 132Q430 92 456 112Q462 142 410 146Q450 160 440 186Q412 194 396 150Z" fill="#e2483d" stroke="{VERMELHA}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="401" cy="142" r="11" fill="#f2665a" stroke="{VERMELHA}" stroke-width="3.5"/>'
FLOR = '<g fill="#fff" stroke="#8a5a14" stroke-width="3">' + "".join(f'<circle cx="{222+14*math.cos(a):.1f}" cy="{178+14*math.sin(a):.1f}" r="10"/>' for a in [i*math.tau/5 for i in range(5)]) + '</g><circle cx="222" cy="178" r="7" fill="#f2c14b"/>'
BRINCOS = "".join(f'<circle cx="{x}" cy="312" r="13" fill="none" stroke="#f2c14b" stroke-width="5"/>' for x in (194, 406))

ELENCO = [
    Pessoa("mio", CLARA, Cabelo("#3d5a9e", "#293f78", "#86aee6", "#1c2b57"), ("#b8621b", "#ffd257"), longo, cardiga, extra=TIARA),
    Pessoa("marco", CLARA, Cabelo("#5a3a2e", "#432821", "#a87150", "#2b1814"), ("#1f7a5c", "#8fe3a0"), curto, jaqueta, orelhas=True),
    Pessoa("amora", ROSADA, Cabelo("#e07a45", "#b4532c", "#ffc48f", "#6e2a17"), ("#2b6f9e", "#8fe0f5"), chanel, sueter, extra=FLOR),
    Pessoa("nara", NEGRA, Cabelo("#3b2430", "#2a1822", "#7d5062", "#160b10"), ("#7a3f14", "#e8a24c"), crespo, jardineira, extra=BRINCOS),
    Pessoa("davi", RETINTA, Cabelo("#2b2230", "#1d1622", "#67536e", "#0f0a12"), ("#5c3310", "#d08c3c"), cacheado, moletom("#e8a13a", "#c77f22", "#6b3f0c", "#fff4df"), orelhas=True),
    Pessoa("yuna", CLARA, Cabelo("#ee8fb4", "#c96490", "#ffd3e2", "#7a2f52"), ("#7a3fa8", "#d9a6f5"), marias, moletom("#b9a4ec", "#957cd6", "#47317f", "#fff")),
    Pessoa("iara", PARDA, Cabelo("#2c2a35", "#1d1b25", "#6a6880", "#0e0d13"), ("#3c2410", "#a8713a"), tranca, bata),
    Pessoa("kaori", CLARA, Cabelo("#2f2b45", "#201d32", "#7772a6", "#12101f"), ("#8c2540", "#f08aa0"), hime, quimono),
    Pessoa("teo", ROSADA, Cabelo("#f0cf6a", "#cfa03c", "#fff2b8", "#7a5410"), ("#2f6fb0", "#9fd6ff"), espetado, jaleco, oculos="#33405f", orelhas=True),
    Pessoa("vicente", MORENA, Cabelo("#33303c", "#23212a", "#74708a", "#121016"), ("#3d5a4a", "#a5cdb4"), penteado, terno, orelhas=True),
    Pessoa("rosa", ROSADA, Cabelo("#d9d6e2", "#aaa6ba", "#ffffff", "#5a566c"), ("#4a6b8a", "#b5d6ee"), coque, xale, oculos="#8a3f5c", orelhas=True, rugas=True),
    Pessoa("tomas", MORENA, Cabelo("#a7a4b0", "#7d7a88", "#e4e2ea", "#403e4a"), ("#5a3b1c", "#c99b5c"), penteado, colete, oculos="#3b2716", orelhas=True, rugas=True, barba=True),
]


def desenhar(p: Pessoa, humor: str) -> str:
    tras, frente = p.penteado(p.cabelo)
    cabeca, por_cima = _cabeca(p, humor)
    return (tras + (_orelhas(p.pele) if p.orelhas else "") + _pescoco(p.pele) + _corpo(p.roupa()) + cabeca
            + (_oculos(p.oculos) if p.oculos else "") + frente + p.extra + por_cima)
