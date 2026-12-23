// Testes do nome dado pela ferramenta às expressões (ADR-0041).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nomeDoSprite, normalizarExpressao } from '../src/renderer/src/nomeSprite.ts'

test('segue a convenção personagem_expressao', () => {
  assert.equal(nomeDoSprite('mio', 'Feliz'), 'mio_feliz')
  assert.equal(nomeDoSprite('ana_maria', 'triste'), 'ana_maria_triste')
})

test('espaços e "_" não quebram a separação entre as partes', () => {
  assert.equal(nomeDoSprite('mio', '  Muito  Feliz '), 'mio_muito-feliz')
  assert.equal(nomeDoSprite('mio', 'com_raiva'), 'mio_com-raiva')
})

test('acentos ficam; nome vazio é reconhecível', () => {
  assert.equal(normalizarExpressao('Pensação'), 'pensação')
  assert.equal(normalizarExpressao(' _ - '), '')
})
