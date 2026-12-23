// Testes das regras da trilha sonora (ADR-0046).
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { musicaAoChegar, musicaDaCena, sonsEmUso } from '../src/renderer/src/trilha.ts'
import type { Scene, SoundAsset, Story } from '../src/renderer/src/types.ts'

const cena = (parte: Partial<Scene>): Scene => ({ dialogue: [], ...parte }) as unknown as Scene

test('sem escolha a música continua; null é silêncio', () => {
  assert.equal(musicaDaCena(cena({}), 'noite'), 'noite')
  assert.equal(musicaDaCena(cena({ musicId: null }), 'noite'), null)
  assert.equal(musicaDaCena(cena({ musicId: 'passeio' }), 'noite'), 'passeio')
  assert.equal(musicaDaCena(undefined, null), null)
})

test('só os sons importados em uso vão para o arquivo', () => {
  const som = (id: string, imported = true): SoundAsset => ({ id, label: id, kind: 'musica', imported })
  const story = {
    menuMusicId: 'menu',
    scenes: [
      cena({
        musicId: 'cena',
        dialogue: [{ id: 'f', type: 'line', speakerId: '', expression: '', text: '', soundId: 'fala' }]
      })
    ]
  } as unknown as Story
  const sons = [som('menu'), som('cena'), som('fala'), som('sobra'), som('noite', false)]
  assert.deepEqual(sonsEmUso(story, sons).map((s) => s.id), ['menu', 'cena', 'fala'])
})

test('todo som do catálogo tem arquivo, e todo arquivo está no catálogo', () => {
  const catalogo = readFileSync('src/renderer/src/soundCatalog.ts', 'utf8')
  const listados = [...catalogo.matchAll(/^ {2}\['([a-z-]+)',/gm)].map((m) => m[1])
  const arquivos = readdirSync('src/renderer/src/assets/sounds').map((f) => f.replace('.ogg', ''))
  assert.deepEqual([...listados, 'ui-avancar', 'ui-escolher'].sort(), arquivos.sort())
})

test('começar no meio da história acha a música do caminho', () => {
  const story = {
    startSceneId: 'a',
    scenes: [
      cena({ id: 'a', musicId: 'noite', nextSceneId: 'b' }),
      cena({ id: 'b', nextSceneId: 'a' }),
      cena({ id: 'solta' })
    ]
  } as unknown as Story
  assert.equal(musicaAoChegar(story, 'b'), 'noite')
  assert.equal(musicaAoChegar(story, 'solta'), null)
})
