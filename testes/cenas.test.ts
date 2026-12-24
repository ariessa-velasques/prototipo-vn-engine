// Testes de criar e ligar cenas (ADR-0055).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ligarCena,
  lugaresLivres,
  nomeDeCenaNova,
  porNoPalco,
  soltarOpcao,
  terminarComEscolha
} from '../src/renderer/src/cenas.ts'
import type { ChoiceOption, DialogueEntry, Scene } from '../src/renderer/src/types.ts'

let n = 0
const opcao = (targetSceneId = ''): ChoiceOption => ({ id: `n${++n}`, text: 'Nova opção', targetSceneId })
const fala = (id: string, text: string): DialogueEntry => ({ id, type: 'line', speakerId: '', expression: '', text })
const cena = (dialogue: DialogueEntry[], nextSceneId: string | null = null): Scene =>
  ({ id: 'a', title: 'A', dialogue, nextSceneId }) as unknown as Scene
const escolha = (...destinos: string[]): DialogueEntry => ({
  id: 'e',
  type: 'choice',
  text: '',
  options: destinos.map((targetSceneId, i) => ({ id: `o${i}`, text: `T${i}`, targetSceneId }))
})
const destinosDe = (c: Scene): string[] => {
  const e = c.dialogue.at(-1)!
  return e.type === 'choice' ? e.options.map((o) => o.targetSceneId) : []
}

test('nome de cena nova não se repete depois de excluir uma', () => {
  const cenas = (...t: string[]): { title: string }[] => t.map((title) => ({ title }))
  assert.equal(nomeDeCenaNova(cenas('Cena 1')), 'Cena 2')
  assert.equal(nomeDeCenaNova(cenas('Cena 1', 'Cena 3')), 'Cena 4')
  assert.equal(nomeDeCenaNova(cenas('Praia', 'Casa')), 'Cena 3')
})

test('ligar ocupa a opção sem destino antes de criar outra', () => {
  assert.equal(ligarCena(cena([fala('f', 'oi')]), 'b', opcao).nextSceneId, 'b')
  assert.deepEqual(destinosDe(ligarCena(cena([escolha('x', '')]), 'b', opcao)), ['x', 'b'])
  assert.deepEqual(destinosDe(ligarCena(cena([escolha('x')]), 'b', opcao)), ['x', 'b'])
})

test('remover a ligação guarda o texto da opção', () => {
  const c = soltarOpcao(cena([escolha('x', 'y')]), 'o1')
  assert.deepEqual(destinosDe(c), ['x', ''])
  assert.equal((c.dialogue[0] as { options: ChoiceOption[] }).options[1].text, 'T1')
  const outra = cena([escolha('x')])
  assert.equal(soltarOpcao(outra, 'zz'), outra)
})

test('terminar com escolha não apaga a última fala nem a continuação', () => {
  const r = terminarComEscolha(cena([fala('f', 'oi')], 'b'), 'nova', opcao)!
  assert.deepEqual(r.dialogue.map((e) => e.id), ['f', 'nova'])
  assert.deepEqual(destinosDe(cena(r.dialogue)), ['b', ''])
  assert.equal(r.nextSceneId, null)
  const vazia = terminarComEscolha(cena([fala('f', 'oi'), fala('g', ' ')]), 'nova', opcao)!
  assert.deepEqual(vazia.dialogue.map((e) => [e.id, e.type]), [['f', 'line'], ['g', 'choice']])
  assert.equal(terminarComEscolha(cena([]), 'nova', opcao)!.dialogue.length, 1)
  assert.equal(terminarComEscolha(cena([escolha('x')]), 'nova', opcao), null)
})

test('quem chega ocupa os lugares livres, sem tirar ninguém', () => {
  const vazio = { esquerda: null, centro: null, direita: null }
  assert.deepEqual(porNoPalco(vazio, ['a', 'b']), { esquerda: 'a', centro: null, direita: 'b' })
  const cheio = { esquerda: 'a', centro: 'b', direita: 'c' }
  assert.deepEqual(porNoPalco(cheio, ['d']), cheio)
  assert.deepEqual(porNoPalco({ ...vazio, centro: 'a' }, ['a']), { ...vazio, centro: 'a' })
  assert.equal(lugaresLivres({ ...vazio, centro: 'a' }), 2)
})
