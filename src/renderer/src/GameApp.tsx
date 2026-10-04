import { useCallback, useEffect, useState, type JSX } from 'react'
import type { SaveJogo } from '../../preload'
import type { ProjectFile } from './types'
import { BUILTIN_BACKGROUNDS, BUILTIN_CHARACTERS } from './assetCatalog'
import { buildCharacterDefinitions } from './characters'
import { StoryPlayer } from './player/StoryPlayer'
import { GameMenu } from './player/GameMenu'
import projectData from '@story'

/**
 * R3: raiz do jogo exportado. Este componente é usado apenas no build de
 * jogo (`--mode player`): abre direto na experiência de jogo, sem nenhuma
 * tela de edição — o executável distribuído contém somente a história, o
 * player e o menu inicial (adicional de demonstração, fora de R1–R4).
 *
 * O projeto vem do alias `@story` (formato ADR-0014: história + imagens
 * importadas como data URLs), embutido no executável em tempo de build
 * (ADR-0010/ADR-0017): nada é carregado de rede.
 */
const project = projectData as unknown as ProjectFile
const story = project.story
const backgrounds = [...BUILTIN_BACKGROUNDS, ...project.importedBackgrounds]
// Mesmo agrupamento por identidade usado no editor (ADR-0016).
const characters = buildCharacterDefinitions([
  ...BUILTIN_CHARACTERS,
  ...project.importedCharacters
])

export function GameApp(): JSX.Element {
  const [jogando, setJogando] = useState(false)
  const [inicio, setInicio] = useState<{ sceneId: string; entryIndex: number } | null>(null)
  const [saves, setSaves] = useState<SaveJogo[]>([])

  // O <title> do HTML é o da ferramenta de autoria; no jogo exportado a
  // janela leva o título da história. O efeito fica DENTRO do componente,
  // nunca no escopo do módulo: App.tsx importa este arquivo também no
  // build do editor, e um efeito de módulo renomearia a janela do editor.
  useEffect(() => {
    document.title = story.title || 'Visual Novel'
  }, [])

  /** ADR-0025: as partidas salvas ficam no disco, por projeto. */
  const recarregarSaves = useCallback(async () => {
    const r = await window.api?.saves.listar(project.id)
    // Ignora saves do formato anterior aos lotes (sem `slot`).
    if (r?.ok) setSaves((r.saves ?? []).filter((s) => typeof s.slot === 'number'))
  }, [])

  useEffect(() => {
    recarregarSaves()
  }, [recarregarSaves, jogando])

  return (
    <div className="game-app">
      {jogando ? (
        <StoryPlayer
          story={story}
          storyId={project.id}
          inicio={inicio}
          backgrounds={backgrounds}
          characters={characters}
          onExit={() => setJogando(false)}
          exitLabel="Voltar ao menu"
        />
      ) : (
        <GameMenu
          title={story.title || 'Visual Novel'}
          about={story.about ?? ''}
          background={story.menuBackground ?? null}
          saves={saves}
          onStart={() => {
            setInicio(null)
            setJogando(true)
          }}
          onContinue={(save) => {
            setInicio({ sceneId: save.sceneId, entryIndex: save.entryIndex })
            setJogando(true)
          }}
          onLoadSlot={(slot) => {
            const save = saves.find((s) => s.slot === slot)
            if (!save) return
            setInicio({ sceneId: save.sceneId, entryIndex: save.entryIndex })
            setJogando(true)
          }}
          onDeleteSave={async (saveId) => {
            await window.api?.saves.excluir(project.id, saveId)
            recarregarSaves()
          }}
          onQuit={() => window.close()}
        />
      )}
    </div>
  )
}
