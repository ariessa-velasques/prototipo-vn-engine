import type { AreaDesenhada } from './ajuste'

export interface MedidaImagem {
  /** Largura dividida pela altura. */
  proporcao: number
  largura: number
  altura: number
  area: AreaDesenhada
  /** false = a imagem é um retângulo cheio, com fundo próprio. */
  temTransparencia: boolean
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
  let transparentes = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (pixels[(y * w + x) * 4 + 3] <= ALFA_MINIMO) {
        transparentes++
        continue
      }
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
      : { esquerda: x0 / w, topo: y0 / h, direita: (x1 + 1) / w, base: (y1 + 1) / h },
    temTransparencia: transparentes > w * h * 0.01
  }
}
