import { useEffect, useRef, type RefObject } from 'react'

const FOCAVEIS = 'button:not(:disabled), input:not(:disabled), select, textarea, [tabindex="0"]'

/**
 * Comportamento de teclado de uma janela sobreposta (ADR-0035): o foco
 * entra nela, circula dentro dela com Tab, Esc fecha, e ao fechar volta
 * para o botão que a abriu.
 *
 * `onFechar` ausente = não pode ser fechada agora (ex.: gerando o jogo).
 */
export function useDialogo(aberto: boolean, onFechar?: () => void): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null)
  const fechar = useRef(onFechar)
  useEffect(() => {
    fechar.current = onFechar
  })

  useEffect(() => {
    const janela = ref.current
    if (!aberto || !janela) return
    const anterior = document.activeElement as HTMLElement | null
    const inicial = janela.querySelector<HTMLElement>('[data-foco-inicial]')
    ;(inicial ?? janela).focus()

    function aoTeclar(e: KeyboardEvent): void {
      if (e.key === 'Escape') {
        e.stopPropagation()
        fechar.current?.()
        return
      }
      if (e.key !== 'Tab') return
      const itens = [...janela!.querySelectorAll<HTMLElement>(FOCAVEIS)]
      if (itens.length === 0) return
      const primeiro = itens[0]
      const ultimo = itens[itens.length - 1]
      const foco = document.activeElement
      const fora = !janela!.contains(foco)
      if (e.shiftKey && (fora || foco === primeiro || foco === janela)) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && (fora || foco === ultimo)) {
        e.preventDefault()
        primeiro.focus()
      }
    }
    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      anterior?.focus()
    }
  }, [aberto])

  return ref
}
