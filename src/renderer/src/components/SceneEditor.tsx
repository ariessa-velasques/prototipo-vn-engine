import { useEffect, useState, type JSX } from 'react'
import type { CharacterDefinition, ImageAsset, Scene, Story, SoundAsset } from '../types'
import { caixaDaHistoria } from '../caixaDialogo'
import { falasComExpressao } from '../expressoes'
import { andarNaLista } from '../foco'
import { lugaresLivres, nomeDaCena, porNoPalco } from '../cenas'
import { cenasQueUsam, escolhidos, type TipoEscolhido } from '../escolhidos'
import { findCharacter } from '../characters'
import { BackgroundPanel } from './BackgroundPanel'
import { CharacterPanel } from './CharacterPanel'
import { CampoTexto } from './CampoTexto'
import { SoundPicker } from './SoundPicker'
import { DialogueEditor } from './DialogueEditor'
import { ScenePreview } from './ScenePreview'
import { DivisorPainel } from './DivisorPainel'

/** Uma ou duas frases: o leitor de tela lê isto antes da primeira fala. */
const LIMITE_DESCRICAO = 200

/** Valor de "Sem música" na lista; no modelo é `null`. */
const SEM_MUSICA = '__nenhuma__'

interface SceneEditorProps {
  /** A cena em edição. */
  scene: Scene
  /** A história inteira: destinos possíveis e o que já está no projeto. */
  story: Story
  backgrounds: ImageAsset[]
  /** Elenco do projeto, agrupado por identidade (ADR-0016). */
  definitions: CharacterDefinition[]
  onPatchScene: (patch: Partial<Scene>) => void
  /** Cria uma cena nova na história e a devolve. */
  onAddScene: () => Scene
  /** Troca a cena ativa (usada por "+ Criar próxima cena"). */
  onNavigateToScene: (sceneId: string) => void
  /** Fala a destacar ao abrir, vinda da revisão (ADR-0034). */
  entradaInicial?: string | null
  /** Leva itens da galeria para o projeto, ou os tira dele (ADR-0038). */
  onAdicionar: (tipo: TipoEscolhido, ids: string[]) => void
  onRemover: (tipo: TipoEscolhido, id: string) => void
  onImportBackgrounds: (assets: ImageAsset[]) => void
  onImportCharacters: (assets: ImageAsset[]) => void
  /** Imagens de personagem importadas e o que se faz com elas (ADR-0042). */
  importadas: ImageAsset[]
  onReposicionar: (imagens: ImageAsset[]) => void
  onApagarExpressao: (personagemId: string, expressao: string, substituta: string) => void
  onNomes: (nomes: Record<string, string>) => void
  sons: SoundAsset[]
  onImportarSom: (som: SoundAsset) => void
  /** Testa a história a partir desta cena. */
  onJogarDaqui: () => void
  onVerTeclas: () => void
}

/**
 * R1: tela do editor de cena — o coração da edição visual direta.
 *
 * Três regiões: painel de fundos (esquerda), palco + sequência de diálogo
 * (centro, ADR-0012) e painel de personagens (direita). O palco mostra a
 * fala selecionada na lista, em tempo real; fundo e personagem valem para
 * a cena inteira.
 *
 * O estado da história vive no EditorApp (fluxo unidirecional): este
 * componente recebe a cena ativa e emite patches.
 */
export function SceneEditor({
  scene,
  story,
  backgrounds,
  definitions,
  onPatchScene,
  onAddScene,
  onNavigateToScene,
  entradaInicial = null,
  onAdicionar,
  onRemover,
  onImportBackgrounds,
  onImportCharacters,
  importadas,
  onReposicionar,
  onApagarExpressao,
  onNomes,
  sons,
  onImportarSom,
  onJogarDaqui,
  onVerTeclas
}: SceneEditorProps): JSX.Element {
  // Qual entrada da sequência aparece na caixa de diálogo do preview.
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(entradaInicial)

  // Vindo da revisão, a fala apontada pode estar fora da tela.
  useEffect(() => {
    if (entradaInicial) {
      document.querySelector('.dialogue-entry.is-selected')?.scrollIntoView({ block: 'center' })
    }
  }, [entradaInicial])

  const selectedBackground = backgrounds.find((a) => a.id === scene.backgroundId) ?? null

  // Índice da entrada mostrada no palco: as expressões dependem da
  // POSIÇÃO na sequência (a última usada por cada personagem), não só da
  // entrada isolada (ADR-0016).
  const foundIndex = scene.dialogue.findIndex((e) => e.id === selectedEntryId)
  const previewIndex = foundIndex >= 0 ? foundIndex : 0
  const previewEntry = scene.dialogue[previewIndex] ?? null

  // R1: quem está no palco fala; quem é da história mas não está aqui pode
  // ser chamado pela própria lista de "quem fala" (ADR-0055).
  const cast = (['esquerda', 'centro', 'direita'] as const)
    .map((position) => findCharacter(definitions, scene.characters[position]))
    .filter((c): c is CharacterDefinition => c !== null)
  const foraDaCena = [
    ...new Set([
      ...escolhidos(story, 'personagens'),
      ...scene.dialogue.flatMap((e) => (e.type === 'line' && e.speakerId ? [e.speakerId] : []))
    ])
  ]
    .filter((id) => !cast.some((c) => c.id === id))
    .map((id) => findCharacter(definitions, id))
    .filter((c): c is CharacterDefinition => c !== null)

  // "+ Criar próxima cena": cria, aponta o nextSceneId e abre a nova cena.
  function createNextScene(): void {
    const next = onAddScene()
    onPatchScene({ nextSceneId: next.id })
    onNavigateToScene(next.id)
    setSelectedEntryId(null)
  }

  return (
    <div className="editor-body">
      <main className="editor-stage">
        <div className="scene-title-bar">
          <input
            id="scene-title"
            type="text"
            aria-label="Nome da cena"
            value={scene.title}
            maxLength={60}
            onChange={(e) => onPatchScene({ title: e.target.value })}
          />
          {scene.id !== story.startSceneId && (
            <button
              type="button"
              className="scene-ir"
              title="Testa a história a partir desta cena (Shift+F5)"
              onClick={onJogarDaqui}
            >
              Jogar daqui
            </button>
          )}
          {story.scenes.length > 1 && (
            <>
              <button type="button" className="scene-ir" popoverTarget="lista-cenas">
                Trocar de cena
              </button>
              <div
                id="lista-cenas"
                popover="auto"
                className="lista-cenas"
                onToggle={(e) => {
                  if (e.newState !== 'open') return
                  e.currentTarget.querySelector<HTMLElement>('[aria-current]')?.focus()
                }}
                onKeyDown={(e) => andarNaLista(e, e.currentTarget)}
              >
                {story.scenes.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-current={s.id === scene.id ? 'true' : undefined}
                    popoverTarget="lista-cenas"
                    popoverTargetAction="hide"
                    onClick={() => {
                      setSelectedEntryId(null)
                      onNavigateToScene(s.id)
                    }}
                  >
                    {nomeDaCena(s)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <ScenePreview
          key={`palco-${scene.id}`}
          scene={scene}
          background={selectedBackground}
          definitions={definitions}
          entryIndex={previewIndex}
          caixa={caixaDaHistoria(story.dialogueBox)}
        />

        <DialogueEditor
          key={scene.id}
          dialogue={scene.dialogue}
          stageMoves={scene.stageMoves}
          nextSceneId={scene.nextSceneId}
          allScenes={story.scenes}
          cast={cast}
          foraDaCena={foraDaCena}
          lugaresLivres={lugaresLivres(scene.characters)}
          onChamar={(ids) => onPatchScene({ characters: porNoPalco(scene.characters, ids) })}
          onAbrirCena={(id) => {
            setSelectedEntryId(null)
            onNavigateToScene(id)
          }}
          sons={sons}
          onImportarSom={onImportarSom}
          selectedEntryId={previewEntry?.id ?? null}
          onSelectEntry={setSelectedEntryId}
          onDialogueChange={(dialogue) => onPatchScene({ dialogue })}
          onNextSceneChange={(nextSceneId) => onPatchScene({ nextSceneId })}
          onAddScene={onAddScene}
          onCreateNextScene={createNextScene}
          onVerTeclas={onVerTeclas}
        />

        <details className="scene-mais">
          <summary>
            Descrição para leitor de tela
            <span>{scene.description?.trim() ? 'preenchida' : 'opcional'}</span>
          </summary>
          <CampoTexto
            className="scene-descricao"
            value={scene.description ?? ''}
            placeholder="O que se vê nesta cena?"
            ariaLabel="Descrição da cena para leitor de tela"
            limite={LIMITE_DESCRICAO}
            linhasMax={4}
            onChange={(description) => onPatchScene({ description })}
          />
        </details>
      </main>

      <DivisorPainel />
      <aside className="editor-sidebar" id="painel-da-cena">
        <BackgroundPanel
          backgrounds={backgrounds}
          escolhidos={escolhidos(story, 'fundos')}
          selectedId={scene.backgroundId}
          onSelect={(id) => onPatchScene({ backgroundId: id })}
          onAdicionar={(ids) => {
            onAdicionar('fundos', ids)
            // Quem adiciona um fundo a uma cena sem fundo quer vê-lo nela.
            if (scene.backgroundId === null) onPatchScene({ backgroundId: ids[0] })
          }}
          onRemover={(id) => onRemover('fundos', id)}
          cenasQueUsam={(id) => cenasQueUsam(story, 'fundos', id)}
          onImport={onImportBackgrounds}
        />
        <CharacterPanel
          definitions={definitions}
          escolhidos={escolhidos(story, 'personagens')}
          characters={scene.characters}
          onCharactersChange={(chars) => onPatchScene({ characters: chars })}
          scene={scene}
          onStageMovesChange={(stageMoves) => onPatchScene({ stageMoves })}
          onAdicionar={(ids) => {
            onAdicionar('personagens', ids)
            // Quem cabe já entra na cena; um elenco inteiro só vai para a lista.
            if (ids.length <= lugaresLivres(scene.characters))
              onPatchScene({ characters: porNoPalco(scene.characters, ids) })
          }}
          onRemover={(id) => onRemover('personagens', id)}
          cenasQueUsam={(id) => cenasQueUsam(story, 'personagens', id)}
          onImport={onImportCharacters}
          importadas={importadas}
          onReposicionar={onReposicionar}
          falasCom={(id, expressao) => falasComExpressao(story, id, expressao)}
          onApagarExpressao={onApagarExpressao}
          nomes={story.characterNames}
          onNomes={onNomes}
        />
        <section className="panel">
          <h2 className="panel-title">Música</h2>
          <SoundPicker
            key={scene.id}
            tipo="musica"
            sons={sons}
            valor={scene.musicId === null ? SEM_MUSICA : (scene.musicId ?? '')}
            semSom={[
              { valor: '', nome: 'Continuar a da cena anterior' },
              { valor: SEM_MUSICA, nome: 'Sem música' }
            ]}
            rotulo="Música da cena"
            onChange={(id) =>
              onPatchScene({ musicId: id === '' ? undefined : id === SEM_MUSICA ? null : id })
            }
            onImportar={onImportarSom}
          />
        </section>
      </aside>
    </div>
  )
}
