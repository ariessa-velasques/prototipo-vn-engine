// Testes da montagem de personagens por peças (ADR-0050).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { HUMORES, acompanhar, desenharPersonagem, sortear, urlDoDesenho, type Pecas } from '../src/renderer/src/vestir.ts'
import type { FichaPersonagem } from '../src/renderer/src/types.ts'

const ASSETS = 'src/renderer/src/assets/'
const pecas: Pecas = JSON.parse(readFileSync(`${ASSETS}pecas.json`, 'utf8'))
const cor = (lista: { nome: string }[], nome: string): never =>
  lista.find((x) => x.nome === nome) as never

function ficha(pele: string, cabelo: string, olhos: string, resto: Partial<FichaPersonagem>): FichaPersonagem {
  return {
    pele: (cor(pecas.peles, pele) as { base: string }).base,
    corCabelo: (cor(pecas.cabelos, cabelo) as { base: string }).base,
    olhos: (cor(pecas.olhos, olhos) as { escuro: string }).escuro,
    penteado: 'longo',
    roupa: 'cardiga',
    acessorio: 'nenhum',
    ...resto
  }
}

test('montar a Mio, o Marco e a Amora dá o mesmo desenho da galeria', () => {
  const galeria: [string, FichaPersonagem][] = [
    ['mio', ficha('Clara', 'Azul', 'Mel', { acessorio: 'tiara' })],
    ['marco', ficha('Clara', 'Castanho', 'Verde', { penteado: 'curto', roupa: 'jaqueta' })],
    ['amora', ficha('Rosada', 'Ruivo', 'Azul', { penteado: 'chanel', roupa: 'sueter', acessorio: 'flor' })],
    ['kaori', ficha('Clara', 'Preto azulado', 'Vinho', { penteado: 'hime', roupa: 'quimono' })]
  ]
  for (const [nome, f] of galeria)
    for (const [humor] of HUMORES)
      assert.equal(
        `${desenharPersonagem(f, humor, pecas)}\n`,
        readFileSync(`${ASSETS}characters/${nome}_${humor}.svg`, 'utf8'),
        `${nome} ${humor}`
      )
})

test('toda combinação sai completa, sem marca de cor esquecida', () => {
  let n = 7
  const sorte = (): number => (n = (n * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 150; i++) {
    const f = { ...sortear(pecas, sorte), barba: i % 2 === 0, rugas: i % 3 === 0 }
    if (i % 5 === 0) f.corCabelo = '#12ab9f'
    const svg = desenharPersonagem(f, HUMORES[i % 6][0], pecas)
    assert.doesNotMatch(svg, /@|undefined|NaN/)
    assert.equal(atob(urlDoDesenho(svg).split(',')[1]), svg)
  }
})

test('sombra e luz acompanham a cor nova', () => {
  const luz = (c: string): number => [1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0)
  for (const nova of ['#d62f2f', '#f5f5f5', '#1a1a1a', '#3a7d44']) {
    assert.ok(luz(acompanhar('#293f78', '#3d5a9e', nova)) < luz(nova))
    assert.ok(luz(acompanhar('#86aee6', '#3d5a9e', nova)) > luz(nova))
  }
  assert.equal(acompanhar('#293f78', '#3d5a9e', '#3d5a9e'), '#293f78')
})
