import type { JSX } from 'react'
import type {
  CharacterDefinition,
  DialogueChoice,
  DialogueEntry,
  Scene,
  SoundAsset
} from '../types'
import { createLine, createOption, lineToChoice } from '../types'
import { findCharacter } from '../characters'
import { CampoTexto } from './CampoTexto'
import { SoundPicker } from './SoundPicker'

/**
 * Limites de escrita, medidos pelo que cabe na caixa de diálogo do jogo
 * sem rolagem (ADR-0022).
 */
export const LIMITE_FALA = 280
export const LIMITE_PERGUNTA = 160
export const LIMITE_OPCAO = 80

const NEW_SCENE_VALUE = '__nova__'

interface DialogueEditorProps {
  dialogue: DialogueEntry[]
  nextSceneId: string | null | undefined
  /** Todas as cenas da história (destinos possíveis de opções e da próxima cena). */
  allScenes: Scene[]
  /** Elenco desta cena (personagens presentes), na ordem do palco. */
  cast: CharacterDefinition[]
  sons: SoundAsset[]
  onImportarSom: (som: SoundAsset) => void
  /** Entrada destacada no preview do palco. */
  selectedEntryId: string | null
  onSelectEntry: (entryId: string) => void
  onDialogueChange: (dialogue: DialogueEntry[]) => void
  onNextSceneChange: (nextSceneId: string | null) => void
  /** Cria uma cena nova na história e a devolve (destino de opção). */
  onAddScene: () => Scene
  /** Cria a próxima cena, define nextSceneId e navega para editá-la. */
  onCreateNextScene: () => void
}

/**
 * R1: edição da sequência de diálogo da cena — a lista ordenada de falas
 * que o jogador percorre com "avançar", sobre o palco fixo (ADR-0012).
 *
 * R4: a última entrada pode virar uma escolha (pergunta + opções); cada
 * opção aponta para uma cena de destino, escolhida numa lista ou criada
 * ali mesmo. A UI guia a convenção "escolha é o fim da cena": depois de
 * uma escolha não dá para adicionar falas nem definir próxima cena.
 *
 * R2: todo texto (falas, pergunta, opções) é digitado pelo escritor.
 */
export function DialogueEditor({
  dialogue,
  nextSceneId,
  allScenes,
  cast,
  sons,
  onImportarSom,
  selectedEntryId,
  onSelectEntry,
  onDialogueChange,
  onNextSceneChange,
  onAddScene,
  onCreateNextScene
}: DialogueEditorProps): JSX.Element {
  const lastEntry = dialogue[dialogue.length - 1]
  const endsInChoice = lastEntry?.type === 'choice'

  function patchEntry(entryId: string, patch: Partial<DialogueEntry>): void {
    onDialogueChange(
      dialogue.map((e) => (e.id === entryId ? ({ ...e, ...patch } as DialogueEntry) : e))
    )
  }

  function removeEntry(entryId: string): void {
    onDialogueChange(dialogue.filter((e) => e.id !== entryId))
  }

  function addLine(): void {
    const line = createLine()
    onDialogueChange([...dialogue, line])
    onSelectEntry(line.id)
  }

  // Converte a última fala no fecho de escolha da cena (o texto vira a
  // pergunta) — seguindo a convenção de que a escolha encerra a cena.
  function convertLastLineToChoice(): void {
    if (!lastEntry || lastEntry.type !== 'line') return
    const choice = lineToChoice(lastEntry)
    onDialogueChange([...dialogue.slice(0, -1), choice])
    onSelectEntry(choice.id)
    onNextSceneChange(null)
  }

  function renderChoice(entry: DialogueChoice, index: number): JSX.Element {
    const patchOption = (optionId: string, patch: Partial<(typeof entry.options)[0]>): void =>
      patchEntry(entry.id, {
        options: entry.options.map((o) => (o.id === optionId ? { ...o, ...patch } : o))
      })

    return (
      <li
        key={entry.id}
        className={`dialogue-entry dialogue-entry--choice ${
          entry.id === selectedEntryId ? 'is-selected' : ''
        }`}
        onClick={() => onSelectEntry(entry.id)}
        onFocus={() => onSelectEntry(entry.id)}
      >
        <div className="dialogue-entry-head">
          <span className="dialogue-entry-index">{index + 1}</span>
          <span className="dialogue-entry-kind">Escolha — encerra a cena</span>
          <button
            type="button"
            className="entry-remove"
            title="Remover a escolha"
            aria-label="Remover a escolha"
            onClick={(e) => {
              e.stopPropagation()
              removeEntry(entry.id)
            }}
          >
            ✕
          </button>
        </div>
        <CampoTexto
          className="choice-question"
          value={entry.text}
          placeholder="Pergunta ou gancho (ex.: O que fazer agora?)"
          ariaLabel="Pergunta da escolha"
          limite={LIMITE_PERGUNTA}
          linhasMax={3}
          onChange={(valor) => patchEntry(entry.id, { text: valor })}
        />
        <ul className="option-list">
          {entry.options.map((option, posicao) => (
            <li key={option.id} className="option-row">
              <CampoTexto
                className="option-text"
                value={option.text}
                ariaLabel={`Texto da opção ${posicao + 1}`}
                limite={LIMITE_OPCAO}
                multilinha={false}
                onChange={(valor) => patchOption(option.id, { text: valor })}
              />
              <span className="option-arrow">→</span>
              <select
                value={option.targetSceneId}
                aria-label={`Cena de destino da opção ${posicao + 1}`}
                onChange={(e) => {
                  // R4: destino escolhido numa lista de cenas — ou criado
                  // ali mesmo, sem sair do editor.
                  if (e.target.value === NEW_SCENE_VALUE) {
                    const scene = onAddScene()
                    patchOption(option.id, { targetSceneId: scene.id })
                  } else {
                    patchOption(option.id, { targetSceneId: e.target.value })
                  }
                }}
              >
                <option value="">— escolher destino —</option>
                {allScenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
                <option value={NEW_SCENE_VALUE}>＋ criar cena nova…</option>
              </select>
              <button
                type="button"
                className="entry-remove"
                title="Remover opção"
                aria-label={`Remover a opção ${posicao + 1}`}
                onClick={() =>
                  patchEntry(entry.id, {
                    options: entry.options.filter((o) => o.id !== option.id)
                  })
                }
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="add-option-button"
          onClick={() => patchEntry(entry.id, { options: [...entry.options, createOption()] })}
        >
          + Adicionar opção
        </button>
      </li>
    )
  }

  return (
    <section className="dialogue-editor">
      <h2 className="panel-title">Falas</h2>

      {dialogue.length === 0 && (
        <p className="dialogue-empty-hint">Nenhuma fala ainda — adicione a primeira.</p>
      )}

      <ul className="dialogue-list">
        {dialogue.map((entry, index) =>
          entry.type === 'choice' ? (
            renderChoice(entry, index)
          ) : (
            <li
              key={entry.id}
              className={`dialogue-entry ${entry.id === selectedEntryId ? 'is-selected' : ''}`}
              onClick={() => onSelectEntry(entry.id)}
              // Quem anda com Tab vê no palco a fala em que está (ADR-0035).
              onFocus={() => onSelectEntry(entry.id)}
            >
              <span className="dialogue-entry-index">{index + 1}</span>
              {/* R1: quem fala é escolhido entre os personagens do elenco
                  desta cena — não é texto livre (ADR-0016). */}
              <select
                className="entry-speaker"
                value={entry.speakerId}
                aria-label={`Quem fala na fala ${index + 1}`}
                onChange={(e) => {
                  const speakerId = e.target.value
                  const character = findCharacter(cast, speakerId)
                  patchEntry(entry.id, {
                    speakerId,
                    // Ao trocar de personagem, começa pela expressão padrão.
                    expression: character?.expressions[0]?.name ?? ''
                  })
                }}
              >
                <option value="">— Narração —</option>
                {cast.map((character) => (
                  <option key={character.id} value={character.id}>
                    {character.name}
                  </option>
                ))}
              </select>
              {/* R1: expressão do falante nesta fala; só aparece quando o
                  personagem tem mais de uma variante carregada. */}
              {(() => {
                const character = findCharacter(cast, entry.speakerId)
                if (!character || character.expressions.length <= 1) return null
                return (
                  <select
                    className="entry-expression"
                    value={entry.expression}
                    aria-label={`Expressão na fala ${index + 1}`}
                    onChange={(e) => patchEntry(entry.id, { expression: e.target.value })}
                  >
                    {character.expressions.map((expression) => (
                      <option key={expression.name} value={expression.name}>
                        {expression.label}
                      </option>
                    ))}
                  </select>
                )
              })()}
              <CampoTexto
                className="entry-text"
                value={entry.text}
                placeholder="Texto da fala…"
                ariaLabel={`Texto da fala ${index + 1}`}
                limite={LIMITE_FALA}
                linhasMax={4}
                onChange={(valor) => patchEntry(entry.id, { text: valor })}
              />
              <SoundPicker
                tipo="efeito"
                compacto
                sons={sons}
                valor={entry.soundId ?? ''}
                semSom={[{ valor: '', nome: '♪' }]}
                rotulo={`Efeito sonoro da fala ${index + 1}`}
                onChange={(id) => patchEntry(entry.id, { soundId: id || undefined })}
                onImportar={onImportarSom}
              />
              <button
                type="button"
                className="entry-remove"
                title="Remover fala"
                aria-label={`Remover a fala ${index + 1}`}
                onClick={(e) => {
                  e.stopPropagation()
                  removeEntry(entry.id)
                }}
              >
                ✕
              </button>
            </li>
          )
        )}
      </ul>

      <div className="dialogue-actions">
        {!endsInChoice && (
          <>
            <button type="button" className="toolbar-button add-line-button" onClick={addLine}>
              + Adicionar fala
            </button>
            <button
              type="button"
              className="toolbar-button to-choice-button"
              disabled={!lastEntry || lastEntry.type !== 'line'}
              title="A última fala vira a pergunta de uma escolha"
              onClick={convertLastLineToChoice}
            >
              Terminar com uma escolha
            </button>
          </>
        )}
      </div>

      {!endsInChoice && (
        <div className="next-scene-row">
          <label htmlFor="next-scene">Depois, ir para</label>
          <select
            id="next-scene"
            value={nextSceneId ?? ''}
            onChange={(e) => onNextSceneChange(e.target.value === '' ? null : e.target.value)}
          >
            <option value="">— fim da história —</option>
            {allScenes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="toolbar-button create-next-button"
            onClick={onCreateNextScene}
          >
            + Criar próxima cena
          </button>
        </div>
      )}
    </section>
  )
}
