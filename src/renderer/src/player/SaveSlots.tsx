import { useState, type JSX } from 'react'
import type { SaveJogo } from '../../../preload'

/** O jogo tem cinco lotes de save, fixos e numerados (ADR-0028). */
export const TOTAL_SLOTS = 5

/** Id do arquivo de save de um lote — é ele que faz o lote ser sobrescrito. */
export function idDoSlot(slot: number): string {
  return `slot-${slot}`
}

interface SaveSlotsProps {
  saves: SaveJogo[]
  /** 'salvar' grava no lote escolhido; 'carregar' retoma a partida dele. */
  modo: 'salvar' | 'carregar'
  onEscolher: (slot: number) => void
  onExcluir?: (slot: number) => void
  onFechar: () => void
}

function dataLegivel(iso: string): string {
  const d = new Date(iso)
  return (
    d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) +
    ' às ' +
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  )
}

/**
 * Os cinco lotes de save, em lista numerada (ADR-0028).
 *
 * A mesma tela serve para salvar e para carregar: o jogador vê sempre o
 * mesmo mapa das suas partidas, e cada lote mostra onde parou — cena,
 * trecho da fala e data — para ser reconhecido sem precisar abrir.
 */
export function SaveSlots({
  saves,
  modo,
  onEscolher,
  onExcluir,
  onFechar
}: SaveSlotsProps): JSX.Element {
  const [confirmando, setConfirmando] = useState<number | null>(null)

  const porSlot = new Map<number, SaveJogo>()
  for (const save of saves) {
    if (typeof save.slot === 'number') porSlot.set(save.slot, save)
  }

  const lotes = Array.from({ length: TOTAL_SLOTS }, (_, i) => i + 1)

  return (
    <ul className="save-lista">
      {lotes.map((slot) => {
        const save = porSlot.get(slot) ?? null
        const vazio = save === null
        const confirmar = confirmando === slot

        return (
          <li key={slot} className="save-item">
            <button
              type="button"
              className={`save-abrir ${vazio ? 'is-vazio' : ''}`}
              disabled={modo === 'carregar' && vazio}
              onClick={() => {
                // Gravar por cima de uma partida pede confirmação; lote
                // vazio e carregamento são ações sem perda.
                if (modo === 'salvar' && !vazio && !confirmar) {
                  setConfirmando(slot)
                  return
                }
                setConfirmando(null)
                onEscolher(slot)
              }}
            >
              <span className="save-slot">Lote {slot}</span>
              {vazio ? (
                <span className="save-trecho">
                  {modo === 'salvar' ? 'vazio — clique para salvar aqui' : 'vazio'}
                </span>
              ) : (
                <>
                  <span className="save-cena">{save.cena}</span>
                  <span className="save-trecho">{save.trecho}</span>
                  <span className="save-data">{dataLegivel(save.salvoEm)}</span>
                </>
              )}
              {confirmar && (
                <span className="save-confirmar">
                  Já existe uma partida aqui — clique de novo para substituir
                </span>
              )}
            </button>
            {onExcluir && !vazio && (
              <button
                type="button"
                className="entry-remove"
                title={`Apagar a partida do lote ${slot}`}
                aria-label={`Apagar a partida do lote ${slot}`}
                onClick={() => onExcluir(slot)}
              >
                ✕
              </button>
            )}
          </li>
        )
      })}
      <li className="save-fechar">
        <button type="button" className="player-choice-button" onClick={onFechar}>
          Voltar
        </button>
      </li>
    </ul>
  )
}
