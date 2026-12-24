import { useLayoutEffect, useRef, useState, type JSX } from 'react'

const CHAVE = 'vn-editor-largura-painel'
const PADRAO = 296
const MINIMA = 260
const MAXIMA = 640
/** O que sempre sobra para o palco e as falas. */
const PALCO = 480

/**
 * Borda do painel da cena, que se arrasta para mudar a largura (ADR-0054).
 * A largura é da tela do escritor, não do projeto: fica neste computador.
 */
export function DivisorPainel(): JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(() => {
    const guardada = Number(window.localStorage?.getItem(CHAVE))
    return guardada >= MINIMA && guardada <= MAXIMA ? guardada : PADRAO
  })

  // Antes de desenhar, para o painel não abrir numa largura e pular para outra.
  useLayoutEffect(() => {
    ref.current?.parentElement?.style.setProperty('--largura-painel', `${largura}px`)
    window.localStorage?.setItem(CHAVE, String(largura))
  }, [largura])

  function mudar(nova: number): void {
    const total = ref.current?.parentElement?.clientWidth ?? 0
    const maxima = Math.max(MINIMA, Math.min(MAXIMA, total - PALCO))
    setLargura(Math.round(Math.min(maxima, Math.max(MINIMA, nova))))
  }

  /** A que está na tela: numa janela estreita, menor que a escolhida. */
  const naTela = (): number =>
    ref.current?.nextElementSibling?.getBoundingClientRect().width ?? largura

  return (
    <div
      ref={ref}
      className="divisor-painel"
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Largura do painel"
      aria-controls="painel-da-cena"
      aria-valuemin={MINIMA}
      aria-valuemax={MAXIMA}
      aria-valuenow={largura}
      title="Arraste para mudar a largura. Dois cliques voltam ao tamanho original."
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        mudar(e.currentTarget.parentElement!.getBoundingClientRect().right - e.clientX)
      }}
      onDoubleClick={() => mudar(PADRAO)}
      onKeyDown={(e) => {
        const nova = {
          ArrowLeft: naTela() + 24,
          ArrowRight: naTela() - 24,
          Home: MINIMA,
          End: MAXIMA,
          Enter: PADRAO
        }[e.key]
        if (nova === undefined) return
        e.preventDefault()
        mudar(nova)
      }}
    />
  )
}
