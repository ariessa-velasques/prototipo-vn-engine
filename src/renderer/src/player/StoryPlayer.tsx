import { useEffect, useRef, useState, type CSSProperties, type JSX } from 'react'
import type { SaveJogo } from '../../../preload'
import type { CharacterDefinition, ImageAsset, SoundAsset, Story } from '../types'
import { findCharacter, resolveStageCharacters } from '../characters'
import { caixaDaHistoria } from '../caixaDialogo'
import { SceneStage } from '../components/SceneStage'
import { andarNaLista } from '../foco'
import { useDialogo } from '../useDialogo'
import { SOM_AVANCAR, SOM_ESCOLHER } from '../soundCatalog'
import { musicaAoChegar, musicaDaCena } from '../trilha'
import { Opcoes } from './Opcoes'
import { SaveSlots, idDoSlot } from './SaveSlots'
import { ESCALAS_FONTE, lerPreferencias } from './preferencias'
import { pararEfeito, tocarEfeito, tocarMusica } from './som'
import { useTextoAosPoucos } from './useTextoAosPoucos'

/** Um ponto da partida: onde está e que música tocava ali. */
export interface PontoDaHistoria {
  sceneId: string
  entryIndex: number
  /** Ausente nos saves anteriores à trilha sonora. */
  musica?: string | null
}

/** Um pouco mais que a animação de saída (`sair`, no main.css). */
const ESPERA_SAIDA_MS = 560

interface StoryPlayerProps {
  story: Story
  /** Identidade do projeto: separa os saves de histórias diferentes. */
  storyId: string
  /** Ponto de partida vindo de um save (ADR-0025); ausente = do começo. */
  inicio?: PontoDaHistoria | null
  backgrounds: ImageAsset[]
  /** Elenco do projeto, já agrupado por identidade (ADR-0016). */
  characters: CharacterDefinition[]
  sons: SoundAsset[]
  /** Quando presente, exibe um botão para sair do jogo (voltar ao editor
   *  ou ao menu). */
  onExit?: () => void
  /** Rótulo do botão de saída na tela de fim (padrão: voltar ao editor). */
  exitLabel?: string
  /** Esc sai (teste no editor). Senão, abre as opções: sair perderia a partida. */
  escSai?: boolean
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
  sons,
  onExit,
  exitLabel = 'Voltar ao editor',
  escSai = false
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
  const [opcoesAbertas, setOpcoesAbertas] = useState(false)
  const janelaOpcoes = useDialogo(opcoesAbertas, () => setOpcoesAbertas(false))
  const [preferencias, setPreferencias] = useState(lerPreferencias)
  // ADR-0030: caminho percorrido, um ponto por avanço. "Voltar" desempilha.
  // Guarda posições, não cenas: voltar atravessa cenas e desfaz escolhas.
  const [historico, setHistorico] = useState<PontoDaHistoria[]>([])

  const scene =
    story.scenes.find((s) => s.id === currentSceneId) ?? story.scenes[0]
  const background = backgrounds.find((a) => a.id === scene.backgroundId) ?? null
  const stageCharacters = resolveStageCharacters(scene, entryIndex, characters)
  const entry = scene.dialogue[entryIndex] ?? null
  const speaker = entry?.type === 'line' ? findCharacter(characters, entry.speakerId) : null

  // ADR-0046: a música atravessa as cenas até uma delas pedir outra.
  const cenaInicial = story.scenes.find((s) => s.id === story.startSceneId)
  const [musica, setMusica] = useState<string | null>(() =>
    inicioValido?.musica !== undefined
      ? inicioValido.musica
      : musicaAoChegar(story, scene.id)
  )
  useEffect(() => {
    tocarMusica(sons.find((s) => s.id === musica))
  }, [musica, sons])

  const efeito = !finished && entry?.type === 'line' ? entry.soundId : undefined
  useEffect(() => {
    const som = sons.find((s) => s.id === efeito)
    if (som) tocarEfeito(som)
  }, [efeito, scene.id, entryIndex, sons])

  // Ao sair do jogo, silêncio.
  useEffect(
    () => () => {
      tocarMusica(null)
      pararEfeito()
    },
    []
  )

  /**
   * ADR-0049: antes de mudar de lugar, quem não está na próxima cena sai de
   * vista ainda no fundo atual.
   */
  const [saida, setSaida] = useState<{ destino: string; ficam: Set<string> } | null>(null)
  const esperaSaida = useRef(0)
  useEffect(() => () => window.clearTimeout(esperaSaida.current), [])

  // ADR-0047: a fala aparece aos poucos, se o jogador quiser.
  const fala = finished || saida ? '' : (entry?.text ?? '')
  const texto = useTextoAosPoucos(
    fala.length,
    `${scene.id}:${entryIndex}:${historico.length}`,
    preferencias.textoAosPoucos
  )

  /** Marca o ponto atual no caminho antes de sair dele. */
  function registrarPasso(): void {
    setHistorico((h) => [...h, { sceneId: scene.id, entryIndex, musica }])
  }

  function irPara(destino: string | null | undefined): void {
    const proxima = story.scenes.find((s) => s.id === destino)
    const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (proxima && proxima.backgroundId !== scene.backgroundId && !calmo) {
      const ficam = new Set(
        resolveStageCharacters(proxima, 0, characters).map((c) => c.characterId)
      )
      if (stageCharacters.some((c) => !ficam.has(c.characterId))) {
        setSaida({ destino: proxima.id, ficam })
        esperaSaida.current = window.setTimeout(() => goToScene(proxima.id), ESPERA_SAIDA_MS)
        return
      }
    }
    goToScene(destino)
  }

  function goToScene(targetSceneId: string | null | undefined): void {
    window.clearTimeout(esperaSaida.current)
    setSaida(null)
    registrarPasso()
    // Destino vazio ou removido do grafo conta como fim da história.
    if (!targetSceneId || !story.scenes.some((s) => s.id === targetSceneId)) {
      setFinished(true)
      return
    }
    setCurrentSceneId(targetSceneId)
    setEntryIndex(0)
    setMusica(
      musicaDaCena(
        story.scenes.find((s) => s.id === targetSceneId),
        musica
      )
    )
  }

  function restart(): void {
    setCurrentSceneId(story.startSceneId)
    setEntryIndex(0)
    setFinished(false)
    setHistorico([])
    setMusica(musicaDaCena(cenaInicial, null))
  }

  /** ADR-0030: volta ao ponto anterior do caminho (também a partir do Fim). */
  function voltar(): void {
    const anterior = historico[historico.length - 1]
    if (!anterior) return
    window.clearTimeout(esperaSaida.current)
    setSaida(null)
    setHistorico(historico.slice(0, -1))
    setCurrentSceneId(anterior.sceneId)
    setEntryIndex(anterior.entryIndex)
    setMusica(anterior.musica ?? null)
    setFinished(false)
  }

  // Clique em qualquer lugar do palco: avança uma entrada da sequência.
  function handleStageClick(): void {
    if (finished) return
    if (saida) {
      goToScene(saida.destino)
      return
    }
    // O primeiro clique mostra a fala inteira; o seguinte avança.
    if (!texto.completo) {
      texto.completar()
      return
    }
    // Numa escolha, o avanço acontece apenas pelos botões (R4).
    if (entry?.type === 'choice') return
    tocarEfeito(SOM_AVANCAR, true)
    if (entryIndex + 1 < scene.dialogue.length) {
      registrarPasso()
      setEntryIndex(entryIndex + 1)
    } else {
      // Fim da sequência sem escolha: continuação linear ou fim (ADR-0012).
      irPara(scene.nextSceneId)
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
      if (escolhendoSlot || opcoesAbertas) return
      // ADR-0051: nenhuma letra sozinha, que atrapalha quem usa a voz.
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (!finished && !e.repeat) abrirTelaDeSave()
        return
      }
      if (ctrl || e.altKey) return
      if (e.key === 'F1' || e.key === 'Escape') {
        e.preventDefault()
        if (e.key === 'Escape' && escSai) onExit?.()
        else setOpcoesAbertas(true)
        return
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        if (!e.repeat) voltar()
        return
      }
      if (andarNaLista(e, document.querySelector('.player-choices, .player-end-actions'))) {
        focoPorTeclado.current = true
        return
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (!e.repeat && !finished) handleStageClick()
        return
      }
      if (e.key !== ' ' && e.key !== 'Enter') return
      const foco = document.activeElement
      if (
        focoPorTeclado.current &&
        foco instanceof HTMLButtonElement &&
        foco.closest('.player-root')
      )
        return
      e.preventDefault()
      if (e.repeat || finished) return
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
      musica,
      cena: scene.title,
      trecho: texto.length > 70 ? `${texto.slice(0, 70)}…` : texto,
      salvoEm: new Date().toISOString()
    }
    const r = await window.api?.saves.gravar(storyId, save)
    setEscolhendoSlot(false)
    setAvisoSave(r?.ok ? `Partida salva no lote ${slot}.` : 'Não foi possível salvar.')
    setTimeout(() => setAvisoSave(''), 2400)
  }

  const showChoiceButtons = !finished && !saida && entry?.type === 'choice'

  // ADR-0035: o que o leitor de tela ouve além da fala. A descrição entra
  // só no começo da cena, para não se repetir a cada avanço.
  const descricao = scene.description?.trim() ?? ''
  const anuncioDepois = finished
    ? 'Fim da história.'
    : showChoiceButtons
      ? `Escolha entre ${entry.options.length} ${entry.options.length === 1 ? 'opção' : 'opções'}: ${entry.options.map((o) => o.text).join('; ')}.`
      : ''

  return (
    <main
      className="player-root"
      style={{ '--escala-fonte': ESCALAS_FONTE[preferencias.nivelFonte] } as CSSProperties}
      onClick={handleStageClick}
    >
      <SceneStage
        caixa={caixaDaHistoria(story.dialogueBox)}
        background={background}
        characters={
          saida ? stageCharacters.filter((c) => saida.ficam.has(c.characterId)) : stageCharacters
        }
        speakerName={finished || saida ? '' : (speaker?.name ?? '')}
        dialogueText={fala}
        visiveis={texto.visiveis}
        advanceHint={!finished && !saida && entry?.type !== 'choice' && texto.completo}
        // Sem descrição, só o nome de um fundo embutido serve de texto: o
        // de um importado é nome de arquivo.
        backgroundAlt={descricao || (background?.imported ? '' : (background?.label ?? ''))}
        clarear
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
                  tocarEfeito(SOM_ESCOLHER, true)
                  irPara(option.targetSceneId)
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

      {opcoesAbertas && (
        <div
          className="save-overlay"
          onClick={(e) => {
            e.stopPropagation()
            setOpcoesAbertas(false)
          }}
        >
          <div
            ref={janelaOpcoes}
            className="save-painel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-opcoes"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="titulo-opcoes" className="save-painel-titulo">
              Opções
            </h2>
            <Opcoes onMudar={setPreferencias} />
            <button
              type="button"
              className="player-choice-button"
              onClick={() => setOpcoesAbertas(false)}
            >
              Voltar ao jogo
            </button>
          </div>
        </div>
      )}

      {!finished && (
        <div className="player-barra">
          <span role="status">
            {avisoSave && <span className="player-aviso">{avisoSave}</span>}
          </span>
          <button
            type="button"
            className="player-exit"
            title="Volta à fala anterior (←)"
            aria-keyshortcuts="ArrowLeft"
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
            title="Guarda este ponto da história para continuar depois (Ctrl+S)"
            aria-keyshortcuts="Control+S"
            onClick={(e) => {
              e.stopPropagation()
              abrirTelaDeSave()
            }}
          >
            Salvar
          </button>
          <button
            type="button"
            className="player-exit"
            title="Tamanho do texto, música, efeitos e teclas (F1)"
            aria-keyshortcuts="F1"
            onClick={(e) => {
              e.stopPropagation()
              setOpcoesAbertas(true)
            }}
          >
            Opções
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
              Sair
            </button>
          )}
        </div>
      )}
    </main>
  )
}
