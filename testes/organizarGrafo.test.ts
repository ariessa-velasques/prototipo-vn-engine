// Testes da organização automática do grafo (ADR-0045).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  ALTURA_NO,
  LARGURA_NO,
  direcaoAtual,
  organizarGrafo,
  posicaoLivre
} from '../src/renderer/src/organizarGrafo.ts'
import type { Scene } from '../src/renderer/src/types.ts'

/** Monta cenas a partir de "a": ["b", "c"] (opções) ou "a": "b" (próxima). */
function cenas(mapa: Record<string, string | string[] | null>): Scene[] {
  return Object.entries(mapa).map(([id, destino]) => ({
    id,
    title: id,
    backgroundId: null,
    characters: { esquerda: null, centro: null, direita: null },
    dialogue: Array.isArray(destino)
      ? [
          {
            id: `e-${id}`,
            type: 'choice' as const,
            text: '',
            options: destino.map((d) => ({ id: `${id}-${d}`, text: d, targetSceneId: d }))
          }
        ]
      : [],
    nextSceneId: Array.isArray(destino) ? null : destino,
    graphPosition: { x: 0, y: 0 }
  }))
}

function semSobreposicao(posicoes: Map<string, { x: number; y: number }>): void {
  const lista = [...posicoes]
  for (let a = 0; a < lista.length; a++) {
    for (let b = a + 1; b < lista.length; b++) {
      const [ida, pa] = lista[a]
      const [idb, pb] = lista[b]
      assert.ok(
        Math.abs(pa.x - pb.x) >= LARGURA_NO || Math.abs(pa.y - pb.y) >= ALTURA_NO,
        `${ida} e ${idb} se sobrepõem`
      )
    }
  }
}

test('a história corre no sentido escolhido', () => {
  const lista = cenas({ a: ['b', 'c'], b: 'd', c: 'd', d: null })
  const v = organizarGrafo(lista, 'a', 'vertical')
  assert.ok(v.get('a')!.y < v.get('b')!.y && v.get('b')!.y < v.get('d')!.y)
  assert.equal(v.get('b')!.y, v.get('c')!.y)
  assert.ok(v.get('b')!.x < v.get('c')!.x, 'a primeira opção fica primeiro')
  assert.equal(v.get('a')!.x, (v.get('b')!.x + v.get('c')!.x) / 2, 'quem escolhe fica no meio')
  const h = organizarGrafo(lista, 'a', 'horizontal')
  assert.ok(h.get('a')!.x < h.get('b')!.x && h.get('b')!.x < h.get('d')!.x)
  semSobreposicao(v)
  semSobreposicao(h)
})

test('laço, cena solta, destino vazio e cena que aponta para si', () => {
  const lista = cenas({ a: 'b', b: ['a', 'c', '', 'x'], c: 'c', solta: null, p: 'q', q: 'p' })
  for (const direcao of ['vertical', 'horizontal'] as const) {
    const posicoes = organizarGrafo(lista, 'a', direcao)
    assert.equal(posicoes.size, lista.length)
    assert.deepEqual(posicoes.get('a'), { x: 0, y: 0 })
    semSobreposicao(posicoes)
  }
})

test('desfaz cruzamentos e afasta as cenas da história de exemplo', () => {
  const cruzada = organizarGrafo(
    cenas({ a: ['b', 'c'], b: 'e', c: 'd', d: null, e: null }),
    'a',
    'vertical'
  )
  assert.equal(cruzada.get('b')!.x < cruzada.get('c')!.x, cruzada.get('e')!.x < cruzada.get('d')!.x)
  const { story } = JSON.parse(readFileSync('src/renderer/src/story/story.json', 'utf8'))
  semSobreposicao(organizarGrafo(story.scenes, story.startSceneId, 'vertical'))
  semSobreposicao(organizarGrafo(story.scenes, story.startSceneId, 'horizontal'))
})

test('história de 400 cenas em menos de um segundo', () => {
  const mapa: Record<string, string[]> = {}
  for (let i = 0; i < 400; i++) mapa[`c${i}`] = [`c${i * 2 + 1}`, `c${(i * 7 + 3) % 400}`]
  const antes = performance.now()
  semSobreposicao(organizarGrafo(cenas(mapa), 'c0', 'vertical'))
  assert.ok(performance.now() - antes < 1000)
})

test('sentido e lugar de cena nova', () => {
  const lista = cenas({ a: 'b', b: null })
  lista[1].graphPosition = { x: 400, y: 30 }
  assert.equal(direcaoAtual(lista), 'horizontal')
  assert.equal(direcaoAtual(lista, 'vertical'), 'vertical')
  const nova = posicaoLivre(lista, lista[0], 'horizontal')
  assert.ok(nova.x > 0 && Math.abs(nova.y - 30) > ALTURA_NO)
})
