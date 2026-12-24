import { useCallback, useEffect, useRef, useState, type JSX } from 'react'
import type { SaveJogo } from '../../preload'
import type { ProjectFile } from './types'
import { BUILTIN_BACKGROUNDS, BUILTIN_CHARACTERS } from './assetCatalog'
import { buildCharacterDefinitions } from './characters'
import { BUILTIN_SOUNDS, SOM_ESCOLHER } from './soundCatalog'
import { tocarEfeito, tocarMusica } from './player/som'
import { andarNaLista } from './foco'
import { StoryPlayer, type PontoDaHistoria } from './player/StoryPlayer'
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
const characters = buildCharacterDefinitions(
  [...BUILTIN_CHARACTERS, ...project.importedCharacters],
  story.characterNames
)

const sons = [...BUILTIN_SOUNDS, ...(project.importedSounds ?? [])]

export function GameApp(): JSX.Element {
  const [jogando, setJogando] = useState(false)
  const [inicio, setInicio] = useState<PontoDaHistoria | null>(null)
  const [saves, setSaves] = useState<SaveJogo[]>([])

  // O <title> do HTML é o da ferramenta de autoria; no jogo exportado a
  // janela leva o título da história. O efeito fica DENTRO do componente,
  // nunca no escopo do módulo: App.tsx importa este arquivo também no
  // build do editor, e um efeito de módulo renomearia a janela do editor.
  useEffect(() => {
    document.title = story.title || 'Visual Novel'
  }, [])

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
  }, [])

  useEffect(() => {
    recarregarSaves()
  }, [recarregarSaves, jogando])

  useEffect(() => {
    if (!jogando) tocarMusica(sons.find((s) => s.id === story.menuMusicId))
  }, [jogando])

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
