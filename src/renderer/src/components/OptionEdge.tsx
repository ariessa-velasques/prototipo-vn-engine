import type { JSX } from 'react'
import { BaseEdge, EdgeLabelRenderer, Position, getBezierPath, type EdgeProps } from '@xyflow/react'

/**
 * Ponto da curva em que o rótulo fica na vertical: perto do destino, onde
 * as opções de uma mesma cena já se separaram. Na horizontal o meio basta.
 */
const T = 0.68

function bezier(p0: number, p1: number, p2: number, p3: number): number {
  const u = 1 - T
  return u ** 3 * p0 + 3 * u * u * T * p1 + 3 * u * T * T * p2 + T ** 3 * p3
}

/** Aresta de uma opção de escolha, com o texto da opção (ADR-0045). */
export function OptionEdge(props: EdgeProps): JSX.Element {
  const { sourceX: x0, sourceY: y0, targetX: x1, targetY: y1, sourcePosition, label } = props
  const [path, meioX, meioY] = getBezierPath(props)
  let x = meioX
  let y = meioY
  if (sourcePosition === Position.Bottom && y1 > y0) {
    const meio = (y0 + y1) / 2
    x = bezier(x0, x0, x1, x1)
    y = bezier(y0, meio, meio, y1)
  }
  return (
    <>
      <BaseEdge
        id={props.id}
        path={path}
        markerEnd={props.markerEnd}
        style={props.style}
        interactionWidth={props.interactionWidth}
      />
      {label && (
        <EdgeLabelRenderer>
          <div
            className="rotulo-opcao"
            aria-hidden="true"
            style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}
