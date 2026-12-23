// Testes do nome dado pela ferramenta às expressões (ADR-0041).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  idDoPersonagem,
  nomeDoSprite,
  nomeLegivel,
  normalizarExpressao,
  sugerirNomes
} from '../src/renderer/src/nomeSprite.ts'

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

test('sugestão: aproveita a convenção e ignora nomes automáticos', () => {
  assert.deepEqual(sugerirNomes('maria_triste'), { personagem: 'Maria', expressao: 'Triste' })
  assert.deepEqual(sugerirNomes('maria'), { personagem: 'Maria', expressao: '' })
  for (const nome of ['IMG_20261223', 'Imagem', 'foto (2)', 'Captura de tela', 'DSC_0042'])
    assert.deepEqual(sugerirNomes(nome), { personagem: '', expressao: '' }, nome)
  // Nomes de gente que começam parecido continuam valendo.
  assert.equal(sugerirNomes('imagina_feliz').personagem, 'Imagina')
})

test('nome composto: vira id e volta legível; quem já existe é a mesma pessoa', () => {
  assert.equal(idDoPersonagem(' Ana  Maria ', []), 'ana-maria')
  assert.equal(idDoPersonagem('Ana Maria', ['mio', 'ana_maria']), 'ana_maria')
  assert.equal(nomeLegivel('ana-maria'), 'Ana Maria')
  assert.equal(nomeLegivel('joao_da_silva'), 'Joao da Silva')
})
