import { useEffect, useRef, useState, type CSSProperties, type JSX } from 'react'
import type { SaveJogo } from '../../../preload'
import type { CharacterDefinition, ImageAsset, Story } from '../types'
import { findCharacter, resolveStageCharacters } from '../characters'
import { caixaDaHistoria } from '../caixaDialogo'
import { SceneStage } from '../components/SceneStage'
import { useDialogo } from '../useDialogo'
import { SaveSlots, idDoSlot } from './SaveSlots'

/** ADR-0032: tamanhos de fonte do jogo, como multiplicador do tamanho base. */
const ESCALAS_FONTE = [1, 1.2, 1.4, 1.65]
const CHAVE_FONTE = 'vn-jogo-tamanho-fonte'

/** Lê a preferência guardada; qualquer valor estranho volta ao padrão. */
function lerNivelFonte(): number {
  const n = Number(window.localStorage?.getItem(CHAVE_FONTE))
  return Number.isInteger(n) && n >= 0 && n < ESCALAS_FONTE.length ? n : 0
}

interface StoryPlayerProps {
  story: Story
  /** Identidade do projeto: separa os saves de histórias diferentes. */
  storyId: string
  /** Ponto de partida vindo de um save (ADR-0025); ausente = do começo. */
  inicio?: { sceneId: string; entryIndex: number } | null
  backgrounds: ImageAsset[]
  /** Elenco do projeto, já agrupado por identidade (ADR-0016). */
  characters: CharacterDefinition[]
  /** Quando presente, exibe um botão para sair do jogo (voltar ao editor
   *  ou ao menu). */
  onExit?: () => void
  /** Rótulo do botão de saída na tela de fim (padrão: voltar ao editor). */
  exitLabel?: string
}

/**
 * Modo de jogo: percorre a história montada no editor, em tela cheia.
 *
 * Somente leitura — este componente não conhece nada da edição: recebe a
 * Story pronta e apenas a executa. Essa separação é o que permite
 * empacotar o jogo exportado sem as telas de edição (R3).
 *
 * Percurso (ADR-0012): dentro de uma cena, cada clique avança uma entrada
 * da sequência `dialogue`, com fundo e elenco fixos — só a expressão de
 * quem fala muda a cada entrada (ADR-0016). Uma entrada de
 * escolha (R4) mostra as opções como botões — escolher navega para a cena
 * de destino, do início da sequência dela. Ao terminar a sequência sem
 * escolha, segue para `nextSceneId`; sem próxima cena, fim da história.
 *
 * Espaço e Enter também avançam (ADR-0030); "← Voltar" refaz o caminho
 * percorrido, inclusive para antes de uma escolha (ADR-0030).
 */
export function StoryPlayer({
  story,
  storyId,
  inicio,
  backgrounds,
  characters,
  onExit,
  exitLabel = 'Voltar ao editor'
}: StoryPlayerProps): JSX.Element {
  // Um save aponta para ids de cena. Se a história mudou e a cena sumiu,
  // a partida recomeça do início em vez de quebrar (ADR-0025).
  const inicioValido =
    inicio && story.scenes.some((s) => s.id === inicio.sceneId) ? inicio : null

  const [currentSceneId, setCurrentSceneId] = useState(
    inicioValido?.sceneId ?? story.startSceneId
  )
  const [entryIndex, setEntryIndex] = useState(inicioValido?.entryIndex ?? 0)
  const [finished, setFinished] = useState(false)
  const [avisoSave, setAvisoSave] = useState('')
  const [escolhendoSlot, setEscolhendoSlot] = useState(false)
  const [saves, setSaves] = useState<SaveJogo[]>([])
  const janelaSave = useDialogo(escolhendoSlot, () => setEscolhendoSlot(false))
  // ADR-0032: tamanho da fonte escolhido pelo jogador, lembrado entre
  // partidas (localStorage, local à máquina — R3).
  const [nivelFonte, setNivelFonte] = useState(lerNivelFonte)

  function mudarFonte(delta: number): void {
    const novo = Math.min(ESCALAS_FONTE.length - 1, Math.max(0, nivelFonte + delta))
    setNivelFonte(novo)
    window.localStorage?.setItem(CHAVE_FONTE, String(novo))
  }
  // ADR-0030: caminho percorrido, um ponto por avanço. "Voltar" desempilha.
  // Guarda posições, não cenas: voltar atravessa cenas e desfaz escolhas.
  const [historico, setHistorico] = useState<{ sceneId: string; entryIndex: number }[]>([])

  const scene =
    story.scenes.find((s) => s.id === currentSceneId) ?? story.scenes[0]
  const background = backgrounds.find((a) => a.id === scene.backgroundId) ?? null
  const stageCharacters = resolveStageCharacters(scene, entryIndex, characters)
  const entry = scene.dialogue[entryIndex] ?? null
  const speaker = entry?.type === 'line' ? findCharacter(characters, entry.speakerId) : null

  /** Marca o ponto atual no caminho antes de sair dele. */
  function registrarPasso(): void {
    setHistorico((h) => [...h, { sceneId: scene.id, entryIndex }])
  }

  function goToScene(targetSceneId: string | null | undefined): void {
    registrarPasso()
    // Destino vazio ou removido do grafo conta como fim da história.
    if (!targetSceneId || !story.scenes.some((s) => s.id === targetSceneId)) {
      setFinished(true)
      return
    }
    setCurrentSceneId(targetSceneId)
    setEntryIndex(0)
  }

  function restart(): void {
    setCurrentSceneId(story.startSceneId)
    setEntryIndex(0)
    setFinished(false)
    setHistorico([])
  }

  /** ADR-0030: volta ao ponto anterior do caminho (também a partir do Fim). */
  function voltar(): void {
    const anterior = historico[historico.length - 1]
    if (!anterior) return
    setHistorico(historico.slice(0, -1))
    setCurrentSceneId(anterior.sceneId)
    setEntryIndex(anterior.entryIndex)
    setFinished(false)
  }

  // Clique em qualquer lugar do palco: avança uma entrada da sequência.
  function handleStageClick(): void {
    if (finished) return
    // Numa escolha, o avanço acontece apenas pelos botões (R4).
    if (entry?.type === 'choice') return
    if (entryIndex + 1 < scene.dialogue.length) {
      registrarPasso()
      setEntryIndex(entryIndex + 1)
    } else {
      // Fim da sequência sem escolha: continuação linear ou fim (ADR-0012).
      goToScene(scene.nextSceneId)
    }
  }

  // ADR-0030: Espaço e Enter avançam como o clique. Com a tela de save
  // aberta, o teclado é dela. Um botão do jogo focado PELO TECLADO (Tab)
  // continua respondendo a Enter/Espaço — é assim que se escolhe uma opção
  // sem mouse. Já o foco deixado por um clique (ex.: em "← Voltar") não
  // pode capturar a tecla, senão Espaço voltaria em vez de avançar.
  // (`:focus-visible` não serve: o Chromium o liga em qualquer tecla.)
  const focoPorTeclado = useRef(false)
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent): void {
      if (e.key === 'Tab') focoPorTeclado.current = true
      if (e.key !== ' ' && e.key !== 'Enter') return
      if (escolhendoSlot) return
      const foco = document.activeElement
      if (
        focoPorTeclado.current &&
        foco instanceof HTMLButtonElement &&
        foco.closest('.player-root')
      )
        return
      e.preventDefault()
      if (e.repeat || finished || entry?.type === 'choice') return
      handleStageClick()
    }
    function aoClicar(): void {
      focoPorTeclado.current = false
    }
    window.addEventListener('mousedown', aoClicar, true)
    window.addEventListener('keydown', aoTeclar)
    return () => {
      window.removeEventListener('keydown', aoTeclar)
      window.removeEventListener('mousedown', aoClicar, true)
    }
  })

  /** Abre a tela dos cinco lotes, já com o que existe em cada um. */
  async function abrirTelaDeSave(): Promise<void> {
    const r = await window.api?.saves.listar(storyId)
    setSaves(r?.ok ? (r.saves ?? []) : [])
    setEscolhendoSlot(true)
  }

  /** ADR-0025/0028: grava o ponto atual no lote escolhido. Local (R3). */
  async function salvarNoSlot(slot: number): Promise<void> {
    const texto = entry?.text ?? ''
    const save: SaveJogo = {
      id: idDoSlot(slot),
      slot,
      sceneId: scene.id,
      entryIndex,
      cena: scene.title,
      trecho: texto.length > 70 ? `${texto.slice(0, 70)}…` : texto,
      salvoEm: new Date().toISOString()
    }
    const r = await window.api?.saves.gravar(storyId, save)
    setEscolhendoSlot(false)
    setAvisoSave(r?.ok ? `Partida salva no lote ${slot}.` : 'Não foi possível salvar.')
    setTimeout(() => setAvisoSave(''), 2400)
  }

  const showChoiceButtons = !finished && entry?.type === 'choice'

  // ADR-0035: o que o leitor de tela ouve além da fala. A descrição entra
  // só no começo da cena, para não se repetir a cada avanço.
  const descricao = scene.description?.trim() ?? ''
  const anuncioDepois = finished
    ? 'Fim da história.'
    : entry?.type === 'choice'
      ? `Escolha entre ${entry.options.length} ${entry.options.length === 1 ? 'opção' : 'opções'}: ${entry.options.map((o) => o.text).join('; ')}.`
      : ''

  return (
    <div
      className="player-root"
      style={{ '--escala-fonte': ESCALAS_FONTE[nivelFonte] } as CSSProperties}
      onClick={handleStageClick}
    >
      <SceneStage
        caixa={caixaDaHistoria(story.dialogueBox)}
        background={background}
        characters={stageCharacters}
        speakerName={finished ? '' : (speaker?.name ?? '')}
        dialogueText={finished ? '' : (entry?.text ?? '')}
        advanceHint={!finished && entry?.type !== 'choice'}
        // Sem descrição, só o nome de um fundo embutido serve de texto: o
        // de um importado é nome de arquivo.
        backgroundAlt={descricao || (background?.imported ? '' : (background?.label ?? ''))}
        anunciar
        anuncioAntes={!finished && entryIndex === 0 ? descricao : ''}
        anuncioDepois={anuncioDepois}
      >
        {/* Véu durante a decisão: separa os botões claros da arte da cena. */}
        {showChoiceButtons && <div className="player-choice-veil" />}

        {showChoiceButtons && entry.type === 'choice' && (
          <div className="player-choices" role="group" aria-label="Opções">
            {entry.options.map((option) => (
              <button
                key={option.id}
                type="button"
                className="player-choice-button"
                onClick={(e) => {
                  e.stopPropagation()
                  goToScene(option.targetSceneId)
                }}
              >
                {option.text}
              </button>
            ))}
          </div>
        )}

        {finished && (
          <div className="player-end">
            <p className="player-end-title">Fim</p>
            <div className="player-end-actions">
              {historico.length > 0 && (
                <button
                  type="button"
                  className="player-choice-button"
                  onClick={(e) => {
                    e.stopPropagation()
                    voltar()
                  }}
                >
                  ← Voltar
                </button>
              )}
              <button
                type="button"
                className="player-choice-button"
                onClick={(e) => {
                  e.stopPropagation()
                  restart()
                }}
              >
                Recomeçar
              </button>
              {onExit && (
                <button
                  type="button"
                  className="player-choice-button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onExit()
                  }}
                >
                  {exitLabel}
                </button>
              )}
            </div>
          </div>
        )}
      </SceneStage>

      {escolhendoSlot && (
        <div
          className="save-overlay"
          onClick={(e) => {
            e.stopPropagation()
            setEscolhendoSlot(false)
          }}
        >
          <div
            ref={janelaSave}
            className="save-painel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-salvar"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="titulo-salvar" className="save-painel-titulo">Salvar partida</h2>
            <p className="save-painel-hint">
              Escolha um dos cinco lotes. Você volta a esta partida pelo
              &quot;Continuar&quot; do menu.
            </p>
            <SaveSlots
              saves={saves}
              modo="salvar"
              onEscolher={salvarNoSlot}
              onFechar={() => setEscolhendoSlot(false)}
            />
          </div>
        </div>
      )}

      {!finished && (
        <div className="player-barra">
          <span role="status">
            {avisoSave && <span className="player-aviso">{avisoSave}</span>}
          </span>
          {/* ADR-0032: ajuste do tamanho do texto, para quem joga. */}
          <div className="player-fonte" role="group" aria-label="Tamanho do texto">
            <button
              type="button"
              className="player-exit player-fonte-botao"
              title="Diminuir o texto"
              aria-label="Diminuir o texto"
              disabled={nivelFonte === 0}
              onClick={(e) => {
                e.stopPropagation()
                mudarFonte(-1)
              }}
            >
              A−
            </button>
            <button
              type="button"
              className="player-exit player-fonte-botao player-fonte-botao--maior"
              title="Aumentar o texto"
              aria-label="Aumentar o texto"
              disabled={nivelFonte === ESCALAS_FONTE.length - 1}
              onClick={(e) => {
                e.stopPropagation()
                mudarFonte(1)
              }}
            >
              A+
            </button>
          </div>
          <button
            type="button"
            className="player-exit"
            title="Volta à fala anterior"
            disabled={historico.length === 0}
            onClick={(e) => {
              e.stopPropagation()
              voltar()
            }}
          >
            ← Voltar
          </button>
          <button
            type="button"
            className="player-exit"
            title="Guarda este ponto da história para continuar depois"
            onClick={(e) => {
              e.stopPropagation()
              abrirTelaDeSave()
            }}
          >
            Salvar partida
          </button>
          {onExit && (
            <button
              type="button"
              className="player-exit"
              onClick={(e) => {
                e.stopPropagation()
                onExit()
              }}
            >
              ✕ Sair do jogo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
