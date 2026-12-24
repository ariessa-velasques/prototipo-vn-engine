// Testes de quem está no palco em cada fala (ADR-0049).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { estaNoPalco, ficaEscuro, marcarPalco } from '../src/renderer/src/palco.ts'
import type { DialogueEntry, Scene, StageMoves } from '../src/renderer/src/types.ts'

const cena = (marcas?: StageMoves): Scene =>
  ({
    dialogue: ['a', 'b', 'c', 'd'].map((id) => ({ id, type: 'line' })),
    stageMoves: marcas && { mio: marcas }
  }) as unknown as Scene
/** Presença nas quatro falas: "0110" = só na segunda e na terceira. */
const presenca = (marcas?: StageMoves): string =>
  [0, 1, 2, 3].map((i) => Number(estaNoPalco(cena(marcas), 'mio', i))).join('')

test('entrada e saída valem a partir das falas marcadas', () => {
  assert.equal(presenca(), '1111')
  assert.equal(presenca({ enterAt: 'c' }), '0011')
  assert.equal(presenca({ exitAfter: 'b' }), '1100')
  assert.equal(presenca({ enterAt: 'b', exitAfter: 'c' }), '0110')
  assert.equal(presenca({ enterAt: 'b', exitAfter: 'b' }), '0100')
})

test('sair antes de entrar é sair e voltar', () => {
  assert.equal(presenca({ exitAfter: 'a', enterAt: 'd' }), '1001')
})

test('marca de fala apagada deixa de valer', () => {
  assert.equal(presenca({ enterAt: 'x' }), '1111')
  assert.equal(presenca({ enterAt: 'x', exitAfter: 'b' }), '1100')
  assert.equal(presenca({ enterAt: 'c', exitAfter: 'x' }), '0011')
})

test('marcar e desmarcar não deixa sobras no projeto', () => {
  const marcado = marcarPalco(cena(), 'mio', 'enterAt', 'b')
  assert.deepEqual(marcado, { mio: { enterAt: 'b' } })
  const s = { ...cena(), stageMoves: marcado }
  assert.equal(marcarPalco(s, 'mio', 'enterAt', undefined), undefined)
  assert.deepEqual(Object.keys(marcarPalco(s, 'davi', 'exitAfter', 'a')!), ['mio', 'davi'])
})

test('quem não está falando escurece, também na narração', () => {
  const fala = (speakerId: string, text: string): DialogueEntry =>
    ({ id: 'f', type: 'line', speakerId, expression: '', text })
  assert.equal(ficaEscuro(fala('mio', 'oi'), 'mio'), false)
  assert.equal(ficaEscuro(fala('davi', ''), 'mio'), true)
  assert.equal(ficaEscuro(fala('', 'Era noite.'), 'mio'), true)
  assert.equal(ficaEscuro(fala('', ' '), 'mio'), false)
  assert.equal(ficaEscuro({ id: 'e', type: 'choice', text: 'E?', options: [] }, 'mio'), false)
  assert.equal(ficaEscuro(undefined, 'mio'), false)
})
