import { useEffect, useMemo, useRef, useState, type JSX } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MarkerType,
  Position,
  type Connection,
  type AriaLabelConfig,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type ReactFlowInstance
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { DialogueEntry, DirecaoGrafo, Scene, Story } from '../types'
import { createOption, duplicateScene, lineToChoice, createLine } from '../types'
import { ALTURA_NO, LARGURA_NO, direcaoAtual, organizarGrafo, posicaoLivre } from '../organizarGrafo'
import { OptionEdge } from './OptionEdge'

const NEXT_EDGE_PREFIX = 'next--'
const TIPOS_DE_ARESTA = { opcao: OptionEdge }

const DIRECOES: { valor: DirecaoGrafo; seta: string; nome: string; dica: string }[] = [
  { valor: 'vertical', seta: '↓', nome: 'Vertical', dica: 'Organiza as cenas de cima para baixo' },
  {
    valor: 'horizontal',
    seta: '→',
    nome: 'Horizontal',
    dica: 'Organiza as cenas da esquerda para a direita'
  }
]

/** Quanto dura o deslizar das cenas ao organizar. */
const DURACAO_MS = 420

interface BranchEditorProps {
  story: Story
  onStoryChange: (story: Story) => void
  /** Cria uma cena nova na história e a devolve (botão "+ Nova cena"). */
  onAddScene: (origem?: Scene) => Scene
  /** Chamado quando o escritor pede para editar uma cena (duplo clique no nó). */
  onEditScene: (sceneId: string) => void
}

/**
 * R4: editor visual de ramificações — o grafo da história.
 *
 * Cada cena é um nó. As arestas são derivadas do modelo de diálogo
 * (ADR-0012, mantendo o princípio do ADR-0008 de grafo como projeção
 * pura do mesmo dado):
 *  - cena com `nextSceneId` → aresta simples (continuação automática);
 *  - cena terminando em entrada de escolha → uma aresta por opção,
 *    rotulada com o texto da opção.
 *
 * Conectar dois nós arrastando: se a cena de origem termina em escolha,
 * cria uma nova opção; caso contrário, define/troca o nextSceneId.
 * Tudo é feito graficamente — o escritor nunca representa o fluxo em
 * texto ou código.
 */
/** Textos que o React Flow lê para leitores de tela (vêm em inglês). */
const ROTULOS_GRAFO: Partial<AriaLabelConfig> = {
  'node.a11yDescription.default':
    'Enter ou espaço seleciona a cena. Com ela selecionada, as setas a movem e os botões acima do grafo agem sobre ela.',
  'node.a11yDescription.keyboardDisabled': 'Enter ou espaço seleciona a cena.',
  'node.a11yDescription.ariaLiveMessage': ({ direction, x, y }) =>
    `Cena movida para ${{ up: 'cima', down: 'baixo', left: 'a esquerda', right: 'a direita' }[direction] ?? direction}. Nova posição: ${x}, ${y}.`,
  'edge.a11yDescription.default':
    'Enter ou espaço seleciona a conexão. O botão "Remover conexão" a apaga.',
  'controls.ariaLabel': 'Controles do grafo',
  'controls.zoomIn.ariaLabel': 'Aproximar',
  'controls.zoomOut.ariaLabel': 'Afastar',
  'controls.fitView.ariaLabel': 'Mostrar a história inteira',
  'handle.ariaLabel': 'Conector'
}

/** Quantas ações do grafo o "Desfazer" guarda (ADR-0031). */
const LIMITE_DESFAZER = 50

export function BranchEditor({
  story,
  onStoryChange,
  onAddScene,
  onEditScene
}: BranchEditorProps): JSX.Element {
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  // ADR-0035: conectar sem arrastar — destino escolhido numa lista.
  const [destinoId, setDestinoId] = useState('')
  // ADR-0029: excluir cena pede confirmação. Guarda o id da cena em
  // confirmação; trocar a seleção cancela sozinho (o id deixa de bater).
  const [confirmarExclusao, setConfirmarExclusao] = useState<string | null>(null)
  // ADR-0031: desfazer no grafo. Cada ação guarda a Story de antes dela;
  // como a Story é imutável (ADR-0002), a versão anterior é só uma
  // referência — não há cópia. A pilha vive enquanto a aba está aberta.
  const [anteriores, setAnteriores] = useState<Story[]>([])

  const cenaSelecionada = story.scenes.find((s) => s.id === selectedSceneId)
  const terminaEmEscolha = cenaSelecionada?.dialogue.at(-1)?.type === 'choice'
  const direcao = direcaoAtual(story.scenes, story.graphDirection)
  const grafo = useRef<ReactFlowInstance | null>(null)
  // Enquanto as cenas deslizam para o lugar novo, valem estas posições.
  const [deslizando, setDeslizando] = useState<Map<string, { x: number; y: number }> | null>(null)
  const quadro = useRef(0)
  useEffect(() => () => cancelAnimationFrame(quadro.current), [])

  /** ADR-0045: arruma as cenas num sentido; "Desfazer" volta atrás. */
  function organizar(nova: DirecaoGrafo): void {
    registrar()
    const destino = organizarGrafo(story.scenes, story.startSceneId, nova)
    onStoryChange({
      ...story,
      graphDirection: nova,
      scenes: story.scenes.map((s) => ({ ...s, graphPosition: destino.get(s.id)! }))
    })
    const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const pontos = [...destino.values()]
    const xs = pontos.map((p) => p.x)
    const ys = pontos.map((p) => p.y)
    const area = {
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs) + LARGURA_NO,
      height: Math.max(...ys) - Math.min(...ys) + ALTURA_NO
    }
    grafo.current?.fitBounds(area, { padding: 0.08, duration: calmo ? 0 : DURACAO_MS })
    cancelAnimationFrame(quadro.current)
    if (calmo) return
    const origem = new Map(story.scenes.map((s) => [s.id, s.graphPosition]))
    // O começo é o horário do primeiro quadro, que o navegador informa.
    let comeco: number | null = null
    const passo = (agora: number): void => {
      comeco ??= agora
      const t = Math.min(1, (agora - comeco) / DURACAO_MS)
      if (t === 1) return setDeslizando(null)
      const suave = 1 - (1 - t) ** 3
      setDeslizando(
        new Map(
          [...destino].map(([id, fim]) => {
            const ini = origem.get(id)!
            return [id, { x: ini.x + (fim.x - ini.x) * suave, y: ini.y + (fim.y - ini.y) * suave }]
          })
        )
      )
      quadro.current = requestAnimationFrame(passo)
    }
    // Até o primeiro quadro, as cenas ficam onde estavam.
    setDeslizando(origem)
    quadro.current = requestAnimationFrame(passo)
  }

  /** Guarda a versão atual antes de uma ação que muda o grafo. */
  function registrar(): void {
    setAnteriores((pilha) => [...pilha.slice(-(LIMITE_DESFAZER - 1)), story])
  }

  function desfazer(): void {
    const anterior = anteriores[anteriores.length - 1]
    if (!anterior) return
    setAnteriores(anteriores.slice(0, -1))
    onStoryChange(anterior)
    setSelectedSceneId(null)
    setSelectedEdgeId(null)
    setConfirmarExclusao(null)
  }

  // Ctrl+Z (Cmd+Z no macOS), fora de campos de texto.
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent): void {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return
      const alvo = e.target as HTMLElement | null
      if (alvo?.closest('input, textarea, select, [contenteditable="true"]')) return
      e.preventDefault()
      desfazer()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  })

  // R4: cada Scene vira um nó do grafo, na posição escolhida pelo escritor.
  const nodes: Node[] = useMemo(
    () =>
      story.scenes.map((scene) => ({
        id: scene.id,
        position: deslizando?.get(scene.id) ?? scene.graphPosition,
        sourcePosition: direcao === 'vertical' ? Position.Bottom : Position.Right,
        targetPosition: direcao === 'vertical' ? Position.Top : Position.Left,
        selected: scene.id === selectedSceneId,
        ariaLabel: `Cena ${scene.title}${scene.id === story.startSceneId ? ', início da história' : ''}`,
        data: {
          label:
            scene.id === story.startSceneId ? `▶ ${scene.title} (início)` : scene.title
        },
        className: [
          'story-node',
          scene.id === story.startSceneId ? 'story-node--start' : '',
          scene.id === selectedSceneId ? 'story-node--selected' : ''
        ].join(' ')
      })),
    [story, selectedSceneId, deslizando, direcao]
  )

  // R4: arestas derivadas do diálogo — opções de escolha (rotuladas) e
  // continuação linear via nextSceneId (tracejada, sem rótulo).
  const edges: Edge[] = useMemo(() => {
    const result: Edge[] = []
    const titulo = new Map(story.scenes.map((s) => [s.id, s.title]))
    for (const scene of story.scenes) {
      for (const entry of scene.dialogue) {
        if (entry.type !== 'choice') continue
        for (const option of entry.options) {
          if (option.targetSceneId === '') continue
          result.push({
            id: option.id,
            source: scene.id,
            target: option.targetSceneId,
            type: 'opcao',
            label: option.text,
            selected: option.id === selectedEdgeId,
            ariaLabel: `Opção "${option.text}": de ${scene.title} para ${titulo.get(option.targetSceneId) ?? 'cena removida'}`,
            markerEnd: { type: MarkerType.ArrowClosed, color: '#3a464e' },
            className: option.id === selectedEdgeId ? 'story-edge--selected' : ''
          })
        }
      }
      if (scene.nextSceneId) {
        const id = `${NEXT_EDGE_PREFIX}${scene.id}`
        result.push({
          id,
          source: scene.id,
          target: scene.nextSceneId,
          markerEnd: { type: MarkerType.ArrowClosed, color: '#8c837c' },
          style: { strokeDasharray: '6 4' },
          selected: id === selectedEdgeId,
          ariaLabel: `Continuação automática: de ${scene.title} para ${titulo.get(scene.nextSceneId) ?? 'cena removida'}`,
          className: `story-edge--auto ${id === selectedEdgeId ? 'story-edge--selected' : ''}`
        })
      }
    }
    return result
  }, [story, selectedEdgeId])

  // ADR-0035: Enter/Espaço num nó ou aresta em foco (e Esc para soltar)
  // chegam como mudança de seleção; o clique passa também por aqui, com o
  // mesmo efeito.
  function selecionarPeloTeclado(
    change: { id: string; selected: boolean },
    tipo: 'cena' | 'conexao'
  ): void {
    const definir = tipo === 'cena' ? setSelectedSceneId : setSelectedEdgeId
    const limparOutro = tipo === 'cena' ? setSelectedEdgeId : setSelectedSceneId
    if (change.selected) {
      definir(change.id)
      limparOutro(null)
    } else {
      definir((atual) => (atual === change.id ? null : atual))
    }
  }

  function handleEdgesChange(changes: EdgeChange[]): void {
    for (const change of changes) {
      if (change.type === 'select') selecionarPeloTeclado(change, 'conexao')
    }
  }

  // Mover pelas setas também entra no "Desfazer", uma vez por toque.
  function handleTeclaNoGrafo(e: React.KeyboardEvent): void {
    const no = (e.target as HTMLElement).closest('.react-flow__node')
    if (no && selectedSceneId && e.key.startsWith('Arrow') && !e.repeat) registrar()
  }

  // Aplica de volta à Story apenas as mudanças de posição (arrastar nó);
  // o restante do grafo é sempre derivado.
  function handleNodesChange(changes: NodeChange[]): void {
    const moved = new Map<string, { x: number; y: number }>()
    for (const change of changes) {
      if (change.type === 'select') selecionarPeloTeclado(change, 'cena')
      if (change.type === 'position' && change.position) {
        moved.set(change.id, change.position)
      }
    }
    if (moved.size === 0) return
    onStoryChange({
      ...story,
      scenes: story.scenes.map((s) =>
        moved.has(s.id) ? { ...s, graphPosition: moved.get(s.id)! } : s
      )
    })
  }

  // R4: conectar dois nós. Origem terminando em escolha → nova opção
  // apontando para o destino; caso contrário → define (ou troca) o
  // nextSceneId — a manipulação direta substitui a aresta anterior.
  function handleConnect(connection: Pick<Connection, 'source' | 'target'>): void {
    if (!connection.source || !connection.target) return
    registrar()
    onStoryChange({
      ...story,
      scenes: story.scenes.map((s) => {
        if (s.id !== connection.source) return s
        const last = s.dialogue[s.dialogue.length - 1]
        if (last?.type === 'choice') {
          const option = createOption(connection.target)
          const dialogue = s.dialogue.map((e) =>
            e.id === last.id && e.type === 'choice'
              ? { ...e, options: [...e.options, option] }
              : e
          )
          return { ...s, dialogue }
        }
        return { ...s, nextSceneId: connection.target }
      })
    })
  }

  // Conectar pela lista: o mesmo caminho do arraste.
  function conectarPelaLista(): void {
    if (!selectedSceneId || !destinoId) return
    handleConnect({ source: selectedSceneId, target: destinoId })
    setDestinoId('')
  }

  function addScene(): void {
    registrar()
    const scene = onAddScene(cenaSelecionada)
    setSelectedSceneId(scene.id)
    setSelectedEdgeId(null)
  }

  function duplicarCena(): void {
    if (!cenaSelecionada) return
    registrar()
    const copia = duplicateScene(
      cenaSelecionada,
      posicaoLivre(story.scenes, cenaSelecionada, direcao, true)
    )
    onStoryChange({ ...story, scenes: [...story.scenes, copia] })
    setSelectedSceneId(copia.id)
  }

  // Transforma o fecho da cena selecionada em escolha (atalho do grafo).
  function endSelectedSceneWithChoice(): void {
    if (!selectedSceneId) return
    const cena = story.scenes.find((s) => s.id === selectedSceneId)
    if (cena?.dialogue[cena.dialogue.length - 1]?.type === 'choice') return
    registrar()
    onStoryChange({
      ...story,
      scenes: story.scenes.map((s) => {
        if (s.id !== selectedSceneId) return s
        const last = s.dialogue[s.dialogue.length - 1]
        if (last?.type === 'choice') return s
        const base = last?.type === 'line' ? last : createLine()
        const dialogue: DialogueEntry[] =
          last?.type === 'line'
            ? [...s.dialogue.slice(0, -1), lineToChoice(base)]
            : [...s.dialogue, lineToChoice(base)]
        return { ...s, dialogue, nextSceneId: null }
      })
    })
  }

  function removeSelectedScene(): void {
    if (!selectedSceneId || selectedSceneId === story.startSceneId) return
    registrar()
    onStoryChange({
      ...story,
      scenes: story.scenes
        .filter((s) => s.id !== selectedSceneId)
        .map((s) => ({
          ...s,
          nextSceneId: s.nextSceneId === selectedSceneId ? null : s.nextSceneId,
          dialogue: s.dialogue.map((e) =>
            e.type === 'choice'
              ? {
                  ...e,
                  options: e.options.map((o) =>
                    o.targetSceneId === selectedSceneId ? { ...o, targetSceneId: '' } : o
                  )
                }
              : e
          )
        }))
    })
    setSelectedSceneId(null)
  }

  // Remove a conexão selecionada: opção de escolha ou continuação linear.
  function removeSelectedEdge(): void {
    if (!selectedEdgeId) return
    registrar()
    if (selectedEdgeId.startsWith(NEXT_EDGE_PREFIX)) {
      const sceneId = selectedEdgeId.slice(NEXT_EDGE_PREFIX.length)
      onStoryChange({
        ...story,
        scenes: story.scenes.map((s) => (s.id === sceneId ? { ...s, nextSceneId: null } : s))
      })
    } else {
      onStoryChange({
        ...story,
        scenes: story.scenes.map((s) => ({
          ...s,
          dialogue: s.dialogue.map((e) =>
            e.type === 'choice'
              ? { ...e, options: e.options.filter((o) => o.id !== selectedEdgeId) }
              : e
          )
        }))
      })
    }
    setSelectedEdgeId(null)
  }

  const canRemoveScene =
    selectedSceneId !== null && selectedSceneId !== story.startSceneId
  const confirmandoExclusao = canRemoveScene && confirmarExclusao === selectedSceneId
  // Quantas continuações e opções de escolha apontam para a cena selecionada.
  const ligacoesParaCena = story.scenes.reduce(
    (total, s) =>
      total +
      (s.nextSceneId === selectedSceneId ? 1 : 0) +
      s.dialogue.reduce(
        (n, e) =>
          n +
          (e.type === 'choice'
            ? e.options.filter((o) => o.targetSceneId === selectedSceneId).length
            : 0),
        0
      ),
    0
  )

  return (
    <div className="branch-editor">
      <div className="branch-toolbar">
        <button type="button" className="toolbar-button" onClick={addScene}>
          + Nova cena
        </button>
        <button
          type="button"
          className="toolbar-button"
          disabled={anteriores.length === 0}
          title="Desfaz a última mudança no grafo (Ctrl+Z)"
          onClick={desfazer}
        >
          ↶ Desfazer
        </button>
        <div className="segmentos" role="group" aria-label="Organizar as cenas">
          {DIRECOES.map((d) => (
            <button
              key={d.valor}
              type="button"
              aria-pressed={direcao === d.valor}
              title={d.dica}
              onClick={() => organizar(d.valor)}
            >
              <span aria-hidden="true">{d.seta}</span> {d.nome}
            </button>
          ))}
        </div>

        {/* Só o que serve para o que está selecionado (ADR-0044). */}
        <div className="branch-contexto">
          {confirmandoExclusao ? (
            <>
              <span className="branch-confirmar" role="alert">
                Excluir &quot;{cenaSelecionada?.title}&quot;?
                {ligacoesParaCena > 0 &&
                  ` ${ligacoesParaCena} ${ligacoesParaCena === 1 ? 'ligação chega' : 'ligações chegam'} nela e ${ligacoesParaCena === 1 ? 'ficará' : 'ficarão'} sem destino.`}
              </span>
              <button
                type="button"
                className="toolbar-button toolbar-button--danger"
                onClick={removeSelectedScene}
              >
                Excluir mesmo
              </button>
              <button
                type="button"
                className="toolbar-button"
                onClick={() => setConfirmarExclusao(null)}
              >
                Cancelar
              </button>
            </>
          ) : cenaSelecionada ? (
            <>
              <button
                type="button"
                className="toolbar-button toolbar-button--primary"
                onClick={() => onEditScene(cenaSelecionada.id)}
              >
                Abrir cena
              </button>
              {!terminaEmEscolha && (
                <button type="button" className="toolbar-button" onClick={endSelectedSceneWithChoice}>
                  Terminar com escolha
                </button>
              )}
              <div className="branch-conectar">
                <select
                  value={destinoId}
                  aria-label="Cena para onde ligar a cena selecionada"
                  onChange={(e) => setDestinoId(e.target.value)}
                >
                  <option value="">Ligar a…</option>
                  {story.scenes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
                {destinoId !== '' && (
                  <button type="button" className="toolbar-button" onClick={conectarPelaLista}>
                    Ligar
                  </button>
                )}
              </div>
              <button type="button" className="toolbar-button" onClick={duplicarCena}>
                Duplicar
              </button>
              {canRemoveScene && (
                <button
                  type="button"
                  className="toolbar-button toolbar-button--danger"
                  onClick={() => setConfirmarExclusao(selectedSceneId)}
                >
                  Excluir cena
                </button>
              )}
            </>
          ) : selectedEdgeId !== null ? (
            <button
              type="button"
              className="toolbar-button toolbar-button--danger"
              onClick={removeSelectedEdge}
            >
              Remover conexão
            </button>
          ) : (
            <span className="branch-hint">
              Clique numa cena para ver o que dá para fazer. Arraste de uma bolinha a outra para
              ligar.
            </span>
          )}
        </div>
      </div>

      <div className="branch-canvas" onKeyDownCapture={handleTeclaNoGrafo}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          edgeTypes={TIPOS_DE_ARESTA}
          onInit={(instancia) => (grafo.current = instancia)}
          minZoom={0.15}
          colorMode="light"
          fitView={story.scenes.length > 1}
          ariaLabelConfig={ROTULOS_GRAFO}
          // A tela só apaga pelos botões, que pedem confirmação (ADR-0029).
          deleteKeyCode={null}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnect={handleConnect}
          // Arrastar um nó é UMA ação de desfazer, não uma por movimento.
          onNodeDragStart={registrar}
          onNodeClick={(_, node) => {
            setSelectedSceneId(node.id)
            setSelectedEdgeId(null)
          }}
          onNodeDoubleClick={(_, node) => onEditScene(node.id)}
          onEdgeClick={(_, edge) => {
            setSelectedEdgeId(edge.id)
            setSelectedSceneId(null)
          }}
          onPaneClick={() => {
            setSelectedSceneId(null)
            setSelectedEdgeId(null)
          }}
        >
          <Background gap={24} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </div>
  )
}
