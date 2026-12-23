import { ajusteAutomatico, type AreaDesenhada } from './ajuste'
import { parseCharacterFileName } from './nomeSprite'
import type { AjusteSprite, ImageAsset } from './types'

export interface MedidaImagem {
  /** Largura dividida pela altura. */
  proporcao: number
  largura: number
  altura: number
  area: AreaDesenhada
}

const LADO_MAXIMO = 320
const ALFA_MINIMO = 20

/** Descobre onde está o desenho, ignorando a margem transparente. */
export async function medirImagem(url: string): Promise<MedidaImagem> {
  const img = new Image()
  img.src = url
  await img.decode()
  // SVG sem tamanho declarado chega como 0: vale o quadrado.
  const largura = img.naturalWidth || 300
  const altura = img.naturalHeight || 300

  const k = Math.min(1, LADO_MAXIMO / Math.max(largura, altura))
  const w = Math.max(1, Math.round(largura * k))
  const h = Math.max(1, Math.round(altura * k))
  const tela = document.createElement('canvas')
  tela.width = w
  tela.height = h
  const ctx = tela.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  const pixels = ctx.getImageData(0, 0, w, h).data

  let [x0, y0, x1, y1] = [w, h, -1, -1]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (pixels[(y * w + x) * 4 + 3] <= ALFA_MINIMO) continue
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  const vazia = x1 < 0
  return {
    proporcao: largura / altura,
    largura,
    altura,
    area: vazia
      ? { esquerda: 0, topo: 0, direita: 1, base: 1 }
      : { esquerda: x0 / w, topo: y0 / h, direita: (x1 + 1) / w, base: (y1 + 1) / h }
  }
}

/**
 * Posição automática para imagens que chegaram sem passar pela janela de
 * ajuste (ADR-0052). As de uma pessoa com o mesmo tamanho recebem a mesma,
 * para o rosto não pular ao trocar de expressão.
 */
export async function ajustarSozinho(imagens: ImageAsset[]): Promise<void> {
  const prontos = new Map<string, AjusteSprite>()
  for (const imagem of imagens) {
    const medida = await medirImagem(imagem.url).catch(() => null)
    if (!medida) continue
    const { characterId } = parseCharacterFileName(imagem.label)
    const grupo = `${characterId} ${medida.largura}x${medida.altura}`
    const ajuste = prontos.get(grupo) ?? ajusteAutomatico(medida.proporcao, medida.area)
    prontos.set(grupo, ajuste)
    imagem.ajuste = ajuste
  }
}
