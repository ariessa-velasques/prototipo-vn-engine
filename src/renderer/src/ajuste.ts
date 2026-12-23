/**
 * Ajuste de um sprite importado ao quadro dos personagens embutidos
 * (ADR-0039): mesma altura de cabeça e mesmo centro, qualquer que seja o
 * tamanho do arquivo.
 *
 * A imagem original não é alterada. O ajuste é guardado ao lado dela e
 * aplicado na hora de exibir, então dá para refazê-lo quando quiser.
 */
import type { AjusteSprite, ImageAsset } from './types'

/** Quadro dos sprites embutidos (ver `ferramentas/arte/personagens.py`). */
export const QUADRO = { largura: 600, altura: 900 }

/** Altura em que começa a cabeça dos personagens embutidos. */
export const TOPO_CABECA = 90

/** Retângulo ocupado pelo desenho, em frações (0 a 1) da imagem. */
export interface AreaDesenhada {
  esquerda: number
  topo: number
  direita: number
  base: number
}

/**
 * Posição inicial: topo do desenho na altura da cabeça da referência,
 * base no fim do quadro e centro no meio.
 */
export function ajusteAutomatico(proporcao: number, area: AreaDesenhada): AjusteSprite {
  const altura = (QUADRO.altura - TOPO_CABECA) / (area.base - area.topo)
  const largura = altura * proporcao
  return {
    x: QUADRO.largura / 2 - largura * ((area.esquerda + area.direita) / 2 - 0.5),
    y: TOPO_CABECA + altura * (0.5 - area.topo),
    altura,
    proporcao
  }
}

/** Muda o tamanho mantendo no lugar o ponto onde fica o topo da cabeça. */
export function redimensionar(ajuste: AjusteSprite, altura: number): AjusteSprite {
  const k = altura / ajuste.altura
  const centro = QUADRO.largura / 2
  return {
    ...ajuste,
    altura,
    x: centro + (ajuste.x - centro) * k,
    y: TOPO_CABECA + (ajuste.y - TOPO_CABECA) * k
  }
}

/**
 * URL a exibir: a original ou, com ajuste, um SVG do tamanho do quadro com
 * a imagem posicionada dentro. O resto da ferramenta trata os dois casos
 * como uma imagem qualquer.
 */
export function urlAjustada(asset: ImageAsset): string {
  const a = asset.ajuste
  if (!a) return asset.url
  const { largura: L, altura: A } = QUADRO
  const largura = a.altura * a.proporcao
  const n = (v: number): string => v.toFixed(2)
  const antes =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${A}" width="${L}" height="${A}">` +
    `<image x="${n(a.x - largura / 2)}" y="${n(a.y - a.altura / 2)}" ` +
    `width="${n(largura)}" height="${n(a.altura)}" href="`
  // A imagem é base64, que não precisa de escape: codificar o arquivo
  // inteiro deixaria a URL maior e mais lenta.
  return `data:image/svg+xml,${encodeURIComponent(antes)}${asset.url}${encodeURIComponent('"/></svg>')}`
}
