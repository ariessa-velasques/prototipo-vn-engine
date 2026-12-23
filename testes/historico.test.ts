// Testes do desfazer e refazer (ADR-0051).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HISTORICO_VAZIO, guardar, mover, pontoDaMudanca, type Historico } from '../src/renderer/src/historico.ts'

const vazio: Historico<string> = HISTORICO_VAZIO

test('desfazer e refazer percorrem os passos', () => {
  const h = guardar(guardar(vazio, 'a', false), 'b', false)
  const um = mover(h, 'c', 'desfazer')!
  assert.equal(um.atual, 'b')
  const dois = mover(um.historico, um.atual, 'desfazer')!
  assert.equal(dois.atual, 'a')
  assert.equal(mover(dois.historico, dois.atual, 'desfazer'), null)
  const volta = mover(dois.historico, dois.atual, 'refazer')!
  assert.equal(volta.atual, 'b')
  assert.equal(mover(volta.historico, volta.atual, 'refazer')!.atual, 'c')
})

test('digitar sem parar é um passo só, e mudar apaga o refazer', () => {
  let h = guardar(vazio, 'a', false)
  h = guardar(h, 'ab', true)
  assert.deepEqual(h.passado, ['a'])
  const desfeito = mover(h, 'abc', 'desfazer')!
  assert.deepEqual(guardar(desfeito.historico, 'a', false), { passado: ['a'], futuro: [] })
})

test('guarda os 100 passos mais novos', () => {
  let h: Historico<number> = HISTORICO_VAZIO
  for (let i = 0; i < 130; i++) h = guardar(h, i, false)
  assert.equal(h.passado.length, 100)
  assert.equal(h.passado[0], 30)
})

test('o cursor fica no trecho que mudou', () => {
  assert.equal(pontoDaMudanca('Oi, tudo bem?', 'Oi, bem?'), 3)
  assert.equal(pontoDaMudanca('Oi, bem?', 'Oi, tudo bem?'), 8)
  assert.equal(pontoDaMudanca('aaa', 'aa'), 0)
  assert.equal(pontoDaMudanca('', 'novo'), 4)
})
