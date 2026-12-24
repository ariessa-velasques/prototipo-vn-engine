import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react'
import type { SaveJogo } from '../../preload'
import type { ProjectFile } from './types'
import { BUILTIN_BACKGROUNDS, BUILTIN_CHARACTERS } from './assetCatalog'
import { buildCharacterDefinitions } from './characters'
import { BUILTIN_SOUNDS, SOM_ESCOLHER } from './soundCatalog'
import { tocarEfeito, tocarMusica } from './player/som'
import { andarNaLista } from './foco'
import { StoryPlayer, type PontoDaHistoria } from './player/StoryPlayer'
import { GameMenu } from './player/GameMenu'

/**
 * R3: raiz do jogo exportado: abre direto na experiência de jogo, sem
 * nenhuma tela de edição.
 *
 * O projeto (formato ADR-0014: história + imagens importadas como data
 * URLs) vem embutido no build (`JogoEmbutido`) ou de um arquivo ao lado do
 * executável (`JogoDoArquivo`, ADR-0055): nada é carregado de rede.
 */
export function GameApp({ project }: { project: ProjectFile }): JSX.Element {
  const story = project.story
  const { backgrounds, characters, sons } = useMemo(
    () => ({
      backgrounds: [...BUILTIN_BACKGROUNDS, ...project.importedBackgrounds],
      // Mesmo agrupamento por identidade usado no editor (ADR-0016).
      characters: buildCharacterDefinitions(
        [...BUILTIN_CHARACTERS, ...project.importedCharacters],
        project.story.characterNames
      ),
      sons: [...BUILTIN_SOUNDS, ...(project.importedSounds ?? [])]
    }),
    [project]
  )
  const [jogando, setJogando] = useState(false)
  const [inicio, setInicio] = useState<PontoDaHistoria | null>(null)
  const [saves, setSaves] = useState<SaveJogo[]>([])

  // O <title> do HTML é o da ferramenta de autoria; no jogo exportado a
  // janela leva o título da história.
  useEffect(() => {
    document.title = story.title || 'Visual Novel'
  }, [story.title])

  // No menu, as setas valem desde a primeira tecla.
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (jogando) return
    function aoTeclar(e: KeyboardEvent): void {
      if (document.activeElement === document.body) andarNaLista(e, raiz.current)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [jogando])

  /** ADR-0025: as partidas salvas ficam no disco, por projeto. */
  const recarregarSaves = useCallback(async () => {
    const r = await window.api?.saves.listar(project.id)
    // Ignora saves do formato anterior aos lotes (sem `slot`).
    if (r?.ok) setSaves((r.saves ?? []).filter((s) => typeof s.slot === 'number'))
  }, [project.id])

  useEffect(() => {
    recarregarSaves()
  }, [recarregarSaves, jogando])

  useEffect(() => {
    if (!jogando) tocarMusica(sons.find((s) => s.id === story.menuMusicId))
  }, [jogando, sons, story.menuMusicId])

  /** Começa do zero ou de uma partida salva. */
  function comecar(ponto: PontoDaHistoria | null): void {
    tocarEfeito(SOM_ESCOLHER, true)
    setInicio(ponto)
    setJogando(true)
  }

  return (
    <div className="game-app" ref={raiz} role={jogando ? undefined : 'main'}>
      {jogando ? (
        <StoryPlayer
          story={story}
          storyId={project.id}
          inicio={inicio}
          backgrounds={backgrounds}
          characters={characters}
          sons={sons}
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
            comecar(null)
          }}
          onContinue={(save) => {
            comecar(save)
          }}
          onLoadSlot={(slot) => {
            const save = saves.find((s) => s.slot === slot)
            if (!save) return
            comecar(save)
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
