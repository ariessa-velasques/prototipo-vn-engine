// Testes da escrita corrida das falas (ADR-0048).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { continuarFala, falasDoTexto, moverFala } from '../src/renderer/src/falas.ts'
import type { CharacterDefinition, DialogueEntry, DialogueLine } from '../src/renderer/src/types.ts'

const fala = (id: string, speakerId = '', text = id): DialogueLine => ({
  id,
  type: 'line',
  speakerId,
  expression: speakerId && 'feliz',
  text
})
const escolha: DialogueEntry = { id: 'e', type: 'choice', text: '?', options: [] }
const ids = (d: DialogueEntry[]): string => d.map((e) => e.id).join('')
const elenco = [
  { id: 'mio', name: 'Mio', expressions: [{ name: 'normal' }] }
] as unknown as CharacterDefinition[]

test('mover respeita os limites e a escolha final', () => {
  const d = [fala('a'), fala('b'), fala('c'), escolha]
  assert.equal(ids(moverFala(d, 'c', 0)), 'cabe')
  assert.equal(ids(moverFala(d, 'a', 2)), 'bace')
  assert.equal(ids(moverFala(d, 'a', 9)), 'bcae')
  assert.equal(moverFala(d, 'a', 0), d)
  assert.equal(moverFala(d, 'a', 1), d)
  assert.equal(moverFala(d, 'c', 4), d)
  assert.equal(moverFala(d, 'e', 0), d)
})

test('Enter no fim segue a conversa; no meio, divide a fala', () => {
  const d = [fala('a', 'mio'), fala('b', 'davi', 'Oi. Tudo bem?'), escolha]
  const fim = continuarFala(d, 'b', 13, 'n')
  assert.equal(ids(fim), 'abne')
  assert.deepEqual(fim[2], { ...fala('n', 'mio', '') })
  const meio = continuarFala(d, 'b', 3, 'n')
  assert.equal(meio[1].text, 'Oi.')
  assert.deepEqual(meio[2], fala('n', 'davi', 'Tudo bem?'))
})

test('colar um roteiro cria uma fala por linha, com quem fala', () => {
  let n = 0
  const r = falasDoTexto('Mio: Oi!\r\n\r\nEla acena.\nHora: 10:30', elenco, fala('x', 'mio'), 280, () => `n${n++}`)
  assert.deepEqual(
    r.map((f) => [f.speakerId, f.text]),
    [
      ['mio', 'Oi!'],
      ['', 'Ela acena.'],
      ['', 'Hora: 10:30']
    ]
  )
  const semNomes = falasDoTexto('Um.\nDois.', elenco, fala('x', 'mio'), 280, () => 'n')
  assert.deepEqual(semNomes.map((f) => f.speakerId), ['mio', 'mio'])
})

test('texto longo é repartido sem perder nenhuma palavra', () => {
  for (const texto of ['Uma frase curta aqui. '.repeat(40).trim(), 'palavra '.repeat(90).trim(), 'x'.repeat(700)]) {
    const partes = falasDoTexto(texto, elenco, fala('x'), 280, () => 'n').map((f) => f.text)
    assert.ok(partes.every((p) => p.length <= 280 && p.length > 0))
    assert.equal(partes.join('').replaceAll(' ', ''), texto.replaceAll(' ', ''))
  }
})
