// Testes da troca de expressão nas falas (ADR-0042).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { falasComExpressao, trocarExpressao } from '../src/renderer/src/expressoes.ts'
import type { DialogueEntry, Story } from '../src/renderer/src/types.ts'

const fala = (id: string, speakerId: string, expression: string): DialogueEntry => ({
  id,
  type: 'line',
  speakerId,
  expression,
  text: id
})

const historia: Story = {
  title: 't',
  about: '',
  startSceneId: 'a',
  scenes: ['a', 'b'].map((id) => ({
    id,
    title: id,
    backgroundId: null,
    characters: { esquerda: 'mio', centro: null, direita: 'davi' },
    dialogue: [
      fala('1', 'mio', 'brava'),
      fala('2', 'davi', 'brava'),
      { id: '3', type: 'choice', text: 'brava', options: [] }
    ],
    graphPosition: { x: 0, y: 0 }
  }))
}

test('conta e troca em todas as cenas, só nas falas daquele personagem', () => {
  assert.equal(falasComExpressao(historia, 'mio', 'brava'), 2)
  const depois = trocarExpressao(historia, 'mio', 'brava', 'normal')
  assert.equal(falasComExpressao(depois, 'mio', 'brava'), 0)
  assert.equal(falasComExpressao(depois, 'mio', 'normal'), 2)
  assert.equal(falasComExpressao(depois, 'davi', 'brava'), 2)
  assert.equal(falasComExpressao(historia, 'mio', 'brava'), 2)
})
