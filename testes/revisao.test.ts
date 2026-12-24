// Testes da revisão da história (ADR-0034). Rodar com `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { revisarHistoria } from '../src/renderer/src/revisao.ts'
import type { CharacterDefinition, ImageAsset, Scene, Story } from '../src/renderer/src/types.ts'

const FUNDOS: ImageAsset[] = [
  { id: 'escola', label: 'Escola', url: '' },
  { id: 'foto', label: 'foto', url: '', imported: true }
]
const ELENCO: CharacterDefinition[] = [
  { id: 'aiko', name: 'Aiko', expressions: [{ name: 'normal', label: 'Normal', url: '' }] }
]

function cena(id: string, extra: Partial<Scene> = {}): Scene {
  return {
    id,
    title: id,
    backgroundId: 'escola',
    characters: { esquerda: null, centro: 'aiko', direita: null },
    dialogue: [{ id: `${id}-f`, type: 'line', speakerId: 'aiko', expression: 'normal', text: 'Oi' }],
    nextSceneId: null,
    graphPosition: { x: 0, y: 0 },
    ...extra
  }
}

function escolha(...opcoes: [string, string][]): Scene['dialogue'] {
  return [
    {
      id: 'esc',
      type: 'choice',
      text: 'E agora?',
      options: opcoes.map(([text, targetSceneId], i) => ({ id: `o${i}`, text, targetSceneId }))
    }
  ]
}

/** Regras disparadas, na ordem, no formato "nivel cena:regra". */
function regras(...scenes: Scene[]): string[] {
  const story: Story = { title: 't', about: '', startSceneId: scenes[0].id, scenes }
  return revisarHistoria(story, ELENCO, FUNDOS).map(
    (a) => `${a.nivel} ${a.id.split(':').slice(0, 2).join(':')}`
  )
}

test('história completa não gera aviso', () => {
  assert.deepEqual(
    regras(cena('a', { dialogue: escolha(['Ir', 'b'], ['Ficar', 'c']) }), cena('b'), cena('c')),
    []
  )
})

test('opção sem destino, com destino apagado e sem texto', () => {
  assert.deepEqual(regras(cena('a', { dialogue: escolha(['Ir', ''], ['', 'sumiu']) })), [
    'problema a:opcao-sem-destino',
    'problema a:opcao-vazia',
    'problema a:opcao-sem-destino'
  ])
})

test('opção com o texto inicial da ferramenta', () => {
  assert.deepEqual(regras(cena('a', { dialogue: escolha(['Nova opção', 'b']) }), cena('b')), [
    'atencao a:opcao-padrao'
  ])
})

test('escolha sem opções prende o jogador', () => {
  assert.deepEqual(regras(cena('a', { dialogue: escolha() })), ['problema a:sem-opcoes'])
})

test('cena que ninguém alcança, mesmo quando ela aponta para outras', () => {
  assert.deepEqual(regras(cena('a'), cena('b', { nextSceneId: 'a' })), ['atencao b:inalcancavel'])
})

test('nextSceneId antigo não conta quando a cena termina em escolha', () => {
  assert.deepEqual(
    regras(cena('a', { dialogue: escolha(['Ir', 'b']), nextSceneId: 'c' }), cena('b'), cena('c')),
    ['atencao c:inalcancavel']
  )
})

test('história em círculo não tem fim', () => {
  assert.deepEqual(regras(cena('a', { nextSceneId: 'b' }), cena('b', { nextSceneId: 'a' })), [
    'atencao historia:sem-fim'
  ])
})

test('trecho em círculo avisa uma vez, na entrada', () => {
  assert.deepEqual(
    regras(
      cena('a', { dialogue: escolha(['Sair', 'fim'], ['Entrar', 'b']) }),
      cena('b', { nextSceneId: 'c' }),
      cena('c', { nextSceneId: 'd' }),
      cena('d', { nextSceneId: 'c' }),
      cena('fim')
    ),
    ['atencao b:sem-saida']
  )
})

test('cena que só volta para si mesma prende o jogador', () => {
  assert.deepEqual(
    regras(
      cena('a', { dialogue: escolha(['Sair', 'fim'], ['Entrar', 'b']) }),
      cena('b', { nextSceneId: 'b' }),
      cena('fim')
    ),
    ['atencao b:sem-saida']
  )
})

test('voltar a uma cena com saída não gera aviso', () => {
  assert.deepEqual(
    regras(
      cena('a', { dialogue: escolha(['Sair', 'fim'], ['Perguntar', 'b']) }),
      cena('b', { nextSceneId: 'a' }),
      cena('fim')
    ),
    []
  )
})

test('opção sem destino dentro do círculo gera só o aviso dela', () => {
  assert.deepEqual(
    regras(
      cena('a', { dialogue: escolha(['Sair', 'fim'], ['Entrar', 'b']) }),
      cena('b', { dialogue: escolha(['De novo', 'b'], ['Ir', '']) }),
      cena('fim')
    ),
    ['problema b:opcao-sem-destino']
  )
})

test('fala em branco e personagem fora do palco', () => {
  const vazio = { esquerda: null, centro: null, direita: null }
  assert.deepEqual(regras(cena('a', { characters: vazio })), ['problema a:fora-do-palco'])
  const branca = cena('a')
  branca.dialogue = [{ id: 'f', type: 'line', speakerId: '', expression: '', text: '  ' }]
  assert.deepEqual(regras(branca), ['atencao a:fala-vazia'])
})

test('imagens que não estão no projeto', () => {
  const fora = { esquerda: 'zeca', centro: 'aiko', direita: null }
  assert.deepEqual(regras(cena('a', { backgroundId: 'x', characters: fora })), [
    'problema a:fundo-ausente',
    'problema a:personagem-ausente-zeca'
  ])
})

test('fundo importado pede descrição; com descrição, não', () => {
  assert.deepEqual(regras(cena('a', { backgroundId: 'foto' })), ['dica a:sem-descricao'])
  assert.deepEqual(regras(cena('a', { backgroundId: 'foto', description: 'Pátio vazio.' })), [])
})

test('o aviso de uma opção aponta para a escolha, e os ids não se repetem', () => {
  const s = cena('a', { dialogue: escolha(['Ir', ''], ['Ir', '']) })
  const avisos = revisarHistoria(
    { title: 't', about: '', startSceneId: 'a', scenes: [s] },
    ELENCO,
    FUNDOS
  )
  assert.deepEqual(avisos.map((a) => a.entryId), ['esc', 'esc'])
  assert.equal(new Set(avisos.map((a) => a.id)).size, 2)
})

test('a revisão não altera a história', () => {
  const projeto = JSON.parse(
    readFileSync(new URL('../src/renderer/src/story/story.json', import.meta.url), 'utf-8')
  )
  const antes = JSON.stringify(projeto.story)
  revisarHistoria(projeto.story, ELENCO, FUNDOS)
  assert.equal(JSON.stringify(projeto.story), antes)
})
