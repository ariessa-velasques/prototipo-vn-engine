// Testes da lista de personagens e fundos do projeto (ADR-0038).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adicionar, cenasQueUsam, escolhidos, remover } from '../src/renderer/src/escolhidos.ts'
import type { Scene, Story } from '../src/renderer/src/types.ts'

function historia(extra: Partial<Story> = {}): Story {
  const cena = (id: string, fundo: string | null, esquerda: string | null): Scene => ({
    id,
    title: id,
    backgroundId: fundo,
    characters: { esquerda, centro: null, direita: null },
    dialogue: [],
    graphPosition: { x: 0, y: 0 }
  })
  return {
    title: 't',
    about: '',
    startSceneId: 'a',
    scenes: [cena('a', 'cafe', 'mio'), cena('b', 'cafe', null)],
    ...extra
  }
}

test('projeto antigo, sem lista: mostra o que as cenas usam', () => {
  assert.deepEqual(escolhidos(historia(), 'fundos'), ['cafe'])
  assert.deepEqual(escolhidos(historia(), 'personagens'), ['mio'])
})

test('projeto novo começa vazio', () => {
  const nova = historia({ scenes: [], chosenCharacters: [], chosenBackgrounds: [] })
  assert.deepEqual(escolhidos(nova, 'fundos'), [])
  assert.deepEqual(escolhidos(nova, 'personagens'), [])
})

test('adicionar mantém a ordem, não repete e não altera o original', () => {
  const antes = historia()
  const depois = adicionar(antes, 'personagens', ['davi', 'mio', 'davi'])
  assert.deepEqual(escolhidos(depois, 'personagens'), ['mio', 'davi'])
  assert.equal(antes.chosenCharacters, undefined)
})

test('só sai do projeto o que nenhuma cena usa', () => {
  const s = adicionar(historia(), 'personagens', ['davi'])
  assert.deepEqual(escolhidos(remover(s, 'personagens', 'davi'), 'personagens'), ['mio'])
  assert.equal(remover(s, 'personagens', 'mio'), s)
  assert.equal(cenasQueUsam(s, 'fundos', 'cafe'), 2)
})
