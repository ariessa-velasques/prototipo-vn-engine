// Testes do ajuste de sprites importados (ADR-0039).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ajusteAutomatico, redimensionar, urlAjustada } from '../src/renderer/src/ajuste.ts'

const perto = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 0.01, `${a} != ${b}`)

test('automático: desenho com margem vai do topo da cabeça à base, no centro', () => {
  // Imagem quadrada, desenho deslocado para a direita e com margem.
  const area = { esquerda: 0.5, topo: 0.1, direita: 0.9, base: 0.7 }
  const a = ajusteAutomatico(1, area)
  const topoImagem = a.y - a.altura / 2
  const esquerdaImagem = a.x - (a.altura * a.proporcao) / 2
  perto(topoImagem + a.altura * area.topo, 90)
  perto(topoImagem + a.altura * area.base, 900)
  perto(esquerdaImagem + a.altura * 0.7, 300)
})

test('mudar o tamanho não tira a cabeça do lugar', () => {
  const area = { esquerda: 0, topo: 0.2, direita: 1, base: 1 }
  const a = ajusteAutomatico(0.5, area)
  const b = redimensionar(a, a.altura * 2)
  perto(b.y - b.altura / 2 + b.altura * area.topo, 90)
  perto(b.x, 300)
  assert.equal(b.proporcao, 0.5)
})

test('sem ajuste, a imagem é usada como veio', () => {
  assert.equal(urlAjustada({ id: 'a', label: 'a', url: 'data:x' }), 'data:x')
})

test('com ajuste, vira um SVG do tamanho do quadro com a original dentro', () => {
  const url = 'data:image/png;base64,ab+/c=='
  const saida = urlAjustada({
    id: 'a',
    label: 'a',
    url,
    ajuste: { x: 300, y: 500, altura: 800, proporcao: 0.5 }
  })
  const svg = decodeURIComponent(saida.replace('data:image/svg+xml,', ''))
  assert.ok(saida.startsWith('data:image/svg+xml,'))
  assert.match(svg, /viewBox="0 0 600 900" width="600" height="900"/)
  assert.match(svg, /x="100.00" y="100.00" width="400.00" height="800.00"/)
  assert.ok(svg.includes(`href="${url}"/></svg>`))
})
