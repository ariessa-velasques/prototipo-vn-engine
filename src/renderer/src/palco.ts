/**
 * Quem está no palco em cada fala (ADR-0049). Funções puras, testadas em
 * `testes/palco.test.ts`.
 */
import type { DialogueEntry, Scene } from './types'

/**
 * Sem nada marcado, a pessoa fica na cena inteira. Marcação de uma fala
 * que não existe mais deixa de valer.
 *
 * Se a saída vem antes da entrada, a pessoa começa em cena, sai e volta.
 */
export function estaNoPalco(scene: Scene, characterId: string, indice: number): boolean {
  const marcas = scene.stageMoves?.[characterId]
  if (!marcas) return true
  const entra = scene.dialogue.findIndex((e) => e.id === marcas.enterAt)
  const sai = scene.dialogue.findIndex((e) => e.id === marcas.exitAfter)
  if (sai < 0) return indice >= entra
  if (entra < 0) return indice <= sai
  return entra <= sai ? indice >= entra && indice <= sai : indice <= sai || indice >= entra
}

/**
 * Quem não está falando escurece, também na narração (ADR-0057). Numa
 * escolha, ou numa fala ainda em branco, ninguém escurece.
 */
export function ficaEscuro(entrada: DialogueEntry | undefined, characterId: string): boolean {
  if (entrada?.type !== 'line' || entrada.speakerId === characterId) return false
  return entrada.speakerId !== '' || entrada.text.trim() !== ''
}

/** Marca (ou desmarca, sem `entryId`) a entrada ou a saída de alguém. */
export function marcarPalco(
  scene: Scene,
  characterId: string,
  qual: 'enterAt' | 'exitAfter',
  entryId: string | undefined
): Scene['stageMoves'] {
  const { [characterId]: atual, ...outros } = scene.stageMoves ?? {}
  const nova = { ...atual, [qual]: entryId }
  if (nova.enterAt || nova.exitAfter) return { ...outros, [characterId]: nova }
  return Object.keys(outros).length > 0 ? outros : undefined
}
