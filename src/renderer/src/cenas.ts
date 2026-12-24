/**
 * Criar e ligar cenas sem perder nada do que foi escrito (ADR-0055).
 * Funções puras, testadas em `testes/cenas.test.ts`.
 */
import type { CharacterPosition, ChoiceOption, DialogueEntry, Scene } from './types'

/** O próximo "Cena N" livre: excluir uma cena não faz o nome se repetir. */
export function nomeDeCenaNova(scenes: Pick<Scene, 'title'>[]): string {
  const usados = new Set(scenes.map((s) => s.title.trim()))
  let n = scenes.length + 1
  while (usados.has(`Cena ${n}`)) n += 1
  return `Cena ${n}`
}

/** Nome para as listas, onde uma cena sem nome ficaria invisível. */
export const nomeDaCena = (cena: Pick<Scene, 'title'>): string =>
  cena.title.trim() || 'Cena sem nome'

/**
 * Liga uma cena a outra. Se ela termina em escolha, ocupa a primeira opção
 * ainda sem destino; só cria uma opção quando todas já levam a algum lugar.
 */
export function ligarCena(
  cena: Scene,
  destino: string,
  novaOpcao: (destino: string) => ChoiceOption
): Scene {
  const ultima = cena.dialogue.at(-1)
  if (ultima?.type !== 'choice') return { ...cena, nextSceneId: destino }
  const livre = ultima.options.find((o) => o.targetSceneId === '')
  const options = livre
    ? ultima.options.map((o) => (o === livre ? { ...o, targetSceneId: destino } : o))
    : [...ultima.options, novaOpcao(destino)]
  return { ...cena, dialogue: [...cena.dialogue.slice(0, -1), { ...ultima, options }] }
}

/** Desfaz a ligação de uma opção; o texto dela continua na escolha. */
export function soltarOpcao(cena: Scene, opcaoId: string): Scene {
  if (!cena.dialogue.some((e) => e.type === 'choice' && e.options.some((o) => o.id === opcaoId)))
    return cena
  return {
    ...cena,
    dialogue: cena.dialogue.map((e) =>
      e.type === 'choice'
        ? {
            ...e,
            options: e.options.map((o) => (o.id === opcaoId ? { ...o, targetSceneId: '' } : o))
          }
        : e
    )
  }
}

/**
 * Termina a cena com uma escolha de duas opções. As falas ficam como estão;
 * só uma última fala em branco cede o lugar. Se a cena já continuava em
 * outra, a primeira opção leva até lá.
 */
export function terminarComEscolha(
  cena: Pick<Scene, 'dialogue' | 'nextSceneId'>,
  escolhaId: string,
  novaOpcao: (destino?: string) => ChoiceOption
): { dialogue: DialogueEntry[]; nextSceneId: null } | null {
  const ultima = cena.dialogue.at(-1)
  if (ultima?.type === 'choice') return null
  const vazia = ultima?.text.trim() === ''
  return {
    dialogue: [
      ...(vazia ? cena.dialogue.slice(0, -1) : cena.dialogue),
      {
        // O mesmo id: uma entrada marcada na fala em branco continua valendo.
        id: vazia ? ultima!.id : escolhaId,
        type: 'choice',
        text: '',
        options: [novaOpcao(cena.nextSceneId ?? ''), novaOpcao()]
      }
    ],
    nextSceneId: null
  }
}

const ORDEM: CharacterPosition[] = ['esquerda', 'direita', 'centro']

/** Põe pessoas nos lugares livres do palco; quem não couber fica de fora. */
export function porNoPalco(characters: Scene['characters'], ids: string[]): Scene['characters'] {
  const novo = { ...characters }
  for (const id of ids) {
    if (Object.values(novo).includes(id)) continue
    const livre = ORDEM.find((lugar) => novo[lugar] === null)
    if (livre) novo[livre] = id
  }
  return novo
}

export const lugaresLivres = (characters: Scene['characters']): number =>
  ORDEM.filter((lugar) => characters[lugar] === null).length
