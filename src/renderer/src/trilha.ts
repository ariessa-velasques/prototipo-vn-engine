/**
 * Regras da trilha sonora (ADR-0046). Funções puras, testadas em
 * `testes/trilha.test.ts`.
 */
import type { Scene, SoundAsset, Story } from './types'

/** Música que toca ao entrar numa cena, dada a que já estava tocando. */
export function musicaDaCena(scene: Scene | undefined, atual: string | null): string | null {
  return scene?.musicId === undefined ? atual : scene.musicId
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
