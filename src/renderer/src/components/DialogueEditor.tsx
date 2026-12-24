import { useEffect, useRef, useState, type ClipboardEvent, type JSX, type KeyboardEvent } from 'react'
import type {
  CharacterDefinition,
  DialogueChoice,
  DialogueEntry,
  DialogueLine,
  Scene,
  SoundAsset
} from '../types'
import { createLine, createOption, newId } from '../types'
import { nomeDaCena, terminarComEscolha } from '../cenas'
import { findCharacter } from '../characters'
import { continuarFala, falasDoTexto, moverFala } from '../falas'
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
  /** Entradas e saídas marcadas, mostradas na fala em que acontecem. */
  stageMoves: Scene['stageMoves']
  nextSceneId: string | null | undefined
  /** Todas as cenas da história (destinos possíveis de opções e da próxima cena). */
  allScenes: Scene[]
  /** Elenco desta cena (personagens presentes), na ordem do palco. */
  cast: CharacterDefinition[]
  /** Da história, mas fora do palco desta cena (ADR-0055). */
  foraDaCena: CharacterDefinition[]
  lugaresLivres: number
  /** Traz pessoas para os lugares livres do palco. */
  onChamar: (ids: string[]) => void
  onAbrirCena: (sceneId: string) => void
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
  onVerTeclas: () => void
}

/**
 * R1: edição da sequência de diálogo da cena — a lista ordenada de falas
 * que o jogador percorre com "avançar", sobre o palco fixo (ADR-0012).
 *
 * R4: a cena pode terminar numa escolha (pergunta + opções); cada
 * opção aponta para uma cena de destino, escolhida numa lista ou criada
 * ali mesmo. A UI guia a convenção "escolha é o fim da cena": depois de
 * uma escolha não dá para adicionar falas nem definir próxima cena.
 *
 * R2: todo texto (falas, pergunta, opções) é digitado pelo escritor.
 */
export function DialogueEditor({
  dialogue,
  stageMoves,
  nextSceneId,
  allScenes,
  cast,
  foraDaCena,
  lugaresLivres,
  onChamar,
  onAbrirCena,
  sons,
  onImportarSom,
  selectedEntryId,
  onSelectEntry,
  onDialogueChange,
  onNextSceneChange,
  onAddScene,
  onCreateNextScene,
  onVerTeclas
}: DialogueEditorProps): JSX.Element {
  const lastEntry = dialogue[dialogue.length - 1]
  const endsInChoice = lastEntry?.type === 'choice'

  function patchEntry(entryId: string, patch: Partial<DialogueEntry>): void {
    onDialogueChange(
      dialogue.map((e) => (e.id === entryId ? ({ ...e, ...patch } as DialogueEntry) : e))
    )
  }

  const lista = useRef<HTMLUListElement>(null)
  /** Fala que recebe o cursor na próxima vez que a lista for desenhada. */
  const focar = useRef<{ id: string; cursor?: number } | null>(null)
  useEffect(() => {
    const alvo = focar.current
    if (!alvo) return
    focar.current = null
    const campo = lista.current?.querySelector<HTMLTextAreaElement>(
      `[data-entrada="${alvo.id}"] textarea, [data-opcao="${alvo.id}"] input`
    )
    campo?.focus()
    campo?.closest('li')?.scrollIntoView({ block: 'nearest' })
    if (alvo.cursor !== undefined) campo?.setSelectionRange(alvo.cursor, alvo.cursor)
  }, [dialogue])

  // Como estava antes de remover ou colar; vale até a próxima mudança.
  const [desfazer, setDesfazer] = useState<{
    texto: string
    antes: DialogueEntry[]
    depois: DialogueEntry[]
  } | null>(null)
  const podeDesfazer = desfazer?.depois === dialogue ? desfazer : null

  function mudarComVolta(depois: DialogueEntry[], texto: string): void {
    setDesfazer({ texto, antes: dialogue, depois })
    onDialogueChange(depois)
  }

  function removeEntry(entryId: string): void {
    const i = dialogue.findIndex((e) => e.id === entryId)
    const vizinha = dialogue[i + 1] ?? dialogue[i - 1]
    if (vizinha) focar.current = { id: vizinha.id }
    mudarComVolta(
      dialogue.filter((e) => e.id !== entryId),
      dialogue[i]?.type === 'choice' ? 'Escolha removida.' : 'Fala removida.'
    )
  }

  function addLine(): void {
    const line = createLine()
    focar.current = { id: line.id }
    onDialogueChange([...dialogue, line])
    onSelectEntry(line.id)
  }

  // ADR-0048: escrever sem tirar as mãos do teclado.
  function aoTeclar(e: KeyboardEvent<HTMLElement>, entry: DialogueLine, index: number): void {
    const campo = e.target
    if (!(campo instanceof HTMLTextAreaElement) || e.nativeEvent.isComposing) return
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      const movida = moverFala(dialogue, entry.id, e.key === 'ArrowUp' ? index - 1 : index + 2)
      if (movida === dialogue) return
      focar.current = { id: entry.id, cursor: campo.selectionStart }
      onDialogueChange(movida)
      return
    }
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return
    e.preventDefault()
    if (entry.text.trim() === '') return
    const seguinte = dialogue[index + 1]
    const noFim = campo.selectionStart >= entry.text.length
    if (noFim && seguinte?.type === 'line' && seguinte.text === '') {
      lista.current
        ?.querySelector<HTMLTextAreaElement>(`[data-entrada="${seguinte.id}"] textarea`)
        ?.focus()
      return
    }
    const { id } = createLine()
    focar.current = { id, cursor: 0 }
    onDialogueChange(continuarFala(dialogue, entry.id, campo.selectionStart, id))
    onSelectEntry(id)
  }

  /** Colar várias linhas numa fala vazia cria uma fala para cada uma. */
  function aoColar(e: ClipboardEvent<HTMLElement>, entry: DialogueLine, index: number): void {
    if (!(e.target instanceof HTMLTextAreaElement) || entry.text !== '') return
    const novas = falasDoTexto(
      e.clipboardData.getData('text/plain'),
      [...cast, ...foraDaCena],
      entry,
      LIMITE_FALA,
      () => createLine().id
    )
    if (novas.length < 2) return
    e.preventDefault()
    const ultima = novas[novas.length - 1]
    focar.current = { id: ultima.id }
    mudarComVolta(
      [...dialogue.slice(0, index), ...novas, ...dialogue.slice(index + 1)],
      `${novas.length} falas coladas.`
    )
    const chamar = foraDaCena.filter((p) => novas.some((f) => f.speakerId === p.id))
    if (chamar.length > 0) onChamar(chamar.map((p) => p.id))
    onSelectEntry(ultima.id)
  }

  // Arrastar pelo número: a linha mostra onde a fala vai entrar.
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [lugar, setLugar] = useState<number | null>(null)
  function pararDeArrastar(): void {
    setArrastando(null)
    setLugar(null)
  }

  // A escolha entra depois da última fala e encerra a cena (ADR-0055).
  function terminar(): void {
    const fim = terminarComEscolha(
      { dialogue, nextSceneId: nextSceneId ?? null },
      newId('escolha'),
      createOption
    )
    if (!fim) return
    const { id } = fim.dialogue.at(-1)!
    focar.current = { id }
    onDialogueChange(fim.dialogue)
    onNextSceneChange(null)
    onSelectEntry(id)
  }

  function novaOpcao(entry: DialogueChoice): void {
    const opcao = createOption()
    focar.current = { id: opcao.id }
    patchEntry(entry.id, { options: [...entry.options, opcao] })
  }

  /** Enter numa opção: vai para a próxima ou cria mais uma. */
  function aoTeclarNaOpcao(e: KeyboardEvent<HTMLElement>, entry: DialogueChoice): void {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement) || e.nativeEvent.isComposing)
      return
    e.preventDefault()
    const campos = [
      ...(e.currentTarget.parentElement?.querySelectorAll<HTMLInputElement>('.option-text input') ??
        [])
    ]
    const seguinte = campos[campos.indexOf(e.target) + 1]
    if (seguinte) return seguinte.focus()
    if (e.target.value.trim() !== '') novaOpcao(entry)
  }

  /** Leva até a cena ligada, para continuar escrevendo nela. */
  function renderAbrir(sceneId: string | null | undefined): JSX.Element | null {
    const destino = allScenes.find((s) => s.id === sceneId)
    return destino ? (
      <button
        type="button"
        className="botao-texto"
        aria-label={`Abrir ${nomeDaCena(destino)}`}
        onClick={() => onAbrirCena(destino.id)}
      >
        Abrir
      </button>
    ) : null
  }

  /** "Davi entra", "Mio sai depois": o que acontece no palco nesta fala. */
  function renderMovimentos(entryId: string): JSX.Element | null {
    const textos = cast.flatMap((pessoa) => {
      const m = stageMoves?.[pessoa.id]
      return [
        ...(m?.enterAt === entryId ? [`${pessoa.name} entra`] : []),
        ...(m?.exitAfter === entryId ? [`${pessoa.name} sai depois`] : [])
      ]
    })
    return textos.length > 0 ? <span className="fala-movimento">{textos.join(' · ')}</span> : null
  }

  function renderChoice(entry: DialogueChoice, index: number): JSX.Element {
    const patchOption = (optionId: string, patch: Partial<(typeof entry.options)[0]>): void =>
      patchEntry(entry.id, {
        options: entry.options.map((o) => (o.id === optionId ? { ...o, ...patch } : o))
      })

    return (
      <li
        key={entry.id}
        data-entrada={entry.id}
        className={`dialogue-entry dialogue-entry--choice ${
          entry.id === selectedEntryId ? 'is-selected' : ''
        }`}
        onClick={() => onSelectEntry(entry.id)}
        onFocus={() => onSelectEntry(entry.id)}
      >
        <div className="dialogue-entry-head">
          <span className="dialogue-entry-index">{index + 1}</span>
          <span className="dialogue-entry-kind">Escolha (encerra a cena)</span>
          {renderMovimentos(entry.id)}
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
            <li
              key={option.id}
              data-opcao={option.id}
              className="option-row"
              onKeyDown={(e) => aoTeclarNaOpcao(e, entry)}
              onFocus={(e) => {
                // O texto inicial sai com a primeira letra digitada.
                const campo = e.target
                if (campo instanceof HTMLInputElement && campo.value === createOption().text)
                  requestAnimationFrame(() => campo.select())
              }}
            >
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
                <option value="">Escolher destino</option>
                {allScenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {nomeDaCena(s)}
                  </option>
                ))}
                <option value={NEW_SCENE_VALUE}>＋ criar cena nova…</option>
              </select>
              {renderAbrir(option.targetSceneId)}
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
          onClick={() => novaOpcao(entry)}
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
        <p className="dialogue-empty-hint">Nenhuma fala ainda. Adicione a primeira.</p>
      )}

      <ul
        ref={lista}
        className="dialogue-list"
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setLugar(null)
        }}
      >
        {dialogue.map((entry, index) =>
          entry.type === 'choice' ? (
            renderChoice(entry, index)
          ) : (
            <li
              key={entry.id}
              data-entrada={entry.id}
              className={[
                'dialogue-entry',
                entry.id === selectedEntryId ? 'is-selected' : '',
                entry.id === arrastando ? 'is-arrastada' : '',
                lugar === index ? 'solta-antes' : '',
                lugar === index + 1 && dialogue[index + 1]?.type !== 'line' ? 'solta-depois' : ''
              ].join(' ')}
              onKeyDown={(e) => aoTeclar(e, entry, index)}
              onPaste={(e) => aoColar(e, entry, index)}
              onDragOver={(e) => {
                if (!arrastando) return
                e.preventDefault()
                const r = e.currentTarget.getBoundingClientRect()
                setLugar(e.clientY > r.top + r.height / 2 ? index + 1 : index)
              }}
              onDrop={(e) => {
                if (!arrastando) return
                e.preventDefault()
                const movida = moverFala(dialogue, arrastando, lugar ?? index)
                if (movida !== dialogue) onDialogueChange(movida)
                pararDeArrastar()
              }}
              onClick={() => onSelectEntry(entry.id)}
              // Quem anda com Tab vê no palco a fala em que está (ADR-0035).
              onFocus={() => onSelectEntry(entry.id)}
            >
              <span
                className="dialogue-entry-index is-alca"
                title="Arraste para mudar de lugar"
                draggable
                onDragStart={(e) => {
                  // Tipo próprio: soltar em outro campo não escreve nada.
                  e.dataTransfer.setData('application/x-fala', entry.id)
                  e.dataTransfer.effectAllowed = 'move'
                  const linha = e.currentTarget.closest('li')
                  if (linha) e.dataTransfer.setDragImage(linha, 12, 20)
                  setArrastando(entry.id)
                }}
                onDragEnd={pararDeArrastar}
              >
                {index + 1}
              </span>
              {/* R1: quem fala é escolhido entre os personagens da história,
                  não é texto livre (ADR-0016). Escolher alguém de fora da
                  cena já o traz para ela (ADR-0055). */}
              <select
                className="entry-speaker"
                value={entry.speakerId}
                aria-label={`Quem fala na fala ${index + 1}`}
                onChange={(e) => {
                  const speakerId = e.target.value
                  const deFora = findCharacter(foraDaCena, speakerId)
                  const character = deFora ?? findCharacter(cast, speakerId)
                  if (deFora) onChamar([speakerId])
                  patchEntry(entry.id, {
                    speakerId,
                    // Ao trocar de personagem, começa pela expressão padrão.
                    expression: character?.expressions[0]?.name ?? ''
                  })
                }}
              >
                <option value="">Narração</option>
                {cast.map((character) => (
                  <option key={character.id} value={character.id}>
                    {character.name}
                  </option>
                ))}
                {foraDaCena.length > 0 && (
                  <optgroup
                    label={lugaresLivres > 0 ? 'Trazer para a cena' : 'Fora da cena (palco cheio)'}
                  >
                    {foraDaCena.map((character) => (
                      <option key={character.id} value={character.id} disabled={lugaresLivres === 0}>
                        {character.name}
                      </option>
                    ))}
                  </optgroup>
                )}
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
              {renderMovimentos(entry.id)}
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

      <p role="status" className={podeDesfazer ? 'falas-desfazer' : 'so-leitor'}>
        {podeDesfazer && (
          <>
            {podeDesfazer.texto}{' '}
            <button
              type="button"
              onClick={() => {
                setDesfazer(null)
                onDialogueChange(podeDesfazer.antes)
              }}
            >
              Desfazer
            </button>
          </>
        )}
      </p>

      <div className="dialogue-actions">
        {!endsInChoice && (
          <>
            <button type="button" className="toolbar-button add-line-button" onClick={addLine}>
              + Adicionar fala
            </button>
            <button
              type="button"
              className="toolbar-button to-choice-button"
              title="Depois das falas, o jogador escolhe um caminho"
              onClick={terminar}
            >
              Terminar com uma escolha
            </button>
          </>
        )}
        <span className="falas-dica">
          <kbd>Enter</kbd> próxima fala ·{' '}
          <button type="button" aria-keyshortcuts="F1" onClick={onVerTeclas}>
            Ver todas as teclas
          </button>
        </span>
      </div>

      {!endsInChoice && (
        <div className="next-scene-row">
          <label htmlFor="next-scene">Depois, ir para</label>
          <select
            id="next-scene"
            value={nextSceneId ?? ''}
            onChange={(e) => onNextSceneChange(e.target.value === '' ? null : e.target.value)}
          >
            <option value="">Fim da história</option>
            {allScenes.map((s) => (
              <option key={s.id} value={s.id}>
                {nomeDaCena(s)}
              </option>
            ))}
          </select>
          {renderAbrir(nextSceneId) ?? (
            <button
              type="button"
              className="toolbar-button create-next-button"
              onClick={onCreateNextScene}
            >
              + Criar próxima cena
            </button>
          )}
        </div>
      )}
    </section>
  )
}
