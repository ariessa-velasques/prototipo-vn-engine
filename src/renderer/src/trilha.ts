/**
 * Regras da trilha sonora (ADR-0046). Funções puras, testadas em
 * `testes/trilha.test.ts`.
 */
import type { Scene, SoundAsset, Story } from './types'

/** Música que toca ao entrar numa cena, dada a que já estava tocando. */
export function musicaDaCena(scene: Scene | undefined, atual: string | null): string | null {
  return scene?.musicId === undefined ? atual : scene.musicId
}

/**
 * Música que estaria tocando ao chegar a uma cena pelo caminho mais curto.
 * Usada ao começar no meio da história, sem ter passado pelo começo.
 */
export function musicaAoChegar(story: Story, sceneId: string): string | null {
  const cenas = new Map(story.scenes.map((c) => [c.id, c]))
  const fila = [{ id: story.startSceneId, musica: null as string | null }]
  const vistas = new Set<string>()
  while (fila.length > 0) {
    const { id, musica: antes } = fila.shift()!
    const cena = cenas.get(id)
    if (!cena || vistas.has(id)) continue
    vistas.add(id)
    const musica = musicaDaCena(cena, antes)
    if (id === sceneId) return musica
    const ultima = cena.dialogue.at(-1)
    const destinos =
      ultima?.type === 'choice' ? ultima.options.map((o) => o.targetSceneId) : [cena.nextSceneId ?? '']
    fila.push(...destinos.map((destino) => ({ id: destino, musica })))
  }
  return musicaDaCena(cenas.get(sceneId), null)
}

/** Sons importados que a história usa; os outros não vão para o arquivo. */
export function sonsEmUso(story: Story, sons: SoundAsset[]): SoundAsset[] {
  const usados = new Set<string | null | undefined>([story.menuMusicId])
  for (const cena of story.scenes) {
    usados.add(cena.musicId)
    for (const entrada of cena.dialogue) {
      if (entrada.type === 'line') usados.add(entrada.soundId)
    }
  }
  return sons.filter((s) => s.imported && usados.has(s.id))
}
