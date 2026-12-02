import { useEffect, useMemo, useState, type JSX } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MarkerType,
  type Connection,
  type Edge,
  type Node,
  type NodeChange
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { DialogueEntry, Scene, Story } from '../types'
import { createOption, lineToChoice, createLine } from '../types'

const NEXT_EDGE_PREFIX = 'next--'

interface BranchEditorProps {
  story: Story
  onStoryChange: (story: Story) => void
  /** Cria uma cena nova na história e a devolve (botão "+ Nova cena"). */
  onAddScene: () => Scene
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
  // ADR-0029: excluir cena pede confirmação. Guarda o id da cena em
  // confirmação; trocar a seleção cancela sozinho (o id deixa de bater).
  const [confirmarExclusao, setConfirmarExclusao] = useState<string | null>(null)
  // ADR-0031: desfazer no grafo. Cada ação guarda a Story de antes dela;
  // como a Story é imutável (ADR-0002), a versão anterior é só uma
  // referência — não há cópia. A pilha vive enquanto a aba está aberta.
  const [anteriores, setAnteriores] = useState<Story[]>([])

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
        position: scene.graphPosition,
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
    [story, selectedSceneId]
  )

  // R4: arestas derivadas do diálogo — opções de escolha (rotuladas) e
  // continuação linear via nextSceneId (tracejada, sem rótulo).
  const edges: Edge[] = useMemo(() => {
    const result: Edge[] = []
    for (const scene of story.scenes) {
      for (const entry of scene.dialogue) {
        if (entry.type !== 'choice') continue
        for (const option of entry.options) {
          if (option.targetSceneId === '') continue
          result.push({
            id: option.id,
            source: scene.id,
            target: option.targetSceneId,
            label: option.text,
            markerEnd: { type: MarkerType.ArrowClosed, color: '#5b46a8' },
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
          className: `story-edge--auto ${id === selectedEdgeId ? 'story-edge--selected' : ''}`
        })
      }
    }
    return result
  }, [story, selectedEdgeId])

  // Aplica de volta à Story apenas as mudanças de posição (arrastar nó);
  // o restante do grafo é sempre derivado.
  function handleNodesChange(changes: NodeChange[]): void {
    const moved = new Map<string, { x: number; y: number }>()
    for (const change of changes) {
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
  function handleConnect(connection: Connection): void {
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

  function addScene(): void {
    registrar()
    const scene = onAddScene()
    setSelectedSceneId(scene.id)
    setSelectedEdgeId(null)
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
  const cenaSelecionada = story.scenes.find((s) => s.id === selectedSceneId)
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
        <button
          type="button"
          className="toolbar-button"
          disabled={selectedSceneId === null}
          onClick={() => selectedSceneId && onEditScene(selectedSceneId)}
        >
          Editar cena selecionada
        </button>
        <button
          type="button"
          className="toolbar-button"
          disabled={selectedSceneId === null}
          onClick={endSelectedSceneWithChoice}
        >
          Terminar cena com escolha
        </button>
        {confirmandoExclusao ? (
          <>
            <span className="branch-confirmar">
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
        ) : (
          <button
            type="button"
            className="toolbar-button toolbar-button--danger"
            disabled={!canRemoveScene}
            onClick={() => setConfirmarExclusao(selectedSceneId)}
          >
            Excluir cena
          </button>
        )}
        <button
          type="button"
          className="toolbar-button toolbar-button--danger"
          disabled={selectedEdgeId === null}
          onClick={removeSelectedEdge}
        >
          Remover conexão
        </button>
        <span className="branch-hint">
          Arraste do conector de um nó até outro para conectar cenas · rotulada = opção
          de escolha · tracejada = continuação automática · duplo clique abre a cena
        </span>
      </div>

      <div className="branch-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          colorMode="light"
          fitView={story.scenes.length > 1}
          onNodesChange={handleNodesChange}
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
