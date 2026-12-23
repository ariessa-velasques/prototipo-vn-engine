/**
 * Monta um personagem provisório a partir de peças (ADR-0050): os mesmos
 * desenhos da galeria, separados por `ferramentas/arte/pecas.py`.
 *
 * R2: não há geração por IA. A ferramenta empilha desenhos prontos e troca
 * as cores; quem escolhe tudo é o escritor. Funções puras, testadas em
 * `testes/vestir.test.ts`.
 */
import type { FichaPersonagem } from './types'

interface CorCabelo {
  nome: string
  base: string
  escuro: string
  luz: string
  traco: string
  /** Contorno dos olhos e sobrancelha: escuros também no cabelo claro. */
  olhos: string
  sobrancelha: string
}

export interface Pecas {
  peles: { nome: string; base: string; sombra: string; borda: string; rubor: string; boca: string }[]
  cabelos: CorCabelo[]
  olhos: { nome: string; escuro: string; claro: string }[]
  penteados: { id: string; nome: string; orelhas: boolean; tras: string; frente: string }[]
  /** `cores`: a principal, seguida das que mudam junto com ela. */
  roupas: { id: string; nome: string; cores: string[]; desenho: string }[]
  acessorios: { id: string; nome: string; desenho: string }[]
  rostos: Record<string, { cabeca: string; porCima: string }>
  pescoco: string
  orelhas: string
  oculos: string
  barba: string
  rugas: string
}

/** Expressões que todo personagem criado recebe; a primeira é a padrão. */
export const HUMORES: [string, string][] = [
  ['normal', 'Normal'],
  ['feliz', 'Feliz'],
  ['triste', 'Triste'],
  ['brava', 'Brava'],
  ['surpresa', 'Surpresa'],
  ['envergonhada', 'Envergonhada']
]

/** Cores de roupa oferecidas, além da original da peça. */
export const CORES_ROUPA: [string, string][] = [
  ['#c8453b', 'Vermelho'],
  ['#e8893a', 'Laranja'],
  ['#f0c94a', 'Amarelo'],
  ['#4f9a5f', 'Verde'],
  ['#3f7fbf', 'Azul'],
  ['#8a68b8', 'Roxo'],
  ['#e58fb0', 'Rosa'],
  ['#8a6243', 'Marrom'],
  ['#f2f0ea', 'Branco'],
  ['#3a3a42', 'Preto']
]

type Hsl = [number, number, number]

function paraHsl(hex: string): Hsl {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  const l = (max + min) / 2
  if (d === 0) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

function paraHex([h, s, l]: Hsl): string {
  const a = s * Math.min(l, 1 - l)
  const canal = (n: number): string => {
    const k = (n + h / 30) % 12
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${canal(0)}${canal(8)}${canal(4)}`
}

/**
 * Leva `cor`, uma sombra ou luz de `de`, para a mesma relação com `para`:
 * o que era mais escuro que a cor principal continua mais escuro.
 */
export function acompanhar(cor: string, de: string, para: string): string {
  if (cor === de) return para
  if (de === para) return cor
  const [h1, s1, l1] = paraHsl(cor)
  const [h0, s0, l0] = paraHsl(de)
  const [h, s, l] = paraHsl(para)
  // Cinza não tem matiz própria: a sombra dele também é cinza.
  const matiz = s < 0.04 || s0 < 0.04 ? h : (h + h1 - h0 + 360) % 360
  const forca = s0 < 0.04 ? s : Math.min(1, (s * s1) / s0)
  const luz = l1 <= l0 ? (l * l1) / l0 : 1 - ((1 - l) * (1 - l1)) / (1 - l0)
  return paraHex([matiz, forca, Math.max(0, Math.min(1, luz))])
}

function corDoCabelo(pecas: Pecas, base: string): CorCabelo {
  const pronta = pecas.cabelos.find((c) => c.base === base)
  if (pronta) return pronta
  const ref = pecas.cabelos[0]
  const claro = paraHsl(base)[2] > 0.6 && paraHsl(base)[1] < 0.25
  const traco = acompanhar(ref.traco, ref.base, base)
  return {
    nome: '',
    base,
    escuro: acompanhar(ref.escuro, ref.base, base),
    luz: acompanhar(ref.luz, ref.base, base),
    traco,
    olhos: claro ? '#2c2a38' : traco,
    sobrancelha: claro ? '#77728c' : traco
  }
}

/** O desenho completo, em SVG. `recorte` é o viewBox das miniaturas. */
export function desenharPersonagem(
  ficha: FichaPersonagem,
  humor: string,
  pecas: Pecas,
  recorte = '0 0 600 900'
): string {
  // Peça que não existe mais (projeto de outra versão) vira a primeira.
  const achar = <T extends { id: string }>(lista: T[], id: string): T =>
    lista.find((x) => x.id === id) ?? lista[0]
  const pele = pecas.peles.find((p) => p.base === ficha.pele) ?? pecas.peles[0]
  const cabelo = corDoCabelo(pecas, ficha.corCabelo)
  const olhos = pecas.olhos.find((o) => o.escuro === ficha.olhos) ?? pecas.olhos[0]
  const penteado = achar(pecas.penteados, ficha.penteado)
  const roupa = achar(pecas.roupas, ficha.roupa)
  const rosto = pecas.rostos[humor] ?? pecas.rostos.normal

  let vestida = roupa.desenho
  if (ficha.corRoupa && ficha.corRoupa !== roupa.cores[0]) {
    const novas = new Map(
      roupa.cores.map((c) => [c, acompanhar(c, roupa.cores[0], ficha.corRoupa!)])
    )
    vestida = vestida.replace(/#[0-9a-f]{6}/g, (c) => novas.get(c) ?? c)
  }

  const tintas: Record<string, string> = {
    pb: pele.base,
    ps: pele.sombra,
    pt: pele.borda,
    pr: pele.rubor,
    pm: pele.boca,
    cb: cabelo.base,
    ce: cabelo.escuro,
    cl: cabelo.luz,
    ct: cabelo.traco,
    co: cabelo.olhos,
    cs: cabelo.sobrancelha,
    o1: olhos.escuro,
    o2: olhos.claro
  }
  const corpo = [
    penteado.tras,
    penteado.orelhas ? pecas.orelhas : '',
    pecas.pescoco,
    vestida,
    rosto.cabeca
      .replace('@barba', ficha.barba ? pecas.barba : '')
      .replace('@rugas', ficha.rugas ? pecas.rugas : ''),
    ficha.oculos ? pecas.oculos : '',
    penteado.frente,
    achar(pecas.acessorios, ficha.acessorio).desenho,
    rosto.porCima
  ]
    .join('')
    .replace(/@(p[bstrm]|c[belts]|co|o[12])/g, (_, t: string) => tintas[t])
  const [, , w, h] = recorte.split(' ')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${recorte}" width="${w}" height="${h}">${corpo}</svg>`
}

/** Base64, como as imagens importadas: pode ir dentro de outro SVG. */
export function urlDoDesenho(svg: string): string {
  return `data:image/svg+xml;base64,${btoa(svg)}`
}

/** Um visual ao acaso. `sorte` devolve um número de 0 a 1 (sem o 1). */
export function sortear(pecas: Pecas, sorte: () => number): FichaPersonagem {
  const um = <T>(lista: T[]): T => lista[Math.floor(sorte() * lista.length)]
  const roupa = um(pecas.roupas)
  return {
    pele: um(pecas.peles).base,
    olhos: um(pecas.olhos).escuro,
    penteado: um(pecas.penteados).id,
    corCabelo: um(pecas.cabelos).base,
    roupa: roupa.id,
    corRoupa: um(pecas.roupas).cores[0],
    acessorio: sorte() < 0.5 ? 'nenhum' : um(pecas.acessorios).id,
    oculos: sorte() < 0.25,
    barba: false,
    rugas: false
  }
}
