// Testes da linguagem de roteiro (ADR-0052).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { ArquivoDoRoteiro, Catalogo } from '../src/renderer/src/roteiro/comum.ts'
import { escreverRoteiro } from '../src/renderer/src/roteiro/escrever.ts'
import { lerRoteiro } from '../src/renderer/src/roteiro/ler.ts'
import { createProject, createScene, type ProjectFile, type Scene } from '../src/renderer/src/types.ts'

const SRC = 'src/renderer/src/'
const imagem = (label: string): { id: string; label: string; url: string } => ({ id: `g-${label}`, label, url: 'x' })
const humores = ['normal', 'feliz', 'triste', 'brava', 'surpresa', 'envergonhada']
const catalogo: Catalogo = {
  fundos: ['quarto', 'sala-de-aula', 'parque', 'escola', 'biblioteca', 'cafe', 'estacao', 'rua-noite'].map((n) => ({
    id: `bg-${n}`,
    label: { cafe: 'Café', estacao: 'Estação de trem', 'rua-noite': 'Rua à noite', escola: 'Escola' }[n] ?? `Fundo ${n}`,
    url: 'x'
  })),
  personagens: [
    ...['mio', 'davi', 'marco'].flatMap((n) => humores.map((h) => imagem(`${n}_${h}`))),
    ...['aiko_neutra', 'aiko_feliz', 'aiko_triste', 'bruno_neutro', 'sakura_neutra'].map(imagem)
  ],
  sons: [
    { id: 'dia-tranquilo', label: 'Dia tranquilo', kind: 'musica' },
    { id: 'saudade', label: 'Saudade', kind: 'musica' },
    { id: 'passeio', label: 'Passeio', kind: 'musica' },
    { id: 'trovao', label: 'Trovão', kind: 'efeito' },
    { id: 'sino', label: 'Sino', kind: 'efeito' }
  ],
  pecas: JSON.parse(readFileSync(`${SRC}assets/pecas.json`, 'utf8'))
}
const ler = (texto: string, arquivos: ArquivoDoRoteiro[] = []): ReturnType<typeof lerRoteiro> =>
  lerRoteiro(texto, catalogo, arquivos)

/** A história sem o que muda a cada leitura: ids e posições do grafo. */
function essencia(p: ProjectFile): unknown {
  const { story } = p
  const nomes = new Map<string | null | undefined, string>([
    ...[...p.importedBackgrounds, ...(p.importedSounds ?? [])].map((a): [string, string] => [a.id, a.label]),
    ...story.scenes.map((c, i): [string, string] => [c.id, `cena ${i}`])
  ])
  const nome = (id: string | null | undefined): unknown => nomes.get(id) ?? id
  return {
    titulo: story.title,
    sobre: story.about,
    menu: [nome(story.menuMusicId), story.menuBackground ?? null],
    caixa: story.dialogueBox,
    inicio: nome(story.startSceneId),
    elenco: [...story.chosenCharacters!].sort(),
    nomes: story.characterNames ?? {},
    fundos: story.chosenBackgrounds!.map(nome).sort(),
    imagens: p.importedCharacters.map((a) => [a.label, a.url, a.ajuste, a.ficha]),
    cenas: story.scenes.map((c) => {
      const n = (id?: string): number => c.dialogue.findIndex((e) => e.id === id)
      return {
        titulo: c.title,
        fundo: nome(c.backgroundId),
        musica: nome(c.musicId),
        descricao: c.description ?? '',
        palco: c.characters,
        movimentos: Object.entries(c.stageMoves ?? {}).map(([id, m]) => [id, n(m.enterAt), n(m.exitAfter)]).sort(),
        proxima: c.dialogue.at(-1)?.type === 'choice' ? null : (nome(c.nextSceneId) ?? null),
        falas: c.dialogue.map((e) =>
          e.type === 'line'
            ? [e.speakerId, e.expression, e.text, nome(e.soundId) ?? null]
            : [e.text, e.options.map((o) => [o.text, nome(o.targetSceneId)])]
        )
      }
    })
  }
}

function idaEVolta(p: ProjectFile): void {
  const { texto, arquivos } = escreverRoteiro(p, catalogo)
  const lido = ler(texto, arquivos)
  assert.deepEqual(essencia(lido.projeto), essencia(p), texto)
  assert.equal(escreverRoteiro(lido.projeto, catalogo).texto, texto)
}

test('o modelo é lido sem avisos e vai e volta igual', () => {
  const { projeto, avisos, novos } = ler(readFileSync(`${SRC}roteiro/modelo.txt`, 'utf8'))
  assert.deepEqual(avisos, [])
  assert.deepEqual(novos, ['Lia'])
  const [estacao, casa, trem] = projeto.story.scenes
  assert.equal(projeto.story.title, 'O guarda-chuva amarelo')
  assert.deepEqual(estacao.characters, { esquerda: 'lia', centro: null, direita: 'davi' })
  assert.equal(estacao.stageMoves?.lia.enterAt, estacao.dialogue[1].id)
  const escolha = estacao.dialogue.at(-1)!
  assert.ok(escolha.type === 'choice')
  assert.deepEqual(escolha.options.map((o) => o.targetSceneId), [casa.id, trem.id])
  assert.equal(projeto.importedCharacters.length, 6)
  assert.equal(projeto.importedCharacters[0].ficha?.corRoupa, '#f0c94a')
  idaEVolta(projeto)
})

test('a história de exemplo da engine vai e volta igual', () => {
  const p = JSON.parse(readFileSync(`${SRC}story/story.json`, 'utf8')) as ProjectFile
  const { texto } = escreverRoteiro(p, catalogo)
  const lido = ler(texto).projeto
  assert.equal(lido.story.scenes.length, p.story.scenes.length)
  // A partir da primeira leitura nada mais muda.
  idaEVolta(lido)
  const falas = (x: ProjectFile): unknown => x.story.scenes.map((c) => c.dialogue.map((e) => e.text))
  assert.deepEqual(falas(lido), falas(p))
})

test('texto escrito à mão: maiúsculas, acentos, travessão de lista e cenas em sequência', () => {
  const { projeto, avisos } = ler(
    'historia: Teste\r\n\r\nCENA: Um\r\nfundo: cafe\r\nmio (Bravo): Oi: tudo bem?\r\n"Será?", pensa ela.\r\n\r\nCena: Dois\r\nEscolha: E agora?\r\n- Voltar -> um\r\n- Ficar → DOIS\r\n'
  )
  assert.deepEqual(avisos, [])
  const [um, dois] = projeto.story.scenes
  assert.equal(um.backgroundId, 'bg-cafe')
  assert.deepEqual(um.characters, { esquerda: null, centro: 'mio', direita: null })
  assert.ok(um.dialogue[0].type === 'line')
  assert.equal(um.dialogue[0].expression, 'brava')
  assert.equal(um.dialogue[0].text, 'Oi: tudo bem?')
  assert.equal(um.nextSceneId, dois.id)
  assert.ok(dois.dialogue[0].type === 'choice')
  assert.deepEqual(dois.dialogue[0].options.map((o) => o.targetSceneId), [um.id, dois.id])
})

test('erros dizem a linha e sugerem o nome certo, sem perder o resto', () => {
  const { projeto, avisos } = ler(
    ['Cena: Início', 'Fundo: Escolha', 'Mio (faminta): Oi', 'Miu: Olá', 'Vai para: Inicioo'].join('\n')
  )
  const texto = avisos.map((a) => `${a.linha}: ${a.texto}`).join('\n')
  assert.match(texto, /^2: Não achei o fundo "Escolha"/m)
  assert.match(texto, /Você quis dizer "Escola"/)
  assert.match(texto, /^3: Mio não tem a expressão "faminta"/m)
  assert.match(texto, /^4: "Miu" virou um personagem novo. Você quis dizer "Mio"/m)
  assert.match(texto, /^5: Não achei a cena "Inicioo". Você quis dizer "Início"/m)
  assert.equal(projeto.story.scenes[0].dialogue.length, 2)
})

test('arquivo vazio ainda dá um projeto válido, com aviso', () => {
  const { projeto, avisos } = ler('')
  assert.equal(projeto.story.scenes.length, 1)
  assert.equal(avisos.length, 1)
})

test('textos que parecem comandos voltam como o escritor escreveu', () => {
  const p = createProject('Estranha')
  const textos = [
    'Cena: isto não é uma cena', 'Fim', '# não é anotação', '* não é opção', '- item', '[Som: Sino]', '/ barra',
    'Mio: citação', 'Nota: importante', 'Narração: dentro', '', 'duas\nlinhas', 'pula\n\n# uma\nCena: x', 'a (b): c',
    'Olha: assim', 'Ela disse: "vem"', 'Posição de feliz: 1', 'http://x', '/'
  ]
  const a: Scene = { ...createScene({ x: 0, y: 0 }), title: 'Ida -> volta', dialogue: [] }
  const b: Scene = { ...createScene({ x: 0, y: 0 }), title: 'Fim', dialogue: [] }
  textos.forEach((text, i) => {
    a.dialogue.push({ id: `n${i}`, type: 'line', speakerId: '', expression: '', text })
    a.dialogue.push({ id: `f${i}`, type: 'line', speakerId: 'mio', expression: 'triste', text })
  })
  a.characters.direita = 'mio'
  a.characters.centro = 'davi'
  a.stageMoves = { davi: { enterAt: 'n3', exitAfter: 'n3' }, mio: { exitAfter: 'n18' } }
  a.description = 'Uma\nCena: sala'
  a.nextSceneId = b.id
  b.musicId = null
  b.dialogue = [
    {
      id: 'e',
      type: 'choice',
      text: 'E agora?\nDecida',
      options: [
        { id: '1', text: 'Seta -> no texto', targetSceneId: a.id },
        { id: '2', text: 'Sem destino -> ainda', targetSceneId: '' },
        { id: '3', text: '', targetSceneId: b.id }
      ]
    }
  ]
  p.story = {
    ...p.story,
    about: 'Um.\n\nCena: dois',
    scenes: [a, b],
    startSceneId: b.id,
    chosenCharacters: ['mio', 'davi', 'marco'],
    chosenBackgrounds: ['bg-cafe'],
    dialogueBox: { formato: 'papel', cor: '#112233', corNome: '#ffeedd' }
  }
  idaEVolta(p)
})

test('imagens e sons do escritor saem em arquivos e voltam', () => {
  const p = createProject('Com arte')
  const [cena] = p.story.scenes
  const ajuste = { x: 300.5, y: 480, altura: 900.25, proporcao: 0.6667 }
  p.importedCharacters = [
    { id: '1', label: 'ana-maria_calma', url: 'data:a', imported: true, ajuste },
    { id: '2', label: 'ana-maria_muito-brava', url: 'data:b', imported: true },
    { id: '3', label: 'mio_sonolenta', url: 'data:c', imported: true }
  ]
  p.importedBackgrounds = [
    { id: 'f1', label: 'Café', url: 'data:f1', imported: true },
    { id: 'f2', label: 'café', url: 'data:f2', imported: true }
  ]
  p.importedSounds = [{ id: 's1', label: 'Meu tema?', kind: 'musica', url: 'data:s', imported: true }]
  p.story.menuBackground = 'data:m'
  p.story.menuMusicId = 's1'
  p.story.chosenCharacters = ['ana-maria', 'mio']
  p.story.chosenBackgrounds = ['f1', 'f2']
  cena.title = 'Única'
  cena.backgroundId = 'f1'
  cena.characters.esquerda = 'ana-maria'
  cena.dialogue = [{ id: 'x', type: 'line', speakerId: 'ana-maria', expression: 'muito-brava', text: 'Oi' }]
  const { texto, arquivos } = escreverRoteiro(p, catalogo)
  assert.match(texto, /Ana Maria \(muito brava\): Oi/)
  assert.equal(arquivos.length, 7)
  const { projeto, avisos } = ler(texto, arquivos)
  assert.deepEqual(avisos, [])
  assert.deepEqual(projeto.importedCharacters.map((c) => [c.label, c.url, c.ajuste]), p.importedCharacters.map((c) => [c.label, c.url, c.ajuste]))
  assert.equal(projeto.importedBackgrounds.find((f) => f.id === projeto.story.scenes[0].backgroundId)?.url, 'data:f1')
  assert.equal(projeto.importedSounds?.find((s) => s.id === projeto.story.menuMusicId)?.url, 'data:s')
  assert.equal(projeto.story.menuBackground, 'data:m')
  assert.equal(ler(texto, arquivos).semPosicao.length, 0)
  // Sem a pasta, a história entra e os avisos dizem o que falta.
  assert.ok(ler(texto).avisos.length >= 2)
})

test('fala maior que a caixa é dividida sem perder texto nem a saída', () => {
  const longa = Array.from({ length: 30 }, (_, i) => `Esta é a frase número ${i}.`).join(' ')
  const { projeto } = ler(`Cena: A\nMio: ${longa}\n[Mio sai]`)
  const [cena] = projeto.story.scenes
  assert.ok(cena.dialogue.length > 1)
  assert.ok(cena.dialogue.every((e) => e.text.length <= 280))
  assert.equal(cena.dialogue.map((e) => e.text).join(' '), longa)
  assert.equal(cena.stageMoves?.mio.exitAfter, cena.dialogue.at(-1)!.id)
})

test('os exemplos do guia são lidos sem avisos', () => {
  const guia = readFileSync('LINGUAGEM.md', 'utf8')
  const [historia, lia] = [...guia.matchAll(/```text\n([\s\S]*?)```/g)].map((m) => m[1])
  assert.deepEqual(ler(historia).avisos, [])
  const { projeto, avisos } = ler(`${lia}\nCena: A\nLia: Oi`)
  assert.deepEqual(avisos, [])
  assert.deepEqual([projeto.importedCharacters[0].ficha?.oculos, projeto.importedCharacters[0].ficha?.acessorio], [true, 'flor'])
  // Toda peça citada no guia existe, e toda peça que existe está no guia.
  const { pecas } = catalogo
  for (const { nome } of [...pecas.peles, ...pecas.penteados, ...pecas.cabelos, ...pecas.olhos, ...pecas.roupas, ...pecas.acessorios])
    assert.ok(guia.includes(nome), nome)
})

test('personagem da galeria com outro nome vai e volta', () => {
  const { projeto, avisos, novos } = ler(
    'Personagem: Dona Lúcia\nDesenho: Mio\n\nCena: A\nDona Lúcia (feliz): Oi\nDavi: Olá\n[Dona Lúcia sai]\nFim'
  )
  assert.deepEqual(avisos, [])
  assert.deepEqual(novos, [])
  assert.deepEqual(projeto.story.characterNames, { mio: 'Dona Lúcia' })
  const fala = projeto.story.scenes[0].dialogue[0]
  assert.ok(fala.type === 'line' && fala.speakerId === 'mio' && fala.expression === 'feliz')
  idaEVolta(projeto)
})

test('desenho que não existe ou já tem dono vira aviso', () => {
  const { avisos } = ler(
    'Personagem: Ana\nDesenho: Mio\nPersonagem: Bia\nDesenho: Mio\nPersonagem: Rui\nDesenho: Zeca\nCena: A\nAna: Oi\nFim'
  )
  assert.deepEqual(avisos.map((a) => a.linha), [4, 6])
})

test('personagem do escritor com outro nome leva as imagens junto', () => {
  const p = ler('Cena: A\nZeca: Oi\nLia: Oi\nFim', [
    { pasta: 'personagens', nome: 'zeca_calmo', url: 'data:,1' }
  ]).projeto
  p.story.characterNames = { zeca: 'Seu Zé McLeod', lia: 'Bia' }
  const { texto, arquivos } = escreverRoteiro(p, catalogo)
  assert.deepEqual(arquivos.map((a) => a.nome), ['seu-zé-mcleod_calmo'])
  const lido = ler(texto, arquivos)
  assert.deepEqual(lido.avisos, [])
  assert.equal(lido.projeto.story.characterNames?.['seu-zé-mcleod'], 'Seu Zé McLeod')
  assert.deepEqual(lido.projeto.importedCharacters.map((a) => a.url), p.importedCharacters.map((a) => a.url))
  assert.equal(escreverRoteiro(lido.projeto, catalogo).texto, texto)
})
